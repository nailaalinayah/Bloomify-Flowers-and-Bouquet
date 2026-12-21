
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { isSupabaseConfigured, supabase } from "../services/supabase";
import { getExpoProjectId } from "../services/notificationService";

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
    const client = requireClient();

    if (session?.user?.id && Platform.OS !== "web" && Device.isDevice) {
      const projectId = getExpoProjectId();

      if (projectId) {
        const tokenResult = await Notifications.getExpoPushTokenAsync({
          projectId,
        });

        const { error: deleteError } = await client
          .from("push_tokens")
          .delete()
          .eq("user_id", session.user.id)
          .eq("expo_push_token", tokenResult.data);

        if (deleteError) {
          throw new Error(
            `Gagal menghapus token notifikasi: ${deleteError.message}`,
          );
        }
      }
    }

    const { error } = await client.auth.signOut();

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

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider");
  }

  return context;
}
