// 1. Imports
import * as Clipboard from "expo-clipboard";
import type * as Notifications from "expo-notifications";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useNotifications } from "../context/NotificationContext";
import {
  cancelAllScheduledNotificationsAsync,
  cancelScheduledNotificationById,
  listScheduledNotificationsAsync,
  scheduleDelayedBloomifyNotification,
  scheduleSpecificTimeBloomifyNotification,
  sendInstantBloomifyNotification,
} from "../services/notificationService";

// 2. Helper Functions
function getDefaultTimeInput(): string {
  const future = new Date(Date.now() + 2 * 60 * 1000);
  const hours = String(future.getHours()).padStart(2, "0");
  const minutes = String(future.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function parseTargetTime(timeText: string): Date {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeText.trim());
  if (!match) {
    throw new Error("Format waktu harus HH:MM (contoh: 14:30).");
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new Error("Jam harus 00–23 dan menit 00–59.");
  }

  const target = new Date();
  target.setHours(hours, minutes, 0, 0);
  if (target.getTime() <= Date.now()) {
    target.setDate(target.getDate() + 1);
  }
  return target;
}

// 3. Notifications Screen Component
export default function NotificationsScreen() {
  const {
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
  } = useNotifications();

  const [scheduledList, setScheduledList] = useState<
    Notifications.NotificationRequest[]
  >([]);
  const [loadingScheduled, setLoadingScheduled] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [timeInput, setTimeInput] = useState(getDefaultTimeInput);
  const [statusMessage, setStatusMessage] = useState("");
  const [copiedNotice, setCopiedNotice] = useState(false);

  // 4. Load Scheduled Notifications
  const refreshScheduledList = useCallback(async () => {
    setLoadingScheduled(true);
    try {
      const items = await listScheduledNotificationsAsync();
      setScheduledList(items);
    } catch {
      setScheduledList([]);
    } finally {
      setLoadingScheduled(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    listScheduledNotificationsAsync()
      .then((items) => {
        if (active) {
          setScheduledList(items);
        }
      })
      .catch(() => {
        if (active) {
          setScheduledList([]);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // 5. Local & Scheduled Notification Handlers
  const handleSendInstant = async () => {
    if (busyAction) return;
    setBusyAction("instant");
    setStatusMessage("");
    try {
      const id = await sendInstantBloomifyNotification();
      await refreshPermissionStatus();
      setStatusMessage(`Notifikasi instan dikirim (ID: ${id}).`);
    } catch (err) {
      Alert.alert(
        "Gagal mengirim notifikasi",
        err instanceof Error ? err.message : "Terjadi kesalahan.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleScheduleDelayed = async () => {
    if (busyAction) return;
    setBusyAction("delayed");
    setStatusMessage("");
    try {
      const id = await scheduleDelayedBloomifyNotification(5);
      await refreshPermissionStatus();
      await refreshScheduledList();
      setStatusMessage(
        `Notifikasi tertunda 5 detik dijadwalkan (ID: ${id}).`,
      );
    } catch (err) {
      Alert.alert(
        "Gagal menjadwalkan notifikasi",
        err instanceof Error ? err.message : "Terjadi kesalahan.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleScheduleSpecificTime = async (customDate?: Date) => {
    if (busyAction) return;
    setBusyAction("specific");
    setStatusMessage("");
    try {
      const targetDate = customDate ?? parseTargetTime(timeInput);
      const id = await scheduleSpecificTimeBloomifyNotification(targetDate);
      await refreshPermissionStatus();
      await refreshScheduledList();
      setStatusMessage(
        `Notifikasi dijadwalkan untuk ${targetDate.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })} (ID: ${id}).`,
      );
    } catch (err) {
      Alert.alert(
        "Gagal menjadwalkan waktu",
        err instanceof Error ? err.message : "Format waktu tidak valid.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelOne = async (identifier: string) => {
    if (busyAction) return;
    setBusyAction(`cancel-${identifier}`);
    setStatusMessage("");
    try {
      await cancelScheduledNotificationById(identifier);
      await refreshScheduledList();
      setStatusMessage(`Jadwal notifikasi ${identifier} dibatalkan.`);
    } catch (err) {
      Alert.alert(
        "Gagal membatalkan",
        err instanceof Error ? err.message : "Terjadi kesalahan.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelAll = async () => {
    if (busyAction) return;
    setBusyAction("cancel-all");
    setStatusMessage("");
    try {
      await cancelAllScheduledNotificationsAsync();
      await refreshScheduledList();
      setStatusMessage("Semua notifikasi terjadwal telah dibatalkan.");
    } catch (err) {
      Alert.alert(
        "Gagal membatalkan jadwal",
        err instanceof Error ? err.message : "Terjadi kesalahan.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyToken = async () => {
    if (!expoPushToken) return;
    try {
      await Clipboard.setStringAsync(expoPushToken);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2500);
    } catch {
      Alert.alert("Gagal menyalin", "Tidak dapat menyalin token ke clipboard.");
    }
  };

  // 6. Render UI
  return (
    <ScrollView style={styles.container}>
      <View style={styles.heroCard}>
        <Text style={styles.heroTitle}>Notifikasi Bloomify 🔔</Text>
        <Text style={styles.heroSubtitle}>
          Uji pemberitahuan lokal, terjadwal, registrasi Expo Push Token, dan
          navigasi payload di sini.
        </Text>
      </View>

      {/* Bagian B & C: Pendaftaran Expo Push Token */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Pendaftaran Expo Push Token</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Perangkat:</Text>
          <Text style={styles.infoValue}>
            {isPhysicalDevice ? "Perangkat Fisik" : "Emulator / Web"}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Status Izin:</Text>
          <Text style={styles.infoValue}>{permissionStatus}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>EAS Project ID:</Text>
          <Text style={styles.infoValue}>
            {projectId ?? "Belum dikonfigurasi"}
          </Text>
        </View>

        <Pressable
          style={[
            styles.primaryButton,
            registeringToken && styles.disabledButton,
          ]}
          onPress={registerPushToken}
          disabled={registeringToken}
        >
          {registeringToken ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryButtonText}>
              Daftarkan / Ambil Expo Push Token
            </Text>
          )}
        </Pressable>

        {tokenError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{tokenError}</Text>
          </View>
        )}

        {expoPushToken && (
          <View style={styles.tokenBox}>
            <Text style={styles.tokenLabel}>Expo Push Token:</Text>
            <Text selectable style={styles.tokenText}>
              {expoPushToken}
            </Text>
            <Pressable style={styles.copyButton} onPress={handleCopyToken}>
              <Text style={styles.copyButtonText}>
                {copiedNotice ? "✓ Token Disalin!" : "📋 Salin Token"}
              </Text>
            </Pressable>
          </View>
        )}

        <View style={styles.tipBox}>
          <Text style={styles.tipTitle}>Pengujian Push Jarak Jauh</Text>
          <Text style={styles.tipText}>
            Kirim push ke token di atas lewat https://expo.dev/notifications
            menggunakan development build dengan contoh JSON data:
          </Text>
          <Text selectable style={styles.codeText}>
            {`{\n  "screen": "/favorites",\n  "type": "promotion"\n}`}
          </Text>
        </View>
      </View>

      {/* Bagian A: Pemberitahuan Lokal & Terjadwal */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Notifikasi Lokal & Terjadwal</Text>
        <Text style={styles.sectionDesc}>
          Pengingat koleksi, promo spesial, dan pengingat pesanan Bloomify.
        </Text>

        <Pressable
          style={[
            styles.primaryButton,
            busyAction !== null && styles.disabledButton,
          ]}
          onPress={handleSendInstant}
          disabled={busyAction !== null}
        >
          {busyAction === "instant" ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryButtonText}>
              Kirim Notifikasi Instan
            </Text>
          )}
        </Pressable>

        <Pressable
          style={[
            styles.secondaryButton,
            busyAction !== null && styles.disabledButton,
          ]}
          onPress={handleScheduleDelayed}
          disabled={busyAction !== null}
        >
          {busyAction === "delayed" ? (
            <ActivityIndicator color="#8C4765" />
          ) : (
            <Text style={styles.secondaryButtonText}>
              Notifikasi Tertunda (5 Detik)
            </Text>
          )}
        </Pressable>

        <Text style={styles.inputLabel}>
          Jadwalkan Waktu Tertentu (Format HH:MM)
        </Text>
        <View style={styles.timeRow}>
          <TextInput
            style={styles.timeInput}
            value={timeInput}
            onChangeText={setTimeInput}
            placeholder="HH:MM"
            placeholderTextColor="#A98A99"
            keyboardType="numbers-and-punctuation"
            editable={busyAction === null}
          />
          <Pressable
            style={[
              styles.scheduleTimeButton,
              busyAction !== null && styles.disabledButton,
            ]}
            onPress={() => handleScheduleSpecificTime()}
            disabled={busyAction !== null}
          >
            {busyAction === "specific" ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>Jadwalkan</Text>
            )}
          </Pressable>
        </View>

        <Pressable
          style={styles.presetLink}
          onPress={() =>
            handleScheduleSpecificTime(new Date(Date.now() + 30 * 1000))
          }
          disabled={busyAction !== null}
        >
          <Text style={styles.presetLinkText}>
            Atau jadwalkan cepat +30 detik dari sekarang →
          </Text>
        </Pressable>

        {statusMessage !== "" && (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeText}>{statusMessage}</Text>
          </View>
        )}

        <View style={styles.scheduledHeader}>
          <Text style={styles.scheduledTitle}>
            Notifikasi Terjadwal ({scheduledList.length})
          </Text>
          <Pressable
            onPress={refreshScheduledList}
            disabled={loadingScheduled}
          >
            <Text style={styles.refreshText}>
              {loadingScheduled ? "Memuat..." : "↻ Segarkan"}
            </Text>
          </Pressable>
        </View>

        {scheduledList.length === 0 ? (
          <Text style={styles.emptyText}>
            Belum ada notifikasi yang sedang dijadwalkan.
          </Text>
        ) : (
          <>
            {scheduledList.map((item) => (
              <View key={item.identifier} style={styles.scheduledItem}>
                <View style={styles.scheduledInfo}>
                  <Text style={styles.scheduledItemTitle}>
                    {item.content.title ?? "Notifikasi Bloomify"}
                  </Text>
                  <Text style={styles.scheduledItemBody}>
                    {item.content.body ?? ""}
                  </Text>
                  <Text style={styles.scheduledItemMeta}>
                    ID: {item.identifier}
                  </Text>
                </View>
                <Pressable
                  style={styles.cancelOneButton}
                  onPress={() => handleCancelOne(item.identifier)}
                  disabled={busyAction !== null}
                >
                  <Text style={styles.cancelOneText}>Batalkan</Text>
                </Pressable>
              </View>
            ))}

            <Pressable
              style={styles.cancelAllButton}
              onPress={handleCancelAll}
              disabled={busyAction !== null}
            >
              <Text style={styles.cancelAllText}>
                Batalkan Semua Jadwal Notifikasi
              </Text>
            </Pressable>
          </>
        )}
      </View>

      {/* Bagian D: Penerima & Uji Perutean Payload */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Penerima & Perutean Notifikasi</Text>
        <Text style={styles.sectionDesc}>
          Pantau notifikasi foreground, background, maupun cold-start, serta uji
          navigasi payload Expo Router.
        </Text>

        <View style={styles.monitorBox}>
          <Text style={styles.monitorTitle}>Notifikasi Foreground Terakhir</Text>
          {lastReceivedNotification ? (
            <>
              <Text style={styles.monitorBody}>
                {lastReceivedNotification.title} —{" "}
                {lastReceivedNotification.body}
              </Text>
              <Text style={styles.monitorMeta}>
                Diterima: {lastReceivedNotification.receivedAt} | Data:{" "}
                {JSON.stringify(lastReceivedNotification.data)}
              </Text>
            </>
          ) : (
            <Text style={styles.monitorEmpty}>
              Belum ada notifikasi diterima saat aplikasi terbuka.
            </Text>
          )}
        </View>

        <View style={styles.monitorBox}>
          <Text style={styles.monitorTitle}>Interaksi Ketukan Terakhir</Text>
          {lastInteraction ? (
            <>
              <Text style={styles.monitorBody}>
                Sumber: {lastInteraction.source} → Tujuan:{" "}
                {lastInteraction.resolvedRoute}
                {lastInteraction.usedFallback ? " (Fallback ke /)" : ""}
              </Text>
              <Text style={styles.monitorMeta}>
                Waktu: {lastInteraction.handledAt} | Data:{" "}
                {JSON.stringify(lastInteraction.data)}
              </Text>
            </>
          ) : (
            <Text style={styles.monitorEmpty}>
              Belum ada notifikasi yang diketuk.
            </Text>
          )}
        </View>

        <View style={styles.routeTestRow}>
          <Pressable
            style={styles.routeTestButton}
            onPress={() =>
              simulatePayloadNavigation({
                screen: "/branches",
                type: "branch_info",
              })
            }
          >
            <Text style={styles.routeTestText}>Uji → /branches</Text>
          </Pressable>

          <Pressable
            style={styles.routeTestButton}
            onPress={() =>
              simulatePayloadNavigation({
                screen: "/favorites",
                type: "promotion",
              })
            }
          >
            <Text style={styles.routeTestText}>Uji → /favorites</Text>
          </Pressable>
        </View>

        <Pressable
          style={styles.routeFallbackButton}
          onPress={() =>
            simulatePayloadNavigation({
              screen: "/route-tidak-valid",
              type: "invalid_payload_test",
            })
          }
        >
          <Text style={styles.routeFallbackText}>
            Uji Payload Tidak Valid (Fallback → /)
          </Text>
        </Pressable>
      </View>

      <Text style={styles.footer}>Bloomify Notifications — SDK 58 🌸</Text>
    </ScrollView>
  );
}

// 7. Styles (Konsisten dengan tema Bloomify)
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF9FC",
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  heroCard: {
    backgroundColor: "#F8DDE9",
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: "bold",
    color: "#884260",
  },
  heroSubtitle: {
    color: "#815D6D",
    marginTop: 6,
    lineHeight: 20,
  },
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#F3E2EA",
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#87435F",
    marginBottom: 8,
  },
  sectionDesc: {
    color: "#927583",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
    gap: 10,
  },
  infoLabel: {
    color: "#927583",
    fontSize: 13,
  },
  infoValue: {
    color: "#603B4E",
    fontSize: 13,
    fontWeight: "600",
    flexShrink: 1,
    textAlign: "right",
  },
  primaryButton: {
    backgroundColor: "#B95F85",
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: "center",
    marginTop: 12,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  secondaryButton: {
    backgroundColor: "#F5E7EE",
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: "center",
    marginTop: 10,
  },
  secondaryButtonText: {
    color: "#8C4765",
    fontWeight: "bold",
  },
  disabledButton: {
    opacity: 0.6,
  },
  errorBox: {
    backgroundColor: "#FFF0F3",
    borderColor: "#E8B7C8",
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
  },
  errorText: {
    color: "#A52D4E",
    fontSize: 13,
    lineHeight: 19,
  },
  tokenBox: {
    backgroundColor: "#FFF9FC",
    borderWidth: 1,
    borderColor: "#F0D5E1",
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
  },
  tokenLabel: {
    color: "#82415E",
    fontWeight: "bold",
    fontSize: 12,
    marginBottom: 4,
  },
  tokenText: {
    color: "#603B4E",
    fontSize: 12,
    lineHeight: 18,
  },
  copyButton: {
    backgroundColor: "#F9DFEA",
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: "center",
    marginTop: 10,
  },
  copyButtonText: {
    color: "#914769",
    fontWeight: "bold",
    fontSize: 13,
  },
  tipBox: {
    backgroundColor: "#FFF9FC",
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#F3E2EA",
  },
  tipTitle: {
    color: "#87435F",
    fontWeight: "bold",
    fontSize: 13,
    marginBottom: 4,
  },
  tipText: {
    color: "#806879",
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 8,
  },
  codeText: {
    backgroundColor: "#F5E7EE",
    color: "#603B4E",
    fontSize: 12,
    padding: 10,
    borderRadius: 8,
    fontFamily: "monospace",
  },
  inputLabel: {
    color: "#82415E",
    fontWeight: "bold",
    fontSize: 13,
    marginTop: 16,
    marginBottom: 8,
  },
  timeRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  timeInput: {
    flex: 1,
    backgroundColor: "#FFF9FC",
    borderWidth: 1,
    borderColor: "#F0D5E1",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: "#633D50",
  },
  scheduleTimeButton: {
    backgroundColor: "#8D4968",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  presetLink: {
    marginTop: 8,
    paddingVertical: 4,
  },
  presetLinkText: {
    color: "#984B6E",
    fontSize: 12,
    fontWeight: "600",
  },
  noticeBox: {
    backgroundColor: "#F4F9F4",
    borderColor: "#C5DFC6",
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
  },
  noticeText: {
    color: "#49734C",
    fontSize: 12,
    lineHeight: 18,
  },
  scheduledHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 18,
    marginBottom: 8,
  },
  scheduledTitle: {
    color: "#82415E",
    fontWeight: "bold",
    fontSize: 14,
  },
  refreshText: {
    color: "#984B6E",
    fontSize: 12,
    fontWeight: "600",
  },
  emptyText: {
    color: "#927583",
    fontSize: 13,
    paddingVertical: 8,
  },
  scheduledItem: {
    backgroundColor: "#FFF9FC",
    borderWidth: 1,
    borderColor: "#F3E2EA",
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  scheduledInfo: {
    flex: 1,
  },
  scheduledItemTitle: {
    color: "#603B4E",
    fontWeight: "bold",
    fontSize: 13,
  },
  scheduledItemBody: {
    color: "#806879",
    fontSize: 12,
    marginTop: 2,
  },
  scheduledItemMeta: {
    color: "#A17F90",
    fontSize: 11,
    marginTop: 4,
  },
  cancelOneButton: {
    backgroundColor: "#FCE8EE",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
  },
  cancelOneText: {
    color: "#A52D4E",
    fontSize: 12,
    fontWeight: "bold",
  },
  cancelAllButton: {
    backgroundColor: "#FCE8EE",
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: "center",
    marginTop: 12,
  },
  cancelAllText: {
    color: "#A52D4E",
    fontWeight: "bold",
    fontSize: 13,
  },
  monitorBox: {
    backgroundColor: "#FFF9FC",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#F3E2EA",
    marginBottom: 10,
  },
  monitorTitle: {
    color: "#82415E",
    fontWeight: "bold",
    fontSize: 13,
    marginBottom: 4,
  },
  monitorBody: {
    color: "#603B4E",
    fontSize: 12,
    lineHeight: 18,
  },
  monitorMeta: {
    color: "#A17F90",
    fontSize: 11,
    marginTop: 4,
  },
  monitorEmpty: {
    color: "#927583",
    fontSize: 12,
  },
  routeTestRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  routeTestButton: {
    flex: 1,
    backgroundColor: "#F5E7EE",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  routeTestText: {
    color: "#8C4765",
    fontWeight: "bold",
    fontSize: 12,
  },
  routeFallbackButton: {
    backgroundColor: "#F9DFEA",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
    marginTop: 10,
  },
  routeFallbackText: {
    color: "#914769",
    fontWeight: "bold",
    fontSize: 12,
  },
  footer: {
    textAlign: "center",
    color: "#A17F90",
    paddingVertical: 24,
  },
});
