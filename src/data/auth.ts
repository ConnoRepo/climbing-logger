import type { Session as AuthSession } from "@supabase/supabase-js";

import { AUTH_KEY, authStorage } from "./storage";
import { supabase } from "./supabase";

/** Who is signed in. `email` is "" when Apple didn't share one. */
export type Account = { id: string; email: string };

/**
 * Reads the account from the saved session rather than asking Supabase for it: opened offline
 * with an expired token, Supabase reports no session until it can refresh, though the person is
 * still signed in. A session the server has really ended is removed from storage.
 */
async function savedAccount(): Promise<Account | null> {
  try {
    const raw = await authStorage.getItem(AUTH_KEY);
    const user = raw ? (JSON.parse(raw) as Partial<AuthSession>).user : null;
    return user ? { id: user.id, email: user.email ?? "" } : null;
  } catch (e) {
    console.warn("Failed to read the saved account", e);
    return null;
  }
}

/** Reports the account now and after every sign-in, refresh and sign-out. Returns the unsubscribe. */
export function watchAccount(onChange: (account: Account | null) => void) {
  const auth = supabase()?.auth;
  if (!auth) {
    onChange(null);
    return () => {};
  }
  const report = () => void savedAccount().then(onChange);
  report();
  const { data } = auth.onAuthStateChange(report);
  return () => data.subscription.unsubscribe();
}

/** Swaps Apple's identity token for a Supabase session. `nonce` is the original of the hash given to Apple. */
export async function signInWithAppleToken(token: string, nonce: string) {
  const { error } = await requireAuth().signInWithIdToken({ provider: "apple", token, nonce });
  if (error) throw error;
}

/** Signs out on this device only; the workouts saved on it stay. */
export async function signOut() {
  const { error } = await requireAuth().signOut({ scope: "local" });
  // Offline it still signs out, but reports that it couldn't tell the server.
  if (error && (await savedAccount())) throw error;
}

/** Tokens only need refreshing while the app is in the foreground. */
export function setAutoRefresh(active: boolean) {
  const auth = supabase()?.auth;
  if (active) auth?.startAutoRefresh();
  else auth?.stopAutoRefresh();
}

/** Whether there is a backend to sign in to. */
export function hasAuth() {
  return supabase() !== null;
}

export function requireAuth() {
  const client = supabase();
  if (!client) throw new Error("Supabase isn't set up yet (see docs/backend.md)");
  return client.auth;
}
