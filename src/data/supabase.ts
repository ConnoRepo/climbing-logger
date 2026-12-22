import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { AUTH_KEY, authStorage } from "./storage";

let client: SupabaseClient | null = null;

/**
 * The app's one Supabase client, or null when the env vars aren't set (see .env.example): the
 * app works without an account, so a missing backend only turns signing in off. Created on first
 * use, because the web build renders on a server that has no storage.
 */
export function supabase() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  client ??= createClient(url, key, {
    auth: {
      storage: authStorage,
      storageKey: AUTH_KEY,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  return client;
}
