import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import authService, { type User } from "../services/auth";
import { toast } from "./use-toast";
import { queryClient } from "@/lib/queryClient";

type AuthContextType = {
  user: User | null;
  loading: boolean;
  waking: boolean;
  login: (userData: User) => void;
  updateUser: (partial: Partial<User>) => void;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [waking, setWaking] = useState(false);
  const pending = useRef<Promise<User | null> | null>(null);
  const signingOut = useRef<Promise<void> | null>(null);

  const login = (userData: User) => {
    queryClient.clear();
    pending.current = null;
    setUser(userData);
    setLoading(false);
    setWaking(false);
  };

  const updateUser = (partial: Partial<User>) => {
    setUser((current) => (current ? { ...current, ...partial } : current));
  };

  const logout = () => {
    signingOut.current ??= authService.logout().then(() => {
      queryClient.clear();
      pending.current = null;
      setUser(null);
      setLoading(false);
    }).catch(() => {
      toast({ variant: "destructive", title: "Could not sign out. Please try again." });
    }).finally(() => {
      signingOut.current = null;
    });
    return signingOut.current;
  };

  useEffect(() => {
    let active = true;
    const wakeTimer = window.setTimeout(() => {
      if (active) setWaking(true);
    }, 3000);
    const request = pending.current ??= authService.getCurrentUser();
    request.catch(() => {
      if (active && pending.current === request) {
        const publicPaths = ['/', '/login', '/signup', '/privacy', '/terms', '/support', '/forgot-password'];
        const isPublic = publicPaths.includes(window.location.pathname) ||
          window.location.pathname.startsWith('/reset-password');
        if (!isPublic) {
          toast({ variant: "destructive", title: "Could not check your session. Please try again." });
        }
      }
      return null;
    }).then((current) => {
      if (!active || pending.current !== request) return;
      window.clearTimeout(wakeTimer);
      pending.current = null;
      setUser(current);
      setWaking(false);
      setLoading(false);
    });
    return () => {
      active = false;
      window.clearTimeout(wakeTimer);
    };
  }, []);

  const isAuthenticated = user !== null;

  return (
    <AuthContext.Provider value={{ user, loading, waking, login, updateUser, logout, isAuthenticated }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
