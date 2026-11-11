import Link from "next/link";
import { ArrowRight, Bot, Check, ClipboardCopy, Code2, FlaskConical, KeyRound, LogIn, MessageCircle, Plug, ShieldCheck, Sparkles, Terminal, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Landing showcase for "Connect your AI" (MCP + OAuth). Fixed dark slab in both themes.
 * Everything shown is illustrative: the chat and approval screen use invented sample numbers.
 */

const STEPS = [
  { icon: ClipboardCopy, title: "Copy the URL", body: "One MCP address, shown on your Connect AI page." },
  { icon: Plug, title: "Add it in your AI app", body: "Paste it as a custom connector or MCP server." },
  { icon: KeyRound, title: "Sign in and press Allow", body: "Finance Pro asks once. Your AI is connected." },
];

type C = { name: string; how: string; icon: React.ElementType; tag?: string };
const CLIENTS: C[] = [
  { name: "ChatGPT", icon: MessageCircle, how: "Plugins → + → Add custom MCP server" },
  { name: "Claude", icon: MessageCircle, how: "Settings → Connectors → Add custom connector" },
  { name: "Claude Code", icon: Terminal, how: "claude mcp add --transport http finance-pro <url>" },
  { name: "Gemini", icon: MessageCircle, how: "Settings → Connected Apps → Add a custom app", tag: "US only" },
  { name: "Gemini CLI", icon: Terminal, how: "gemini mcp add --transport http finance-pro <url>" },
  { name: "Cursor", icon: Code2, how: "Settings → Tools & MCP → New MCP server" },
  { name: "VS Code", icon: Code2, how: "MCP: Add Server → HTTP → paste the URL" },
  { name: "Grok Bot", icon: Bot, how: "Already connected with a private token" },
  { name: "Meta Muse", icon: FlaskConical, how: "Ask Muse in a chat to add a custom connector", tag: "Experimental" },
];

const SECURE = [
  { icon: KeyRound, text: "OAuth 2.1 sign-in with PKCE. No passwords or keys pasted into chats." },
  { icon: Undo2, text: "Revoke any app at any time from Connect AI. It's cut off instantly." },
  { icon: ShieldCheck, text: "Read-only lookups are marked safe to run; anything that changes your data asks you first in ChatGPT, Claude and Gemini." },
];

function ApprovalMock() {
  return (
    <div className="rounded-2xl border border-white/12 bg-[#141414] p-4 text-white shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)] sm:p-5" aria-label="Sample approval screen">
      <div className="flex items-center gap-2">
        <span className="grid size-6 place-items-center rounded-md bg-white font-mono text-[9px] text-black">₹€</span>
        <span className="text-xs font-semibold">Finance Pro</span>
        <span className="ml-auto font-mono text-[9px] uppercase tracking-widest text-white/45">Sample</span>
      </div>
      <p className="mt-4 font-mono text-[9.5px] uppercase tracking-widest text-white/50">Connect your AI</p>
      <p className="mt-1 text-[15px] font-semibold leading-snug">Claude wants to use your Finance Pro</p>
      <div className="mt-3 rounded-lg border border-dashed border-white/15 px-3 py-2 font-mono text-[10.5px] leading-5">
        <div className="flex justify-between"><span className="text-white/50">Sends you back to</span><span>claude.ai</span></div>
      </div>
      <ul className="mt-3 space-y-1.5 text-[12.5px] text-white/85">
        <li className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0" />Read entries, balances, loans, budgets</li>
        <li className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0" />Add and edit entries (asks you first)</li>
      </ul>
      <div className="mt-4 grid grid-cols-2 gap-2 text-center text-[12.5px] font-medium">
        <span className="rounded-lg border border-white/15 py-2 text-white/80">Deny</span>
        <span className="lp-allow rounded-lg bg-white py-2 text-black">Allow</span>
      </div>
    </div>
  );
}

function ChatMock() {
  return (
    <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-4 sm:p-5" aria-label="Sample conversation">
      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-white/50">
        <Sparkles className="size-3.5" /> Sample chat
        <span className="ml-auto flex items-center gap-1.5 normal-case tracking-normal"><span className="relative flex size-1.5"><span className="lp-ping absolute inset-0 rounded-full bg-[#00d294]" /><span className="relative size-1.5 rounded-full bg-[#00d294]" /></span>Finance Pro connected</span>
      </div>
      <div className="mt-4 space-y-3">
        <p className="lp-reveal ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-white/12 px-3.5 py-2.5 text-sm">How much did I spend on food this month?</p>
        <div className="lp-reveal rounded-lg border border-white/12 px-3 py-2 font-mono text-[11px] text-white/70">
          <span className="text-white">→ list_expenses</span> {`{ month: "2026-11", category: "Food" }`}
          <span className="mt-1 block text-[#00d294]">✓ read-only · ran without asking</span>
        </div>
        <div className="lp-reveal max-w-[94%] rounded-2xl rounded-bl-sm bg-white/[0.07] px-3.5 py-3 text-sm text-white/90">
          <p>You&apos;ve spent <b className="font-semibold text-white">₹8,640</b> <span className="text-white/60">(€88.71)</span> on food in November, across 23 entries. That&apos;s 68% of your ₹12,700 food budget.</p>
          <div className="mt-2.5 h-1.5 rounded-full bg-white/10"><div className="lp-grow h-full rounded-full bg-white" style={{ width: "68%" }} /></div>
          <p className="mt-2.5 font-mono text-[11px] text-white/55">Biggest: Groceries ₹2,340 · Dinner ₹1,150 · Coffee ₹420</p>
        </div>
        <p className="lp-reveal ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-white/12 px-3.5 py-2.5 text-sm">Log ₹450 lunch on my card.</p>
        <div className="lp-reveal rounded-lg border border-white/12 px-3 py-2 font-mono text-[11px] text-white/70">
          <span className="text-white">→ add_expense</span> {`{ amount: 450, category: "Food" }`}
          <span className="mt-1 block text-[#fbbf24]">● changes data · waiting for your OK</span>
        </div>
      </div>
    </div>
  );
}

export function AiSection() {
  return (
    <section id="ai" aria-labelledby="ai-title" className="mx-auto max-w-6xl scroll-mt-20 px-4 sm:px-6">
      <div className="lp-reveal relative isolate overflow-hidden rounded-3xl border border-transparent bg-[#0b0b0b] text-white dark:border-white/10 dark:bg-[#0f0f0f]">
        <div aria-hidden className="lp-grid-dark pointer-events-none absolute inset-0 -z-10" />
        <div aria-hidden className="lp-glow-dark pointer-events-none absolute -top-40 left-1/2 -z-10 h-[30rem] w-[52rem] -translate-x-1/2 rounded-full" />
        <div className="p-6 sm:p-12 lg:p-16">
          {/* Heading */}
          <div className="mx-auto max-w-3xl text-center">
            <p className="font-mono text-[11px] uppercase tracking-widest text-white/55">Connect your AI · MCP</p>
            <h2 id="ai-title" className="mt-4 text-balance text-[clamp(2.4rem,9vw,4.75rem)] font-semibold leading-[0.95] tracking-[-0.045em]">Bring your money into any AI.</h2>
            <p className="mx-auto mt-5 max-w-xl text-pretty text-white/70">Ask ChatGPT, Claude or Gemini about your spending, log an expense from Cursor, check a loan from your terminal. One URL, one sign-in, 25 tools.</p>
          </div>

          {/* 3 steps */}
          <div className="mt-12">
            <p className="text-center font-mono text-[10px] uppercase tracking-widest text-white/45">Connect in 30 seconds</p>
            <ol className="relative mt-5 grid gap-3 sm:grid-cols-3">
              <span aria-hidden className="absolute left-[16.6%] right-[16.6%] top-6 hidden border-t border-dashed border-white/20 sm:block" />
              {STEPS.map((s, i) => (
                <li key={s.title} className="lp-reveal relative flex items-start gap-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-4 sm:flex-col sm:items-center sm:bg-transparent sm:text-center dark:bg-[#0f0f0f] sm:dark:bg-transparent">
                  <span className="relative grid size-12 shrink-0 place-items-center rounded-xl border border-white/15 bg-[#151515]">
                    <s.icon className="size-5" strokeWidth={1.6} />
                    <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-white font-mono text-[10px] font-semibold text-black">{i + 1}</span>
                  </span>
                  <span>
                    <span className="block font-semibold">{s.title}</span>
                    <span className="mt-0.5 block text-sm text-white/60">{s.body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>

          {/* Mocks */}
          <div className="mt-12 grid items-start gap-4 lg:grid-cols-[0.8fr_1.2fr]">
            <div className="lp-reveal lg:sticky lg:top-24">
              <ApprovalMock />
              <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-widest text-white/45">Step 3 · what you see once per app</p>
            </div>
            <div className="lp-reveal"><ChatMock /></div>
          </div>

          {/* Clients */}
          <div className="mt-14">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h3 className="text-xl font-semibold tracking-tight">Works with</h3>
              <p className="font-mono text-[10px] uppercase tracking-widest text-white/45">and any MCP client with remote HTTP</p>
            </div>
            <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {CLIENTS.map((c) => (
                <li key={c.name} className="lp-reveal lp-card-dark flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-white/12 bg-white/[0.04]"><c.icon className="size-4" strokeWidth={1.6} /></span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium">{c.name}</span>
                      {c.tag && <span className={cn("rounded-full px-1.5 py-px font-mono text-[9px] uppercase tracking-widest", c.tag === "Experimental" ? "border border-dashed border-white/30 text-white/70" : "bg-white/10 text-white/70")}>{c.tag}</span>}
                    </span>
                    <span className="mt-0.5 block break-words font-mono text-[11px] leading-snug text-white/55">{c.how}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Secure by design + CTA */}
          <div className="mt-12 grid items-center gap-8 border-t border-dashed border-white/15 pt-10 lg:grid-cols-[1fr_auto]">
            <div>
              <h3 className="flex items-center gap-2 text-xl font-semibold tracking-tight"><ShieldCheck className="size-5" strokeWidth={1.6} /> Secure by design</h3>
              <ul className="mt-4 grid gap-3 sm:grid-cols-3">
                {SECURE.map((s) => (
                  <li key={s.text} className="flex gap-2.5 text-sm text-white/70"><s.icon className="mt-0.5 size-4 shrink-0 text-white" strokeWidth={1.6} />{s.text}</li>
                ))}
              </ul>
            </div>
            <Button asChild className="h-12 w-full rounded-full bg-white px-7 text-base text-black hover:bg-white/85 sm:w-auto">
              <Link href="/login?next=%2Fconnect"><LogIn className="size-4" /> Log in to connect <ArrowRight className="size-4" /></Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
