import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "./session";

export async function isWriter(): Promise<boolean> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

/** Call at the top of every write Server Action: actions are reachable by POST from any page. */
export async function requireWriter(): Promise<void> {
  if (!(await isWriter())) throw new Error("Unauthorized");
}
