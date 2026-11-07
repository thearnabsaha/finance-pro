import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { AlertTriangle, Check, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";
import { isLoopback, oauthEnabled, originFrom } from "@/lib/oauth";
import { AUTH_PARAMS, checkAuthorize, type AuthParams } from "@/lib/oauth-authorize";

export const metadata: Metadata = { title: "Connect an app", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const LOGIN_ERRORS: Record<string, string> = {
  empty: "Enter your username and password.",
  wrong: "Wrong username or password.",
  rate: "Too many attempts. Try again in 15 minutes.",
  invalid: "This request is no longer valid. Start the connection again from your AI app.",
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(2rem+env(safe-area-inset-top))]">
      <div className="w-full max-w-sm">
        <div className="mb-5 flex items-center justify-center gap-2">
          <span className="grid size-9 place-items-center rounded-lg bg-primary font-mono text-sm text-primary-foreground">₹€</span>
          <span className="text-lg font-semibold tracking-tight">Finance Pro</span>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">{children}</div>
        <p className="mt-4 text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">OAuth 2.1 · PKCE · revoke any time in Connect AI</p>
      </div>
    </div>
  );
}

export default async function Authorize({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const p: AuthParams = {};
  for (const k of AUTH_PARAMS) { const v = sp[k]; if (typeof v === "string" && v) p[k] = v; }
  const loginError = typeof sp.login_error === "string" ? LOGIN_ERRORS[sp.login_error] : undefined;

  if (!oauthEnabled()) {
    return <Shell><p className="text-sm">OAuth isn&apos;t available in demo mode (no database).</p></Shell>;
  }
  const origin = originFrom(await headers());
  const check = await checkAuthorize(p, origin);
  if (check.kind === "redirect") redirect(check.url);
  if (check.kind === "fatal") {
    return (
      <Shell>
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div>
            <h1 className="font-semibold">Can&apos;t connect this app</h1>
            <p className="mt-1 text-sm text-muted-foreground">{check.message}</p>
          </div>
        </div>
      </Shell>
    );
  }

  const signedIn = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  const redirectUrl = new URL(check.redirectUri);
  const host = redirectUrl.protocol === "http:" || redirectUrl.protocol === "https:" ? redirectUrl.host : `${redirectUrl.protocol}//${redirectUrl.host}`;
  const local = isLoopback(redirectUrl);

  return (
    <Shell>
      <p className="label-mono">Connect your AI</p>
      <h1 className="mt-2 text-xl font-semibold leading-tight tracking-tight">
        <span className="break-words">{check.client.client_name || "An app"}</span> wants to use your Finance Pro
      </h1>

      <div className="mt-4 rounded-lg border border-dashed px-3 py-2.5 font-mono text-[11px] leading-5">
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Sends you back to</span><span className="truncate text-right">{host}</span></div>
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Client</span><span className="truncate text-right">{check.client.kind === "cimd" ? new URL(check.client.client_id).host : "registered app"}</span></div>
      </div>
      {local && (
        <p className="mt-3 flex gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> This app runs on your own computer (a local address). Only allow it if you just started the connection yourself.
        </p>
      )}

      <ul className="mt-4 space-y-2 text-sm">
        {["Read your entries, balances, loans, budgets and rates", "Add, edit and delete entries, transfers, budgets and EMIs"].map((t) => (
          <li key={t} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" strokeWidth={1.6} />{t}</li>
        ))}
      </ul>

      <form method="post" action="/api/oauth/authorize" className="mt-5 space-y-4">
        {Object.entries(p).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        {!signedIn && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="username">Username</Label>
              <Input id="username" name="username" type="text" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required autoFocus className="h-11" aria-invalid={!!loginError} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" name="password" type="password" autoComplete="current-password" required className="h-11" aria-invalid={!!loginError} />
            </div>
          </>
        )}
        {signedIn && <p className="flex items-center gap-2 text-sm text-muted-foreground"><ShieldCheck className="size-4" /> Signed in to Finance Pro</p>}
        {loginError && <p role="alert" className="text-sm text-destructive">{loginError}</p>}
        <div className="grid grid-cols-2 gap-2 pt-1">
          {/* Allow comes first in the DOM so Enter in the password field approves; Deny is shown on the left. */}
          <Button type="submit" name="decision" value="allow" className="order-2 h-11">{signedIn ? "Allow" : "Sign in & allow"}</Button>
          <Button type="submit" name="decision" value="deny" variant="outline" className="order-1 h-11" formNoValidate>Deny</Button>
        </div>
      </form>
    </Shell>
  );
}
