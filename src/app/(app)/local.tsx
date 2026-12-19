import * as Notifications from "expo-notifications";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export default function LocalNotificationsScreen() {
  const [lastNotificationId, setLastNotificationId] = useState<string | null>(
    null,
  );
  const [statusMessage, setStatusMessage] = useState<string>(
    "Belum ada notifikasi dijadwalkan.",
  );

  async function ensurePermission(): Promise<boolean> {
    if (Platform.OS === "web") {
      Alert.alert(
        "Tidak Didukung",
        "Notifikasi lokal hanya tersedia di perangkat Android/iOS.",
      );
      return false;
    }

    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      Alert.alert("Izin Ditolak", "Aktifkan izin notifikasi di pengaturan.");
      return false;
    }

    return true;
  }

  async function triggerInstantNotification() {
    if (!(await ensurePermission())) return;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "CampusCare: Notifikasi Instan",
        body: "Ini adalah notifikasi lokal yang langsung muncul.",
        sound: "default",
        data: { screen: "/local", source: "instant" },
      },
      trigger: null,
    });

    setLastNotificationId(id);
    setStatusMessage(`Notifikasi instan dikirim (ID: ${id})`);
  }

  async function scheduleFiveSecondNotification() {
    if (!(await ensurePermission())) return;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "CampusCare: Pengingat 5 Detik",
        body: "Pengingat terjadwal berhasil muncul setelah 5 detik.",
        sound: "default",
        data: { screen: "/local", source: "delayed-5s" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
      },
    });

    setLastNotificationId(id);
    setStatusMessage(`Dijadwalkan dalam 5 detik (ID: ${id})`);
  }

  async function scheduleDailyReminder() {
    if (!(await ensurePermission())) return;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "CampusCare: Pengingat Harian",
        body: "Jangan lupa cek pembaruan laporan kampus hari ini!",
        sound: "default",
        data: { screen: "/explore", source: "daily-reminder" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 8,
        minute: 0,
      },
    });

    setLastNotificationId(id);
    setStatusMessage(`Pengingat harian pukul 08:00 dijadwalkan (ID: ${id})`);
  }

  async function cancelSpecificReminder() {
    if (!lastNotificationId) {
      Alert.alert(
        "Tidak Ada ID",
        "Jadwalkan notifikasi terlebih dahulu sebelum membatalkan.",
      );
      return;
    }

    await Notifications.cancelScheduledNotificationAsync(lastNotificationId);
    setStatusMessage(`Notifikasi dibatalkan (ID: ${lastNotificationId})`);
    setLastNotificationId(null);
    Alert.alert("Dibatalkan", "Notifikasi terjadwal terakhir telah dibatalkan.");
  }

  async function clearAllReminders() {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.dismissAllNotificationsAsync();
    setLastNotificationId(null);
    setStatusMessage("Semua notifikasi terjadwal dan tray telah dibersihkan.");
    Alert.alert("Bersih", "Semua pengingat dan notifikasi telah dihapus.");
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Local & Scheduled Notifications</Text>
      <Text style={styles.subtitle}>
        Uji notifikasi lokal instan, terjadwal, pengingat harian, dan
        pembatalan notifikasi.
      </Text>

      <View style={styles.statusCard}>
        <Text style={styles.statusLabel}>Status Terakhir</Text>
        <Text style={styles.statusText}>{statusMessage}</Text>
        {lastNotificationId ? (
          <Text style={styles.idText}>ID: {lastNotificationId}</Text>
        ) : null}
      </View>

      <TouchableOpacity
        style={[styles.button, styles.primaryButton]}
        onPress={triggerInstantNotification}
      >
        <Text style={styles.buttonText}>Kirim Notifikasi Instan</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.secondaryButton]}
        onPress={scheduleFiveSecondNotification}
      >
        <Text style={styles.buttonText}>Jadwalkan 5 Detik</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.secondaryButton]}
        onPress={scheduleDailyReminder}
      >
        <Text style={styles.buttonText}>Jadwalkan Pengingat Harian (08:00)</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.warningButton]}
        onPress={cancelSpecificReminder}
      >
        <Text style={styles.buttonText}>Batalkan Notifikasi Terakhir</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.dangerButton]}
        onPress={clearAllReminders}
      >
        <Text style={styles.buttonText}>Hapus Semua Notifikasi</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    backgroundColor: "#f8fafc",
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0f172a",
  },
  subtitle: {
    fontSize: 14,
    color: "#475569",
    marginBottom: 4,
  },
  statusCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 8,
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748b",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  statusText: {
    fontSize: 14,
    color: "#0f172a",
  },
  idText: {
    fontSize: 12,
    color: "#2563eb",
    marginTop: 4,
  },
  button: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: "center",
  },
  primaryButton: {
    backgroundColor: "#2563eb",
  },
  secondaryButton: {
    backgroundColor: "#0f766e",
  },
  warningButton: {
    backgroundColor: "#d97706",
  },
  dangerButton: {
    backgroundColor: "#dc2626",
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "600",
  },
});
