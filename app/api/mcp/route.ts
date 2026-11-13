import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { buildServer } from "@/lib/mcp/server";
import { checkBearer } from "@/lib/auth";
import { CORS, SCOPE, originFrom, prmUrl, verifyAccessToken } from "@/lib/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Stateless Streamable HTTP MCP endpoint. Two ways in:
 *  - the static `Authorization: Bearer $MCP_TOKEN` (Grok Bot, scripts), or
 *  - an OAuth 2.1 access token from /api/oauth/token (ChatGPT, Claude, Gemini, Cursor, …).
 * Without either: 401 + WWW-Authenticate pointing at the protected-resource metadata (MCP auth spec).
 */
async function authorized(header: string | null) {
  if (await checkBearer(header)) return true;
  const m = header?.match(/^Bearer\s+(.+)$/i);
  return m ? verifyAccessToken(m[1].trim()) : false;
}

/**
 * Strict function-calling backends (Meta Muse / Llama API, Gemini, OpenAI strict mode) reject some
 * JSON-Schema keywords that zod emits. Server-side zod still validates every argument, so we only
 * strip/loosen what the model sees: drop `$schema`, turn draft-07 numeric `exclusiveMinimum/Maximum`
 * into `minimum/maximum`, and default `additionalProperties`-less objects to plain objects.
 */
function cleanSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(cleanSchema);
  if (!node || typeof node !== "object") return node;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k === "$schema") continue;
    if (k === "exclusiveMinimum" && typeof v === "number") { out.minimum = v; continue; }
    if (k === "exclusiveMaximum" && typeof v === "number") { out.maximum = v; continue; }
    out[k] = k === "properties" && v && typeof v === "object"
      ? Object.fromEntries(Object.entries(v).map(([pk, pv]) => [pk, cleanSchema(pv)]))
      : cleanSchema(v);
  }
  return out;
}

function cleanToolsList(msg: unknown): unknown {
  const m = msg as { result?: { tools?: Array<Record<string, unknown>> } };
  if (!m?.result?.tools) return msg;
  m.result.tools = m.result.tools.map((t) => ({
    ...t,
    inputSchema: cleanSchema(t.inputSchema ?? { type: "object", properties: {} }),
    ...(t.outputSchema ? { outputSchema: cleanSchema(t.outputSchema) } : {}),
  }));
  return m;
}

const NO_STREAM = { status: 405, headers: { allow: "POST, OPTIONS", "content-type": "application/json", ...CORS } };

async function handle(req: Request) {
  const header = req.headers.get("authorization");
  if (!(await authorized(header))) {
    const challenge = `Bearer resource_metadata="${prmUrl(originFrom(req.headers))}", scope="${SCOPE}"${header ? ', error="invalid_token", error_description="The access token is missing, expired or revoked"' : ""}`;
    return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code: -32001, message: "Unauthorized" }, id: null }), {
      status: 401, headers: { "content-type": "application/json", "www-authenticate": challenge, ...CORS },
    });
  }
  // Stateless server: no server-initiated SSE stream and no sessions to delete. The spec says to
  // answer 405 here; an immediately-closing 200 stream makes some clients (Muse) reconnect-loop.
  if (req.method === "GET" || req.method === "DELETE") {
    return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed: this server is stateless, use POST" }, id: null }), NO_STREAM);
  }

  // Be liberal in what we accept: hand-written clients often send only `Accept: application/json`
  // (or nothing). We always answer with plain JSON, so satisfy the SDK's strict Accept check.
  const headers = new Headers(req.headers);
  headers.set("accept", "application/json, text/event-stream");
  if (!headers.get("content-type")?.includes("json")) headers.set("content-type", "application/json");
  const body = await req.text();
  const inner = new Request(req.url, { method: "POST", headers, body });

  const server = buildServer();
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    let res = await transport.handleRequest(inner);
    if (res.headers.get("content-type")?.includes("application/json") && body.includes("tools/list")) {
      const text = await res.text();
      let out = text;
      try {
        const parsed = JSON.parse(text);
        out = JSON.stringify(Array.isArray(parsed) ? parsed.map(cleanToolsList) : cleanToolsList(parsed));
      } catch { /* leave as is */ }
      const h = new Headers(res.headers);
      h.delete("content-length");
      res = new Response(out, { status: res.status, headers: h });
    }
    for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v);
    return res;
  } finally {
    // stateless: the response is fully buffered (JSON mode), so we can close
    queueMicrotask(() => void server.close());
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
export { handle as GET, handle as POST, handle as DELETE };
