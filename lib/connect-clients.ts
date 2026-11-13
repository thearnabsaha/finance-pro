/** Per-client setup for /connect. `verified` = tested end to end against this server; `expected` = follows the client's documented flow. */
export type ClientGuide = {
  id: string;
  name: string;
  where: string;
  auth: "OAuth" | "Bearer token" | "OAuth or token";
  status: "verified" | "expected" | "limited";
  steps: string[];
  snippet?: (url: string) => string;
  note?: string;
};

export const CLIENTS: ClientGuide[] = [
  {
    id: "chatgpt", name: "ChatGPT", where: "chatgpt.com (web), then any device", auth: "OAuth", status: "expected",
    steps: [
      "On chatgpt.com open Plugins (Apps), press +, then “Add custom MCP server”. On some plans you first turn on Settings → Apps → Advanced → Developer mode.",
      "Name: Finance Pro. Server URL: the MCP URL above. Authentication: OAuth (leave client ID and secret empty).",
      "Accept the risk notice and press Create. Finance Pro opens: sign in and press Allow.",
      "In a chat type @ and pick Finance Pro, e.g. “@Finance Pro what did I spend this month?”. Writes ask you to confirm.",
    ],
  },
  {
    id: "claude", name: "Claude (web, Desktop, mobile)", where: "claude.ai → syncs to Desktop and the apps", auth: "OAuth", status: "expected",
    steps: [
      "On claude.ai open Settings → Connectors → Add custom connector.",
      "Name: Finance Pro. URL: the MCP URL above. Leave Advanced settings empty and press Add.",
      "Press Connect, sign in to Finance Pro and press Allow.",
      "It now shows up in Claude Desktop and the mobile app too. Turn it on per chat from the + / tools menu.",
    ],
  },
  {
    id: "claude-code", name: "Claude Code", where: "terminal", auth: "OAuth", status: "expected",
    steps: ["Add the server, then run /mcp inside Claude Code, pick finance-pro and choose Authenticate. Your browser opens Finance Pro: sign in and Allow."],
    snippet: (u) => `claude mcp add --transport http --scope user finance-pro ${u}`,
  },
  {
    id: "gemini", name: "Gemini app", where: "gemini.google.com, then the Gemini mobile app", auth: "OAuth", status: "limited",
    note: "Google limits custom apps to personal Google accounts in the US (18+, Keep Activity on).",
    steps: [
      "On gemini.google.com open Settings → Connected Apps → Custom apps → Add a custom app.",
      "Paste the MCP URL above and press Next (no client ID needed: Finance Pro supports dynamic registration).",
      "Sign in to Finance Pro and press Allow. Gemini asks before every write.",
    ],
  },
  {
    id: "gemini-cli", name: "Gemini CLI", where: "terminal", auth: "OAuth", status: "expected",
    steps: ["Add the server, start gemini, then run /mcp auth finance-pro and approve in the browser. /mcp lists the tools."],
    snippet: (u) => `gemini mcp add --transport http --scope user finance-pro ${u}`,
  },
  {
    id: "cursor", name: "Cursor", where: "Settings → Tools & MCP", auth: "OAuth", status: "expected",
    steps: ["Add this to ~/.cursor/mcp.json (or press New MCP server), then press Connect / Needs login next to finance-pro and approve in the browser."],
    snippet: (u) => JSON.stringify({ mcpServers: { "finance-pro": { url: u } } }, null, 2),
  },
  {
    id: "grok", name: "Grok Bot", where: "already connected", auth: "Bearer token", status: "verified",
    steps: ["Grok Bot uses the static token (MCP_TOKEN in the Vercel env / your box secrets file), not OAuth. Nothing to do. The same token works for scripts:"],
    snippet: (u) => `curl -s ${u} -H "Authorization: Bearer $MCP_TOKEN" \\\n  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
  },
  {
    id: "muse", name: "Meta Muse", where: "any Muse chat", auth: "OAuth or token", status: "expected",
    note: "Muse has no MCP settings screen. It builds custom connectors from a chat request; Meta notes OAuth sign-in can take a few tries.",
    steps: [
      "Paste the message below into a Muse chat.",
      "Approve the Finance Pro sign-in Muse shows you (sign in, Allow).",
      "Check it worked: ask Muse to list the Finance Pro tools. It should show 25.",
      "If it reports a problem, ask Muse to remove the Finance Pro connector, then start again in a new chat. Remove the duplicate Muse entries under Connected apps on this page.",
      "If the OAuth hop still fails, ask Muse to use a bearer token instead and paste MCP_TOKEN into its secure credentials prompt, never into the chat.",
    ],
    snippet: (u) => `Create a custom connector using your built-in connector feature for my Finance Pro MCP server.\nURL: ${u}\nTransport: streamable HTTP. Auth: OAuth 2.1 (discovery + dynamic client registration).\nUse only the tools from tools/list. Then list the tools to confirm it works, and save it as a reusable skill named Finance Pro.`,
  },
  {
    id: "others", name: "VS Code, Windsurf, Codex, MCP Inspector and others", where: "any MCP client with remote HTTP + OAuth", auth: "OAuth or token", status: "expected",
    steps: [
      "Point the client at the MCP URL (transport: streamable HTTP). It discovers OAuth by itself and opens Finance Pro to sign in.",
      "Clients that only run local (stdio) servers can use the mcp-remote bridge:",
    ],
    snippet: (u) => JSON.stringify({ mcpServers: { "finance-pro": { command: "npx", args: ["-y", "mcp-remote", u] } } }, null, 2),
  },
];

export const WORKS_WITH = ["ChatGPT", "Claude", "Claude Code", "Gemini", "Gemini CLI", "Cursor", "VS Code", "Grok Bot"];
