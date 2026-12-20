import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const PUSH_TOKEN_KEY = "campuscare_expo_push_token";
const isWeb = Platform.OS === "web";
const hasLocalStorage = () =>
  typeof window !== "undefined" && !!window.localStorage;

export async function savePushToken(token: string): Promise<void> {
  if (isWeb) {
    if (hasLocalStorage()) window.localStorage.setItem(PUSH_TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(PUSH_TOKEN_KEY, token);
}

export async function loadSavedPushToken(): Promise<string | null> {
  if (isWeb) {
    return hasLocalStorage()
      ? window.localStorage.getItem(PUSH_TOKEN_KEY)
      : null;
  }
  return SecureStore.getItemAsync(PUSH_TOKEN_KEY);
}

export async function deleteSavedPushToken(): Promise<void> {
  if (isWeb) {
    if (hasLocalStorage()) window.localStorage.removeItem(PUSH_TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
}

export interface PushRegistrationResult {
  token: string | null;
  status: string;
}

export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  if (Platform.OS === "web") {
    return {
      token: null,
      status: "Push notification tidak didukung di Web.",
    };
  }

  if (!Device.isDevice) {
    return {
      token: null,
      status: "Harus menggunakan perangkat fisik untuk mendapatkan Push Token.",
    };
  }

  if (
    Platform.OS === "android" &&
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient
  ) {
    return {
      token: null,
      status:
        "Remote Push Token tidak didukung di Expo Go Android (mulai SDK 53+). Gunakan Development Build untuk Remote Push; Notifikasi Lokal & Pengingat Harian tetap bisa digunakan di Expo Go.",
    };
  }

  if (Platform.OS === "android") {
    try {
      await Notifications.setNotificationChannelAsync("default", {
        name: "CampusCare Notifications",
        importance: AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#2563eb",
        sound: "default",
      });
    } catch {
      // Abaikan jika pembuatan channel ditolak oleh runtime Android tertentu.
    }
  }

  let finalStatus: Notifications.PermissionStatus;
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memeriksa izin notifikasi.";
    return {
      token: null,
      status: `Gagal memeriksa izin notifikasi: ${message}`,
    };
  }

  if (finalStatus !== "granted") {
    return {
      token: null,
      status: "Izin notifikasi ditolak oleh pengguna.",
    };
  }

  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    const pushTokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    await savePushToken(pushTokenData.data);

    return {
      token: pushTokenData.data,
      status:
        "Perangkat berhasil terdaftar dan token disimpan di SecureStore.",
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mengambil push token.";
    return {
      token: null,
      status: `Gagal mendapatkan token: ${message}`,
    };
  }
}

export async function sendTestRemotePush(token: string): Promise<void> {
  const response = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Accept-encoding": "gzip, deflate",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      to: token,
      sound: "default",
      title: "CampusCare Remote Push",
      body: "Notifikasi remote berhasil dikirim melalui Expo Push Service!",
      data: { screen: "/notification-settings", source: "expo-push-api" },
    }),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
}
