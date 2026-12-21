// 1. Imports
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";

// 2. Constants & Types
export const BLOOMIFY_NOTIFICATION_CHANNEL_ID = "bloomify-default";

export type NotificationPayloadData = {
  screen?: string;
  type?: string;
  [key: string]: unknown;
};

export type PushRegistrationResult = {
  token: string | null;
  permissionStatus: Notifications.PermissionStatus | "unsupported";
  isPhysicalDevice: boolean;
  projectId: string | null;
  error: string | null;
};

export type ResolvedNotificationRoute = {
  target: string;
  requestedScreen: string | null;
  usedFallback: boolean;
};

const VALID_STATIC_ROUTES = new Set([
  "/",
  "/favorites",
  "/cart",
  "/checkout",
  "/branches",
  "/map",
  "/explore",
  "/notifications",
  "/success",
]);

const VALID_SELLER_ROUTES = new Set([
  "/seller",
  "/seller/product-form",
  "/seller/branch-form",
]);

// 3. Notification Handler (Foreground Presentation)
let handlerConfigured = false;

export function configureNotificationHandler() {
  if (handlerConfigured || Platform.OS === "web") {
    return;
  }

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  handlerConfigured = true;
}

// 4. Android Notification Channel & Permissions
export async function ensureAndroidNotificationChannelAsync(): Promise<void> {
  if (Platform.OS !== "android") {
    return;
  }

  await Notifications.setNotificationChannelAsync(
    BLOOMIFY_NOTIFICATION_CHANNEL_ID,
    {
      name: "Bloomify Notifikasi",
      description: "Promo bunga, pengingat koleksi, dan status pesanan Bloomify",
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#B95F85",
      sound: "default",
    },
  );
}

export async function getNotificationPermissionStatusAsync(): Promise<
  Notifications.PermissionStatus | "unsupported"
> {
  if (Platform.OS === "web") {
    return "unsupported";
  }
  const { status } = await Notifications.getPermissionsAsync();
  return status;
}

export async function ensureNotificationPermissionsAsync(): Promise<{
  granted: boolean;
  status: Notifications.PermissionStatus | "unsupported";
  error: string | null;
}> {
  if (Platform.OS === "web") {
    return {
      granted: false,
      status: "unsupported",
      error: "Notifikasi native Expo tidak didukung di browser web.",
    };
  }

  await ensureAndroidNotificationChannelAsync();

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== Notifications.PermissionStatus.GRANTED) {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== Notifications.PermissionStatus.GRANTED) {
    return {
      granted: false,
      status: finalStatus,
      error:
        "Izin notifikasi ditolak. Aktifkan izin notifikasi di pengaturan perangkat untuk menerima pemberitahuan Bloomify.",
    };
  }

  return {
    granted: true,
    status: finalStatus,
    error: null,
  };
}

// 5. Expo ProjectId & Push Token Registration
export function getExpoProjectId(): string | null {
  const fromExpoConfig = Constants.expoConfig?.extra as
    | { eas?: { projectId?: unknown } }
    | undefined;
  const configProjectId = fromExpoConfig?.eas?.projectId;
  if (typeof configProjectId === "string" && configProjectId.trim() !== "") {
    return configProjectId.trim();
  }

  const easConfigProjectId = Constants.easConfig?.projectId;
  if (
    typeof easConfigProjectId === "string" &&
    easConfigProjectId.trim() !== ""
  ) {
    return easConfigProjectId.trim();
  }

  return null;
}

export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  const projectId = getExpoProjectId();

  if (Platform.OS === "web") {
    return {
      token: null,
      permissionStatus: "unsupported",
      isPhysicalDevice: false,
      projectId,
      error:
        "Registrasi Expo Push Token hanya tersedia di perangkat fisik Android/iOS melalui development build.",
    };
  }

  if (!Device.isDevice) {
    const currentStatus = await getNotificationPermissionStatusAsync();
    return {
      token: null,
      permissionStatus: currentStatus,
      isPhysicalDevice: false,
      projectId,
      error:
        "Perangkat terdeteksi sebagai emulator/simulator. Expo Push Token hanya dapat diambil di perangkat fisik.",
    };
  }

  const permission = await ensureNotificationPermissionsAsync();
  if (!permission.granted) {
    return {
      token: null,
      permissionStatus: permission.status,
      isPhysicalDevice: true,
      projectId,
      error: permission.error,
    };
  }

  if (!projectId) {
    return {
      token: null,
      permissionStatus: permission.status,
      isPhysicalDevice: true,
      projectId: null,
      error:
        "EAS projectId belum ditemukan pada konfigurasi Expo (app.json -> extra.eas.projectId). Hubungkan proyek ke EAS terlebih dahulu sebelum mengambil Expo Push Token.",
    };
  }

  try {
    const tokenResponse = await Notifications.getExpoPushTokenAsync({
      projectId,
    });

    return {
      token: tokenResponse.data,
      permissionStatus: permission.status,
      isPhysicalDevice: true,
      projectId,
      error: null,
    };
  } catch (err) {
    return {
      token: null,
      permissionStatus: permission.status,
      isPhysicalDevice: true,
      projectId,
      error:
        err instanceof Error
          ? `Gagal mengambil Expo Push Token: ${err.message}`
          : "Gagal mengambil Expo Push Token. Pastikan koneksi internet dan konfigurasi FCM/EAS valid.",
    };
  }
}

// 6. Local & Scheduled Notification Actions
async function assertCanScheduleLocalNotification(): Promise<void> {
  const permission = await ensureNotificationPermissionsAsync();
  if (!permission.granted) {
    throw new Error(permission.error ?? "Izin notifikasi belum diberikan.");
  }
}

export async function sendInstantBloomifyNotification(): Promise<string> {
  await assertCanScheduleLocalNotification();

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Koleksi Baru Bloomify! 🌷",
      body: "Buket mawar dan bunga segar pilihan sudah tersedia. Lihat koleksinya sekarang!",
      sound: "default",
      data: {
        screen: "/",
        type: "collection_reminder",
      },
    },
    trigger: null,
  });
}

export async function scheduleDelayedBloomifyNotification(
  seconds = 5,
): Promise<string> {
  await assertCanScheduleLocalNotification();

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Promo Spesial Bloomify! 💐",
      body: "Dapatkan bunga favoritmu dengan penawaran spesial hari ini.",
      sound: "default",
      data: {
        screen: "/favorites",
        type: "promotion",
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId:
        Platform.OS === "android"
          ? BLOOMIFY_NOTIFICATION_CHANNEL_ID
          : undefined,
    },
  });
}

export async function scheduleSpecificTimeBloomifyNotification(
  targetDate: Date,
): Promise<string> {
  await assertCanScheduleLocalNotification();

  if (targetDate.getTime() <= Date.now()) {
    throw new Error("Waktu jadwal notifikasi harus berada di masa depan.");
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Pengingat Pesanan Bloomify 🛒",
      body: "Jangan lupa periksa keranjang atau temukan cabang Bloomify terdekatmu.",
      sound: "default",
      data: {
        screen: "/cart",
        type: "order_reminder",
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: targetDate,
      channelId:
        Platform.OS === "android"
          ? BLOOMIFY_NOTIFICATION_CHANNEL_ID
          : undefined,
    },
  });
}

export async function listScheduledNotificationsAsync(): Promise<
  Notifications.NotificationRequest[]
> {
  if (Platform.OS === "web") {
    return [];
  }
  return Notifications.getAllScheduledNotificationsAsync();
}

export async function cancelScheduledNotificationById(
  identifier: string,
): Promise<void> {
  if (Platform.OS === "web") {
    return;
  }
  await Notifications.cancelScheduledNotificationAsync(identifier);
}

export async function cancelAllScheduledNotificationsAsync(): Promise<void> {
  if (Platform.OS === "web") {
    return;
  }
  await Notifications.cancelAllScheduledNotificationsAsync();
}

// 7. Payload Route Validation & Fallback
export function resolveNotificationRoute(
  rawData: Record<string, unknown> | undefined | null,
  isSeller: boolean,
): ResolvedNotificationRoute {
  const rawScreen =
    rawData && typeof rawData.screen === "string" ? rawData.screen.trim() : "";

  if (!rawScreen) {
    return {
      target: "/",
      requestedScreen: null,
      usedFallback: true,
    };
  }

  const normalized = rawScreen.startsWith("/") ? rawScreen : `/${rawScreen}`;
  const pathOnly = normalized.split(/[?#]/, 1)[0];

  if (VALID_STATIC_ROUTES.has(pathOnly)) {
    return {
      target: normalized,
      requestedScreen: rawScreen,
      usedFallback: false,
    };
  }

  if (isSeller && VALID_SELLER_ROUTES.has(pathOnly)) {
    return {
      target: normalized,
      requestedScreen: rawScreen,
      usedFallback: false,
    };
  }

  if (/^\/product\/[A-Za-z0-9_-]+$/.test(pathOnly)) {
    return {
      target: pathOnly,
      requestedScreen: rawScreen,
      usedFallback: false,
    };
  }

  return {
    target: "/",
    requestedScreen: rawScreen,
    usedFallback: true,
  };
}
