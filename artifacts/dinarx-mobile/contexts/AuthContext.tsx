import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getMobileSession, setAuthTokenGetter } from "@workspace/api-client-react";

type User = {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  status: "active" | "frozen";
};

type AuthState = {
  loading: boolean;
  token: string | null;
  user: User | null;
  signIn: (token: string, user: User) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: User) => void;
};

const STORAGE_KEY = "dinarx.auth.v1";

const AuthCtx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUserState] = useState<User | null>(null);
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  useEffect(() => {
    setAuthTokenGetter(() => tokenRef.current);
    return () => setAuthTokenGetter(null);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as { token: string; user: User };
        if (!parsed?.token || !parsed?.user) return;
        // Optimistically hydrate so UI renders immediately
        tokenRef.current = parsed.token;
        setToken(parsed.token);
        setUserState(parsed.user);
        // Validate token against server; if revoked/invalid → sign out
        try {
          const fresh = (await getMobileSession()) as User;
          if (fresh?.id) setUserState(fresh);
        } catch {
          tokenRef.current = null;
          setToken(null);
          setUserState(null);
          await AsyncStorage.removeItem(STORAGE_KEY);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const signIn = useCallback(async (newToken: string, newUser: User) => {
    setToken(newToken);
    setUserState(newUser);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ token: newToken, user: newUser }));
  }, []);

  const signOut = useCallback(async () => {
    setToken(null);
    setUserState(null);
    await AsyncStorage.removeItem(STORAGE_KEY);
  }, []);

  const setUser = useCallback((u: User) => {
    setUserState(u);
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      const t = raw ? (JSON.parse(raw) as { token: string }).token : null;
      if (t) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ token: t, user: u }));
    });
  }, []);

  const value = useMemo<AuthState>(
    () => ({ loading, token, user, signIn, signOut, setUser }),
    [loading, token, user, signIn, signOut, setUser],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
