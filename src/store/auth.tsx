import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { AppState } from "react-native";

import { hasAuth, requireAuth, setAutoRefresh, signInWithAppleToken, signOut, watchAccount, type Account } from "@/data/auth";
import { newId } from "@/data/ids";

/** Resolves to false if the person closed Apple's sheet. */
async function signInWithApple(): Promise<boolean> {
  requireAuth(); // Fails before Apple's sheet opens, rather than after.
  // Apple puts the hash in the token and Supabase checks it against the original, so a stolen token can't be reused.
  const nonce = newId();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashed,
    });
  } catch (e) {
    if (e instanceof Error && "code" in e && e.code === "ERR_REQUEST_CANCELED") return false;
    // Apple's own reasons are for developers ("failed for an unknown reason"); a missing Apple Account is the usual one.
    console.warn("Sign in with Apple failed", e);
    throw new Error("Apple didn't finish the request. Check that this device is signed in to an Apple Account.");
  }
  if (!credential.identityToken) throw new Error("Apple returned no identity token");
  await signInWithAppleToken(credential.identityToken, nonce);
  return true;
}

function useAuthState() {
  // undefined until the saved session has been read
  const [account, setAccount] = useState<Account | null>();

  /**
   * False on Android and the web, in Expo Go's simulator build, which lacks the native module, and in
   * any build made without the Supabase env vars.
   */
  const [canSignIn, setCanSignIn] = useState(false);

  useEffect(() => watchAccount(setAccount), []);

  useEffect(() => {
    if (hasAuth()) AppleAuthentication.isAvailableAsync().then(setCanSignIn);
  }, []);

  useEffect(() => {
    const app = AppState.addEventListener("change", (state) => setAutoRefresh(state === "active"));
    return () => app.remove();
  }, []);

  return { account, canSignIn, signInWithApple, signOut };
}

const AuthContext = createContext<ReturnType<typeof useAuthState> | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  return <AuthContext value={useAuthState()}>{children}</AuthContext>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
