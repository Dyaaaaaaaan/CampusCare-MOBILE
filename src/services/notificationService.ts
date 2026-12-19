import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";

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

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "CampusCare Notifications",
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#2563eb",
      sound: "default",
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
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

    return {
      token: pushTokenData.data,
      status: "Perangkat berhasil terdaftar untuk Remote Push Notification.",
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
      data: { screen: "/push", source: "expo-push-api" },
    }),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
}
