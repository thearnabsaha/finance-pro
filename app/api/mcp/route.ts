import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { buildServer } from "@/lib/mcp/server";
import { checkBearer } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Stateless Streamable HTTP MCP endpoint. Auth: `Authorization: Bearer $MCP_TOKEN`. */
async function handle(req: Request) {
  if (!(await checkBearer(req.headers.get("authorization")))) {
    return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code: -32001, message: "Unauthorized" }, id: null }), {
      status: 401, headers: { "content-type": "application/json", "www-authenticate": 'Bearer realm="mcp"' },
    });
  }
  const server = buildServer();
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    // stateless: the response is fully buffered (JSON mode), so we can close
    queueMicrotask(() => void server.close());
  }
}

export { handle as GET, handle as POST, handle as DELETE };
