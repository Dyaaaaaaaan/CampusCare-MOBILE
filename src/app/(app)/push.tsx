import * as Clipboard from "expo-clipboard";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import {
  registerForPushNotificationsAsync,
  sendTestRemotePush,
} from "@/services/notificationService";

export default function PushTokenScreen() {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [status, setStatus] = useState<string>(
    "Tekan tombol di bawah untuk mendaftarkan perangkat.",
  );
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  async function handleRegister() {
    setLoading(true);
    try {
      const result = await registerForPushNotificationsAsync();
      setExpoPushToken(result.token);
      setStatus(result.status);
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyToken() {
    if (!expoPushToken) return;
    await Clipboard.setStringAsync(expoPushToken);
    Alert.alert("Tersalin", "ExponentPushToken berhasil disalin ke clipboard.");
  }

  async function handleSendTestPush() {
    if (!expoPushToken) return;
    setSending(true);
    try {
      await sendTestRemotePush(expoPushToken);
      Alert.alert(
        "Terkirim",
        "Permintaan remote push telah dikirim ke Expo Push Service.",
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Gagal mengirim push.";
      Alert.alert("Gagal", message);
    } finally {
      setSending(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Remote Push & Token</Text>
      <Text style={styles.subtitle}>
        Daftarkan perangkat fisik untuk mendapatkan ExponentPushToken dan uji
        pengiriman remote push notification.
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>Status Registrasi</Text>
        <Text style={styles.statusText}>{status}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>ExponentPushToken</Text>
        <Text style={styles.tokenText} selectable>
          {expoPushToken ?? "Belum ada token"}
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.button, styles.primaryButton]}
        onPress={handleRegister}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.buttonText}>Daftarkan Push Token</Text>
        )}
      </TouchableOpacity>

      {expoPushToken ? (
        <>
          <TouchableOpacity
            style={[styles.button, styles.secondaryButton]}
            onPress={handleCopyToken}
          >
            <Text style={styles.buttonText}>Salin Token</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.accentButton]}
            onPress={handleSendTestPush}
            disabled={sending}
          >
            {sending ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.buttonText}>Kirim Test Remote Push</Text>
            )}
          </TouchableOpacity>
        </>
      ) : null}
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
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748b",
    textTransform: "uppercase",
    marginBottom: 6,
  },
  statusText: {
    fontSize: 14,
    color: "#0f172a",
  },
  tokenText: {
    fontSize: 13,
    color: "#2563eb",
    fontFamily: "monospace",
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
  accentButton: {
    backgroundColor: "#7c3aed",
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "600",
  },
});
