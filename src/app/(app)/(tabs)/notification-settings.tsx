import {
  hapticError,
  hapticSelection,
  hapticSuccess,
} from "@/services/haptics";
import {
  deleteSavedPushToken,
  loadSavedPushToken,
  registerForPushNotificationsAsync,
  sendTestRemotePush,
} from "@/services/notificationService";
import {
  cancelReportReminder,
  clearAllCampusNotifications,
  getScheduledDailyReminder,
  scheduleDailyCampusReminder,
  scheduleDelayedTestNotification,
  triggerInstantTestNotification,
} from "@/services/report-notifications";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

const isWeb = Platform.OS === "web";

export default function NotificationSettingsScreen() {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [tokenStatus, setTokenStatus] = useState(
    "Memuat token tersimpan dari brankas...",
  );
  const [registering, setRegistering] = useState(false);
  const [sendingPush, setSendingPush] = useState(false);

  const [dailyReminderId, setDailyReminderId] = useState<string | null>(null);
  const [dailyBusy, setDailyBusy] = useState(false);

  const [localStatus, setLocalStatus] = useState(
    "Belum ada aksi pengujian notifikasi lokal.",
  );
  const [localBusy, setLocalBusy] = useState(false);

  useEffect(() => {
    let active = true;

    void loadSavedPushToken()
      .then((saved) => {
        if (!active) return;
        setExpoPushToken(saved);
        setTokenStatus(
          saved
            ? "Token dimuat dari brankas penyimpanan perangkat."
            : "Belum ada push token tersimpan. Tekan tombol di bawah untuk mendaftarkan perangkat.",
        );
      })
      .catch(() => {
        if (!active) return;
        setTokenStatus("Gagal memuat token tersimpan.");
      });

    void getScheduledDailyReminder().then((id) => {
      if (active) setDailyReminderId(id);
    });

    return () => {
      active = false;
    };
  }, []);

  async function handleRegisterToken() {
    if (registering) return;
    setRegistering(true);
    void hapticSelection();
    try {
      const result = await registerForPushNotificationsAsync();
      if (result.token) {
        setExpoPushToken(result.token);
        void hapticSuccess();
      } else {
        void hapticError();
      }
      setTokenStatus(result.status);
    } catch (error) {
      void hapticError();
      const message =
        error instanceof Error ? error.message : "Gagal mendaftarkan perangkat.";
      setTokenStatus(`Gagal mendaftarkan token: ${message}`);
    } finally {
      setRegistering(false);
    }
  }

  async function handleShareToken() {
    if (!expoPushToken) return;
    try {
      if (isWeb && typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(expoPushToken);
        void hapticSuccess();
        Alert.alert("Tersalin", "ExponentPushToken berhasil disalin ke clipboard.");
        return;
      }
      await Share.share({ message: expoPushToken });
      void hapticSuccess();
    } catch {
      void hapticError();
    }
  }

  async function handleSendTestPush() {
    if (!expoPushToken || sendingPush) return;
    setSendingPush(true);
    void hapticSelection();
    try {
      await sendTestRemotePush(expoPushToken);
      void hapticSuccess();
      Alert.alert(
        "Terkirim",
        "Permintaan remote push telah dikirim ke Expo Push Service.",
      );
    } catch (error) {
      void hapticError();
      const message =
        error instanceof Error ? error.message : "Gagal mengirim push.";
      Alert.alert("Gagal", message);
    } finally {
      setSendingPush(false);
    }
  }

  async function handleDeleteToken() {
    if (!expoPushToken) return;
    void hapticSelection();
    try {
      await deleteSavedPushToken();
      setExpoPushToken(null);
      setTokenStatus("Token berhasil dihapus dari brankas perangkat.");
      void hapticSuccess();
    } catch (error) {
      void hapticError();
      setTokenStatus(`Gagal menghapus token: ${String(error)}`);
    }
  }

  async function handleToggleDailyReminder(enabled: boolean) {
    if (dailyBusy) return;
    setDailyBusy(true);
    void hapticSelection();
    try {
      if (enabled) {
        const id = await scheduleDailyCampusReminder();
        if (id) {
          setDailyReminderId(id);
          void hapticSuccess();
        } else {
          void hapticError();
          setLocalStatus(
            isWeb
              ? "Pengingat harian hanya tersedia di Android/iOS."
              : "Gagal mengaktifkan pengingat harian. Periksa izin notifikasi.",
          );
        }
      } else if (dailyReminderId) {
        await cancelReportReminder(dailyReminderId);
        setDailyReminderId(null);
        void hapticSuccess();
      }
    } finally {
      setDailyBusy(false);
    }
  }

  async function handleInstantTest() {
    if (localBusy) return;
    setLocalBusy(true);
    void hapticSelection();
    try {
      const id = await triggerInstantTestNotification();
      if (id) {
        setLocalStatus(`Notifikasi instan dikirim (ID: ${id}).`);
        void hapticSuccess();
      } else {
        setLocalStatus(
          isWeb
            ? "Notifikasi lokal tidak didukung di Web."
            : "Izin notifikasi diperlukan untuk mengirim uji coba.",
        );
        void hapticError();
      }
    } finally {
      setLocalBusy(false);
    }
  }

  async function handleDelayedTest() {
    if (localBusy) return;
    setLocalBusy(true);
    void hapticSelection();
    try {
      const id = await scheduleDelayedTestNotification(5);
      if (id) {
        setLocalStatus(`Notifikasi dijadwalkan dalam 5 detik (ID: ${id}).`);
        void hapticSuccess();
      } else {
        setLocalStatus(
          isWeb
            ? "Notifikasi terjadwal tidak didukung di Web."
            : "Izin notifikasi diperlukan untuk menjadwalkan uji coba.",
        );
        void hapticError();
      }
    } finally {
      setLocalBusy(false);
    }
  }

  async function handleClearAll() {
    if (localBusy) return;
    setLocalBusy(true);
    void hapticSelection();
    try {
      await clearAllCampusNotifications();
      setDailyReminderId(null);
      setLocalStatus("Semua notifikasi terjadwal dan tray telah dibersihkan.");
      void hapticSuccess();
    } finally {
      setLocalBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>PUSAT NOTIFIKASI & KEAMANAN</Text>
      <Text style={styles.title}>Pengaturan Notifikasi & Perangkat</Text>
      <Text style={styles.subtitle}>
        Kelola brankas push token terenkripsi, pengingat harian, dan pengujian
        notifikasi lokal CampusCare dalam satu halaman.
      </Text>

      {/* KARTU 1: BRANKAS PUSH TOKEN (SECURESTORE) */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Brankas Push Token (SecureStore)</Text>
        <Text style={styles.meta}>
          Penyimpanan:{" "}
          {isWeb
            ? "Web Browser (localStorage)"
            : "SecureStore (Keychain/Keystore)"}
        </Text>

        <View style={styles.infoBox}>
          <Text style={styles.infoLabel}>STATUS</Text>
          <Text style={styles.infoText}>{tokenStatus}</Text>
        </View>

        <View style={styles.tokenBox}>
          <Text style={styles.tokenLabel}>EXPONENT PUSH TOKEN</Text>
          <Text style={styles.tokenValue} selectable>
            {expoPushToken ?? "Belum ada token tersimpan"}
          </Text>
        </View>

        <Pressable
          style={[styles.button, styles.primaryButton, registering && styles.disabled]}
          onPress={handleRegisterToken}
          disabled={registering}
        >
          {registering ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.buttonText}>
              {expoPushToken
                ? "Perbarui Push Token"
                : "Daftarkan / Perbarui Push Token"}
            </Text>
          )}
        </Pressable>

        {expoPushToken ? (
          <>
            <Pressable
              style={[styles.button, styles.tealButton]}
              onPress={handleShareToken}
            >
              <Text style={styles.buttonText}>Bagikan / Salin Token</Text>
            </Pressable>

            <Pressable
              style={[styles.button, styles.purpleButton, sendingPush && styles.disabled]}
              onPress={handleSendTestPush}
              disabled={sendingPush}
            >
              {sendingPush ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.buttonText}>Kirim Test Remote Push</Text>
              )}
            </Pressable>

            <Pressable
              style={[styles.button, styles.outlineDangerButton]}
              onPress={handleDeleteToken}
            >
              <Text style={styles.outlineDangerText}>
                Hapus Token dari Brankas
              </Text>
            </Pressable>
          </>
        ) : null}
      </View>

      {/* KARTU 2: PENGINGAT HARIAN */}
      <View style={styles.card}>
        <View style={styles.switchRow}>
          <View style={styles.switchTextCol}>
            <Text style={styles.cardTitle}>Pengingat Harian (08:00)</Text>
            <Text style={styles.cardDescription}>
              Terima notifikasi rutin setiap pagi pukul 08:00 untuk mengecek
              pembaruan laporan fasilitas kampus.
            </Text>
          </View>
          <Switch
            value={dailyReminderId !== null}
            onValueChange={handleToggleDailyReminder}
            disabled={dailyBusy}
          />
        </View>
      </View>

      {/* KARTU 3: UJI NOTIFIKASI LOKAL */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Uji Notifikasi Lokal</Text>
        <Text style={styles.cardDescription}>
          Pastikan notifikasi instan, terjadwal, dan pembersihan pengingat
          bekerja dengan baik di perangkat ini.
        </Text>

        <View style={styles.infoBox}>
          <Text style={styles.infoLabel}>STATUS TERAKHIR</Text>
          <Text style={styles.infoText}>{localStatus}</Text>
        </View>

        <Pressable
          style={[styles.button, styles.primaryButton, localBusy && styles.disabled]}
          onPress={handleInstantTest}
          disabled={localBusy}
        >
          <Text style={styles.buttonText}>Kirim Notifikasi Instan</Text>
        </Pressable>

        <Pressable
          style={[styles.button, styles.tealButton, localBusy && styles.disabled]}
          onPress={handleDelayedTest}
          disabled={localBusy}
        >
          <Text style={styles.buttonText}>Jadwalkan 5 Detik</Text>
        </Pressable>

        <Pressable
          style={[styles.button, styles.dangerButton, localBusy && styles.disabled]}
          onPress={handleClearAll}
          disabled={localBusy}
        >
          <Text style={styles.buttonText}>
            Hapus Semua Notifikasi Terjadwal
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    backgroundColor: "#f1f5f9",
    padding: 20,
    paddingBottom: 40,
    gap: 14,
  },
  eyebrow: {
    color: "#2563eb",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.1,
  },
  title: {
    color: "#0f172a",
    fontSize: 26,
    fontWeight: "800",
  },
  subtitle: {
    color: "#64748b",
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 4,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 18,
    gap: 10,
  },
  cardTitle: {
    color: "#0f172a",
    fontSize: 17,
    fontWeight: "700",
  },
  cardDescription: {
    color: "#64748b",
    fontSize: 13,
    lineHeight: 20,
  },
  meta: {
    color: "#475569",
    fontSize: 12,
    fontWeight: "600",
  },
  infoBox: {
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 12,
  },
  infoLabel: {
    color: "#64748b",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  infoText: {
    color: "#0f172a",
    fontSize: 13,
    lineHeight: 19,
  },
  tokenBox: {
    backgroundColor: "#eff6ff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#bfdbfe",
    padding: 12,
  },
  tokenLabel: {
    color: "#2563eb",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  tokenValue: {
    color: "#1e3a8a",
    fontSize: 13,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
  button: {
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButton: {
    backgroundColor: "#2563eb",
  },
  tealButton: {
    backgroundColor: "#0f766e",
  },
  purpleButton: {
    backgroundColor: "#7c3aed",
  },
  dangerButton: {
    backgroundColor: "#dc2626",
  },
  outlineDangerButton: {
    borderWidth: 1,
    borderColor: "#fca5a5",
    backgroundColor: "#fef2f2",
  },
  outlineDangerText: {
    color: "#dc2626",
    fontSize: 14,
    fontWeight: "700",
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  disabled: {
    opacity: 0.7,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  switchTextCol: {
    flex: 1,
    gap: 4,
  },
});
