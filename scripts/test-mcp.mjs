// Exercises the MCP endpoint: node scripts/test-mcp.mjs [baseUrl]  (env MCP_TOKEN optional)
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import assert from "node:assert/strict";

const base = process.argv[2] || "http://localhost:3000";
const token = process.env.MCP_TOKEN;
const url = new URL("/api/mcp", base);
const headers = token ? { Authorization: `Bearer ${token}` } : {};
let pass = 0;
const ok = (name) => { pass++; console.log("✓", name); };

if (token) {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", Authorization: "Bearer wrong" }, body: "{}" });
  assert.equal(r.status, 401); ok("wrong bearer token → 401");
}

const client = new Client({ name: "test", version: "1.0.0" });
await client.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers } }));
ok(`initialize (server ${client.getServerVersion()?.name})`);

const { tools } = await client.listTools();
const names = tools.map((t) => t.name).sort();
console.log("  tools:", names.join(", "));
for (const n of ["get_dashboard", "list_expenses", "add_expense", "add_split_bill", "quick_add", "update_entry", "delete_entry", "get_balances", "get_net_worth", "list_transfers", "add_transfer", "get_budgets", "set_budget", "get_loans", "loan_payoff", "get_reminders", "get_exchange_rate", "set_exchange_rate", "list_categories", "list_income", "add_income", "refresh_data"]) assert(names.includes(n), n);
ok(`tools/list (${names.length} tools)`);

const call = async (name, args = {}) => {
  const r = await client.callTool({ name, arguments: args });
  const t = r.content.map((c) => c.text).join("\n");
  assert(!r.isError, `${name}: ${t}`);
  return t;
};
{ const r = await call("refresh_data", {}); assert.match(r, /Synced with the database at/); ok("refresh_data"); }
const month = new Date().toISOString().slice(0, 7);
let t = await call("get_dashboard", { month }); assert.match(t, /Net worth/); assert.match(t, /Expense except loan/); assert.match(t, /Fixed expense/); assert.match(t, /€/); ok("get_dashboard");
t = await call("add_expense", { date: `${month}-02`, category: "Food", subCategory: "Extra Food", name: "MCP test pizza", country: "India", amount: 321, paidFromType: "Credit card", paidFromAccount: "ICICI Card", note: "FAKE" }); ok("add_expense");
t = await call("list_expenses", { month, category: "Food", limit: 200 }); assert.match(t, /MCP test pizza/); ok("list_expenses shows new entry");
const id = t.split("\n").find((l) => l.includes("MCP test pizza")).split("|")[1].trim();
await call("delete_entry", { kind: "expense", id }); t = await call("list_expenses", { month, limit: 500 }); assert.doesNotMatch(t, /MCP test pizza/); ok("delete_entry");
t = await call("quick_add", { text: "€12 doner", dryRun: true }); assert.match(t, /Germany/); ok("quick_add (dry run)");
t = await call("add_split_bill", { category: "Food", subCategory: "Extra Food", name: "MCP split dinner", country: "India", totalAmount: 2000, myShare: 800, friendName: "Test", paidFromType: "Credit card", paidFromAccount: "ICICI Card", date: `${month}-03` }); assert.match(t, /"amount": 1200/); ok("add_split_bill (payback 1200)");
t = await call("get_loans"); assert.match(t, /loan-free/); ok("get_loans");
t = await call("loan_payoff", { loanId: "personal", extraPayment: 50000 }); assert.match(t, /Foreclosure fee/); ok("loan_payoff");
await call("set_exchange_rate", { rate: 100 }); t = await call("get_exchange_rate"); assert.match(t, /"app": 100/); ok("set/get_exchange_rate");
await call("set_budget", { category: "Food", india: 9000, germany: 150 }); t = await call("get_budgets", { month }); assert.match(t, /9,000/); ok("set/get_budgets");
await client.close();
console.log(`\nAll ${pass} checks passed.`);
