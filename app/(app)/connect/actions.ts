"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { SESSION_COOKIE, authEnabled, verifySession } from "@/lib/auth";
import { revokeGrant } from "@/lib/oauth";

/** Disconnect an AI app: revokes its OAuth grant and every token issued under it. */
export async function revokeConnection(form: FormData) {
  if (authEnabled() && !(await verifySession((await cookies()).get(SESSION_COOKIE)?.value))) throw new Error("Not signed in");
  const id = String(form.get("id") ?? "");
  if (id) await revokeGrant(id);
  revalidatePath("/connect");
}
