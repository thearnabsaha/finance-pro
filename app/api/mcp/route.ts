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

async function handle(req: Request) {
  const header = req.headers.get("authorization");
  if (!(await authorized(header))) {
    const challenge = `Bearer resource_metadata="${prmUrl(originFrom(req.headers))}", scope="${SCOPE}"${header ? ', error="invalid_token", error_description="The access token is missing, expired or revoked"' : ""}`;
    return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code: -32001, message: "Unauthorized" }, id: null }), {
      status: 401, headers: { "content-type": "application/json", "www-authenticate": challenge, ...CORS },
    });
  }
  const server = buildServer();
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    const res = await transport.handleRequest(req);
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
