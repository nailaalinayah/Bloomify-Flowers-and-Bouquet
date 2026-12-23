
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { router, useRootNavigationState, type Href } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Platform } from "react-native";
import {
  configureNotificationHandler,
  getExpoProjectId,
  getNotificationPermissionStatusAsync,
  registerForPushNotificationsAsync,
  resolveNotificationRoute,
  type NotificationPayloadData,
} from "../services/notificationService";
import { supabase } from "../services/supabase";
import { useAuth } from "./AuthContext";

configureNotificationHandler();

export type ReceivedNotificationSummary = {
  id: string;
  title: string;
  body: string;
  data: NotificationPayloadData;
  receivedAt: string;
};

export type NotificationInteractionSummary = {
  id: string;
  title: string;
  body: string;
  data: NotificationPayloadData;
  resolvedRoute: string;
  usedFallback: boolean;
  source: "background_or_foreground_tap" | "cold_start" | "simulated_tap";
  handledAt: string;
};

type NotificationContextValue = {
  expoPushToken: string | null;
  permissionStatus: Notifications.PermissionStatus | "unsupported" | "unknown";
  isPhysicalDevice: boolean;
  projectId: string | null;
  registeringToken: boolean;
  tokenError: string | null;
  lastReceivedNotification: ReceivedNotificationSummary | null;
  lastInteraction: NotificationInteractionSummary | null;
  registerPushToken: () => Promise<void>;
  refreshPermissionStatus: () => Promise<void>;
  simulatePayloadNavigation: (
    data: NotificationPayloadData,
  ) => NotificationInteractionSummary;
};

const NotificationContext = createContext<NotificationContextValue | undefined>(
  undefined,
);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { session, isSeller, loading: authLoading } = useAuth();
  const rootNavigationState = useRootNavigationState();
  const isRouterReady = Boolean(rootNavigationState?.key);

  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<
    Notifications.PermissionStatus | "unsupported" | "unknown"
  >("unknown");
  const [registeringToken, setRegisteringToken] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [lastReceivedNotification, setLastReceivedNotification] =
    useState<ReceivedNotificationSummary | null>(null);
  const [lastInteraction, setLastInteraction] =
    useState<NotificationInteractionSummary | null>(null);

  const handledResponseKeysRef = useRef<Set<string>>(new Set());
  const pendingColdStartResponseRef =
    useRef<Notifications.NotificationResponse | null>(null);
  const autoRegisteredUserRef = useRef<string | null>(null);

  const isPhysicalDevice = Platform.OS !== "web" && Device.isDevice;
  const projectId = getExpoProjectId();

  useEffect(() => {
    setExpoPushToken(null);
    setTokenError(null);
  }, [session?.user?.id]);

  const refreshPermissionStatus = useCallback(async () => {
    const status = await getNotificationPermissionStatusAsync();
    setPermissionStatus(status);
  }, []);

  const registerPushToken = useCallback(async () => {
    if (registeringToken) return;

    setRegisteringToken(true);
    setTokenError(null);

    try {
      const result = await registerForPushNotificationsAsync();

      setPermissionStatus(result.permissionStatus);
      setExpoPushToken(result.token);

      if (result.error) {
        throw new Error(result.error);
      }

      if (!result.token) {
        throw new Error("Expo Push Token tidak berhasil diperoleh.");
      }

      if (!session?.user?.id) {
        throw new Error("Pengguna belum login. Silakan login kembali.");
      }

      if (!supabase) {
        throw new Error(
          "Supabase belum dikonfigurasi. Periksa file .env.local.",
        );
      }

      const { error } = await supabase
        .from("push_tokens")
        .upsert(
          {
            user_id: session.user.id,
            expo_push_token: result.token,
            platform: Platform.OS,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: "expo_push_token",
          },
        );

      if (error) {
        throw new Error(
          `Gagal menyimpan token ke Supabase: ${error.message}`,
        );
      }

      setTokenError(null);
      console.log("Expo Push Token berhasil disimpan ke Supabase.");
    } catch (err) {
      console.error("Push Token Registration Error:", err);

      const errorMessage =
        typeof err === "object" &&
        err !== null &&
        "message" in err
          ? String(err.message)
          : String(err);

      setTokenError(errorMessage);
    } finally {
      setRegisteringToken(false);
    }
  }, [registeringToken, session]);

  // Otomatis mendaftarkan token setelah pengguna login
  useEffect(() => {
    const userId = session?.user?.id;

    if (authLoading) return;

    if (!userId) {
      autoRegisteredUserRef.current = null;
      return;
    }

    if (!isPhysicalDevice) return;

    if (autoRegisteredUserRef.current === userId) return;

    autoRegisteredUserRef.current = userId;
    void registerPushToken();
  }, [
    authLoading,
    isPhysicalDevice,
    session?.user?.id,
    registerPushToken,
  ]);

  useEffect(() => {
    let active = true;

    getNotificationPermissionStatusAsync()
      .then((status) => {
        if (active) {
          setPermissionStatus(status);
        }
      })
      .catch(() => {
        // Abaikan jika gagal membaca status awal
      });

    return () => {
      active = false;
    };
  }, []);

  const processNotificationResponse = useCallback(
    (
      response: Notifications.NotificationResponse,
      source: "background_or_foreground_tap" | "cold_start",
    ) => {
      const requestId = response.notification.request.identifier;
      const dedupeKey = `${requestId}:${response.actionIdentifier}`;

      if (handledResponseKeysRef.current.has(dedupeKey)) {
        return;
      }

      handledResponseKeysRef.current.add(dedupeKey);

      const content = response.notification.request.content;
      const rawData = (content.data ?? {}) as NotificationPayloadData;
      const resolved = resolveNotificationRoute(rawData, isSeller);

      setLastInteraction({
        id: requestId,
        title: content.title ?? "(Tanpa judul)",
        body: content.body ?? "",
        data: rawData,
        resolvedRoute: resolved.target,
        usedFallback: resolved.usedFallback,
        source,
        handledAt: new Date().toLocaleTimeString("id-ID"),
      });

      if (session && isRouterReady) {
        try {
          if (resolved.target === "/") {
            router.replace("/");
          } else {
            router.push(resolved.target as Href);
          }
        } catch {
          router.replace("/");
        }
      }

      if (typeof Notifications.clearLastNotificationResponse === "function") {
        try {
          Notifications.clearLastNotificationResponse();
        } catch {
          // Aman diabaikan pada platform yang tidak mendukung
        }
      }
    },
    [isRouterReady, isSeller, session],
  );

  const simulatePayloadNavigation = useCallback(
    (data: NotificationPayloadData): NotificationInteractionSummary => {
      const resolved = resolveNotificationRoute(data, isSeller);

      const summary: NotificationInteractionSummary = {
        id: `sim-${Date.now()}`,
        title: "Simulasi Ketukan Notifikasi",
        body: `Payload screen: ${String(data.screen ?? "(kosong)")}`,
        data,
        resolvedRoute: resolved.target,
        usedFallback: resolved.usedFallback,
        source: "simulated_tap",
        handledAt: new Date().toLocaleTimeString("id-ID"),
      };

      setLastInteraction(summary);

      if (session && isRouterReady) {
        try {
          if (resolved.target === "/") {
            router.replace("/");
          } else {
            router.push(resolved.target as Href);
          }
        } catch {
          router.replace("/");
        }
      }

      return summary;
    },
    [isRouterReady, isSeller, session],
  );

  useEffect(() => {
    if (Platform.OS === "web") {
      return;
    }

    const receivedSubscription =
      Notifications.addNotificationReceivedListener((notification) => {
        const content = notification.request.content;

        setLastReceivedNotification({
          id: notification.request.identifier,
          title: content.title ?? "(Tanpa judul)",
          body: content.body ?? "",
          data: (content.data ?? {}) as NotificationPayloadData,
          receivedAt: new Date().toLocaleTimeString("id-ID"),
        });
      });

    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        if (!session || authLoading || !isRouterReady) {
          pendingColdStartResponseRef.current = response;
          return;
        }

        processNotificationResponse(response, "background_or_foreground_tap");
      });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [authLoading, isRouterReady, processNotificationResponse, session]);

  useEffect(() => {
    if (Platform.OS === "web" || authLoading || !isRouterReady || !session) {
      return;
    }

    if (pendingColdStartResponseRef.current) {
      const pending = pendingColdStartResponseRef.current;
      pendingColdStartResponseRef.current = null;
      processNotificationResponse(pending, "cold_start");
      return;
    }

    let active = true;

    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (active && response) {
          processNotificationResponse(response, "cold_start");
        }
      })
      .catch(() => {
        // Abaikan jika getLastNotificationResponseAsync tidak tersedia
      });

    return () => {
      active = false;
    };
  }, [authLoading, isRouterReady, processNotificationResponse, session]);

  return (
    <NotificationContext.Provider
      value={{
        expoPushToken,
        permissionStatus,
        isPhysicalDevice,
        projectId,
        registeringToken,
        tokenError,
        lastReceivedNotification,
        lastInteraction,
        registerPushToken,
        refreshPermissionStatus,
        simulatePayloadNavigation,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);

  if (!context) {
    throw new Error(
      "useNotifications harus digunakan di dalam NotificationProvider",
    );
  }

  return context;
}
