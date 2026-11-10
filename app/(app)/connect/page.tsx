import type { Metadata } from "next";
import { headers } from "next/headers";
import { Bot, KeyRound, Plug, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/app/page-header";
import { Receipt } from "@/components/app/receipt";
import { CopyButton, Snippet } from "@/components/app/copy-button";
import { CLIENTS } from "@/lib/connect-clients";
import { listGrants, mcpUrl, originFrom } from "@/lib/oauth";
import { cn } from "@/lib/utils";
import { revokeConnection } from "./actions";

export const metadata: Metadata = { title: "Connect your AI" };
export const dynamic = "force-dynamic";

const fmt = (iso: string | null) => (iso ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso)) : "never");
const STATUS: Record<string, string> = { verified: "Tested", expected: "Supported", limited: "Region-limited" };

export default async function ConnectPage() {
  const origin = originFrom(await headers());
  const url = mcpUrl(origin);
  const grants = await listGrants().catch(() => []);

  return (
    <>
      <PageHeader crumb="Settings · Connect your AI" title="Use Finance Pro from any AI app." intro="Finance Pro is an MCP server. Add the URL below to ChatGPT, Claude, Gemini, Cursor or Muse, sign in once, and the assistant can read and log your money with 25 tools." />

      <Receipt title="Receipt · MCP server" meta="streamable HTTP">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <code className="min-w-0 flex-1 break-all rounded-lg border bg-background px-3 py-2.5 font-mono text-sm">{url}</code>
          <CopyButton text={url} label="Copy URL" className="self-start px-3 py-2 sm:self-auto" />
        </div>
        <div className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
          <p className="flex gap-2"><KeyRound className="mt-0.5 size-4 shrink-0" strokeWidth={1.6} /><span><b className="font-medium">OAuth 2.1</b> <span className="text-muted-foreground">sign-in with your Finance Pro login. Nothing to copy.</span></span></p>
          <p className="flex gap-2"><ShieldCheck className="mt-0.5 size-4 shrink-0" strokeWidth={1.6} /><span><b className="font-medium">Revocable</b> <span className="text-muted-foreground">disconnect any app below at any time.</span></span></p>
          <p className="flex gap-2"><Bot className="mt-0.5 size-4 shrink-0" strokeWidth={1.6} /><span><b className="font-medium">Bearer token</b> <span className="text-muted-foreground">still works for Grok Bot and scripts.</span></span></p>
        </div>
      </Receipt>

      <Section title="Connected apps" sub="Apps you approved. Disconnecting revokes their tokens immediately.">
        {grants.length ? (
          <ul className="divide-y divide-dashed rounded-xl border bg-card">
            {grants.map((g) => (
              <li key={g.id} className="flex items-center gap-3 px-4 py-3">
                <Plug className="size-4 shrink-0" strokeWidth={1.6} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{g.client_name || "MCP client"}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">Connected {fmt(g.created_at)} · last used {fmt(g.last_used_at)} IST</p>
                </div>
                <form action={revokeConnection}>
                  <input type="hidden" name="id" value={g.id} />
                  <Button type="submit" variant="outline" size="sm" className="h-8">Disconnect</Button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed p-6 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">No apps connected yet</p>
        )}
      </Section>

      <Section title="Set up your app" sub="Pick your assistant. Every OAuth app ends on a Finance Pro page where you sign in and press Allow.">
        <nav aria-label="Apps" className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
          {CLIENTS.map((c) => <a key={c.id} href={`#${c.id}`} className="shrink-0 rounded-full border bg-card px-3 py-1.5 text-sm hover:bg-muted">{c.name.split(" (")[0].split(",")[0]}</a>)}
        </nav>
        <div className="grid gap-3 lg:grid-cols-2 [&>*]:min-w-0">
          {CLIENTS.map((c) => (
            <article key={c.id} id={c.id} className="min-w-0 scroll-mt-28 rounded-xl border bg-card p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold tracking-tight">{c.name}</h3>
                <span className="rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{c.auth}</span>
                <span className={cn("rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest", c.status === "verified" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{STATUS[c.status]}</span>
              </div>
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">{c.where}</p>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed marker:font-mono marker:text-muted-foreground">
                {c.steps.map((s) => <li key={s}>{s}</li>)}
              </ol>
              {c.snippet && <Snippet code={c.snippet(url)} />}
              {c.note && <p className="mt-3 text-xs text-muted-foreground">{c.note}</p>}
            </article>
          ))}
        </div>
      </Section>
    </>
  );
}
