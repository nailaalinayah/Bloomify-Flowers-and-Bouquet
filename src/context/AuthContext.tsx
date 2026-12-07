// NIM: 202410370110011

// 1. Imports
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../services/supabase";

// 2. Types
export type UserRole = "buyer" | "seller";

type AuthContextValue = {
  session: Session | null;
  role: UserRole;
  isSeller: boolean;
  loading: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, role?: UserRole) => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshRole: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// 3. Helper Function to Resolve Role from Profiles or Metadata
async function resolveUserRole(activeSession: Session | null): Promise<UserRole> {
  if (!activeSession?.user) {
    return "buyer";
  }

  const metadataRole: UserRole =
    activeSession.user.user_metadata?.role === "seller" ? "seller" : "buyer";

  if (!supabase) {
    return metadataRole;
  }

  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", activeSession.user.id)
      .maybeSingle();

    if (!error && data && (data.role === "seller" || data.role === "buyer")) {
      return data.role;
    }
  } catch {
    // Fallback ke user_metadata jika tabel profiles belum dijalankan
  }

  return metadataRole;
}

// 4. AuthProvider Component
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<UserRole>("buyer");
  const [loading, setLoading] = useState(supabase !== null);

  const syncRole = useCallback(async (nextSession: Session | null) => {
    const resolvedRole = await resolveUserRole(nextSession);
    setRole(resolvedRole);
  }, []);

  useEffect(() => {
    if (!supabase) return;

    let isMounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      setSession(nextSession);
      setLoading(true);
      syncRole(nextSession).finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [syncRole]);

  const requireClient = () => {
    if (!supabase) {
      throw new Error(
        "Supabase belum dikonfigurasi. Isi URL dan anon key di .env.local.",
      );
    }
    return supabase;
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await requireClient().auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
  };

  const signUp = async (
    email: string,
    password: string,
    selectedRole: UserRole = "buyer",
  ) => {
    const { data, error } = await requireClient().auth.signUp({
      email,
      password,
      options: {
        data: { role: selectedRole },
      },
    });
    if (error) throw error;
    return data.session !== null;
  };

  const signOut = async () => {
    const { error } = await requireClient().auth.signOut();
    if (error) throw error;
  };

  const refreshRole = async () => {
    await syncRole(session);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        role,
        isSeller: role === "seller",
        loading,
        configured: isSupabaseConfigured,
        signIn,
        signUp,
        signOut,
        refreshRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// 5. Custom Hook
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider");
  }

  return context;
}
