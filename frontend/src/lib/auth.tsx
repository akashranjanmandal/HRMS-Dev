"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api, ApiError, clearToken, getToken, loginPage, setToken } from "./api";
import { clearCache } from "./data";

/** Mirrors MeOut in backend/app/schemas/auth.py. */
export interface CurrentUser {
  id: number;
  email: string;
  role_code: string;
  role_name: string;
  permissions: string[];
  scope: "own" | "division" | "organisation";
  full_name: string | null;
  employee_id: number | null;
  must_change_password: boolean;
}

/** The dashboard is for people who look after others; everyone else starts at their own profile. */
export const homeFor = (user: CurrentUser) => (user.permissions.includes("report:view") ? "/dashboard" : "/profile");

/** Mirrors LoginOut in backend/app/schemas/auth.py. */
interface LoginOut {
  mfa_required: boolean;
  access_token?: string | null;
}

interface AuthState {
  user: CurrentUser | null;
  loading: boolean;
  /** Signed in, but the server did not answer. */
  unreachable: boolean;
  /** Step 1: email + password. Returns true when an OTP step is required. */
  login: (email: string, password: string) => Promise<{ mfaRequired: true } | { mfaRequired: false; user: CurrentUser }>;
  /** Step 2: email + the emailed one-time code. */
  verifyOtp: (email: string, code: string) => Promise<CurrentUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  /** True only if the signed-in user holds every code given. */
  hasPermission: (...codes: string[]) => boolean;
  /** True if the signed-in user holds any of the codes given. */
  hasAnyPermission: (...codes: string[]) => boolean;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreachable, setUnreachable] = useState(false);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setUnreachable(false);
    for (let attempt = 1; ; attempt++) {
      try {
        setUser(await api.get<CurrentUser>("/api/auth/me"));
        break;
      } catch (e) {
        const passing = e instanceof ApiError && (e.status === 0 || e.status >= 500);
        if (passing && attempt < 6) {
          await new Promise((r) => setTimeout(r, 2000 * attempt));
          continue;
        }
        setUnreachable(passing);
        setUser(null);
        break;
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post<LoginOut>("/api/auth/login", { email, password });
    if (res.mfa_required || !res.access_token) {
      return { mfaRequired: true as const };
    }
    clearCache();
    setToken(res.access_token);
    const me = await api.get<CurrentUser>("/api/auth/me");
    setUser(me);
    return { mfaRequired: false as const, user: me };
  }, []);

  const verifyOtp = useCallback(async (email: string, code: string) => {
    const res = await api.post<LoginOut>("/api/auth/verify-otp", { email, code });
    if (!res.access_token) {
      throw new Error("Sign-in did not return an access token");
    }
    clearCache();
    setToken(res.access_token);
    const me = await api.get<CurrentUser>("/api/auth/me");
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/api/auth/logout");
    } catch {
      /* best effort — the token may already be invalid */
    }
    clearToken();
    clearCache();
    setUser(null);
    window.location.href = loginPage();
  }, []);

  const hasPermission = useCallback(
    (...codes: string[]) => !!user && codes.every((c) => user.permissions.includes(c)),
    [user]
  );

  const hasAnyPermission = useCallback(
    (...codes: string[]) => !!user && codes.some((c) => user.permissions.includes(c)),
    [user]
  );

  return (
    <AuthContext.Provider
      value={{ user, loading, unreachable, login, verifyOtp, logout, refresh, hasPermission, hasAnyPermission }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
