"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import * as authApi from "@/api/auth";
import type { LoginInput, User } from "@/api/auth";
import { setUnauthorizedHandler } from "@/lib/api";
import { loginPathFor, PUBLIC_PATHS } from "@/lib/public-paths";

export type AuthStatus =
  "loading" | "authenticated" | "unauthenticated" | "error";

type AuthState = { user: User | null; status: AuthStatus };

type AuthContextValue = AuthState & {
  login: (input: LoginInput) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<User | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const signedIn = (user: User): AuthState => ({ user, status: "authenticated" });
const signedOut: AuthState = { user: null, status: "unauthenticated" };

// Read from window: usePathname suspends under cacheComponents on dynamic routes.
const redirectToLogin = (replace: (href: string) => void) => {
  const { pathname, search } = window.location;
  if (!PUBLIC_PATHS.has(pathname)) replace(loginPathFor(pathname, search));
};

const loadAuthState = async (): Promise<AuthState> => {
  try {
    const user = await authApi.getMe();
    return user ? signedIn(user) : signedOut;
  } catch {
    return { user: null, status: "error" };
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const [state, setState] = useState<AuthState>({
    user: null,
    status: "loading",
  });

  const refresh = async () => {
    const next = await loadAuthState();
    setState(next);
    return next.user;
  };

  const login = async (input: LoginInput) => {
    const user = await authApi.login(input);
    setState(signedIn(user));
    return user;
  };

  const logout = async () => {
    await authApi.logout();
    setState(signedOut);
  };

  useEffect(() => {
    let active = true;
    void loadAuthState().then((next) => {
      if (!active) return;
      setState(next);
      // The proxy only checks that a cookie exists; a stale or forged one gets this far.
      if (next.status === "unauthenticated")
        redirectToLogin((href) => router.replace(href));
    });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(
    () =>
      setUnauthorizedHandler(() => {
        setState(signedOut);
        redirectToLogin((href) => router.replace(href));
      }),
    [router],
  );

  return (
    <AuthContext.Provider value={{ ...state, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return context;
};

export const useMe = () => {
  const { user, status } = useAuth();
  return { user, status };
};
