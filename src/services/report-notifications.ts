import {
  AndroidImportance,
  AndroidNotificationPriority,
  SchedulableTriggerInputTypes,
  cancelScheduledNotificationAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from "expo-notifications";
import { Platform } from "react-native";

const REPORT_CHANNEL_ID = "report-updates-v2";
let channelReady = false;

export interface ReportNotificationPayload {
  reportId: string;
  title: string;
  body: string;
}

if (Platform.OS !== "web") {
  setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

async function ensureAndroidChannel() {
  if (Platform.OS !== "android" || channelReady) return;

  try {
    await setNotificationChannelAsync(REPORT_CHANNEL_ID, {
      name: "Pembaruan laporan",
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
    channelReady = true;
  } catch {
    // Expo Go on Android may reject setNotificationChannelAsync; fall back to trigger: null.
    channelReady = false;
  }
}

async function hasNotificationPermission(requestIfNeeded: boolean) {
  if (Platform.OS === "web") return false;

  await ensureAndroidChannel();

  try {
    const current = await getPermissionsAsync();
    if (current.granted) return true;
    if (!requestIfNeeded || !current.canAskAgain) return false;

    const requested = await requestPermissionsAsync();
    return requested.granted;
  } catch (error) {
    console.warn("Notification permission check failed:", error);
    return false;
  }
}

export async function ensureNotificationPermission() {
  return hasNotificationPermission(true);
}

async function showReportNotification(payload: ReportNotificationPayload) {
  try {
    await scheduleNotificationAsync({
      content: {
        title: payload.title,
        body: payload.body,
        data: { reportId: payload.reportId },
        sound: "default",
        priority: AndroidNotificationPriority.HIGH,
      },
      trigger:
        Platform.OS === "android" && channelReady
          ? { channelId: REPORT_CHANNEL_ID }
          : null,
    });
  } catch (error) {
    // A notification failure must not undo a report saved in Supabase.
    console.warn("Failed to schedule local notification:", error);
  }
}

export async function notifyReportCreated(reportId: string, title: string) {
  if (await hasNotificationPermission(true)) {
    await showReportNotification({
      reportId,
      title: "Laporan berhasil dikirim",
      body: `Laporan “${title}” sudah tercatat dan menunggu tindak lanjut.`,
    });
  }
}

export async function notifyAdminNewReport(
  reportId: string,
  title: string,
  location: string,
) {
  if (!(await hasNotificationPermission(false))) return;

  await showReportNotification({
    reportId,
    title: "Laporan baru masuk",
    body: `“${title}” di ${location} menunggu tindak lanjut.`,
  });
}

export async function notifyReportStatusChanged(
  reportId: string,
  title: string,
  status: string,
) {
  if (!(await hasNotificationPermission(false))) return;

  const bodyByStatus: Record<string, string> = {
    Menunggu: `Laporan “${title}” dikembalikan ke status Menunggu.`,
    Diproses: `Laporan “${title}” sedang diproses.`,
    Selesai: `Laporan “${title}” telah selesai ditangani.`,
  };
  const body = bodyByStatus[status];
  if (!body) return;

  await showReportNotification({
    reportId,
    title: `Status laporan: ${status}`,
    body,
  });
}

export async function scheduleReportFollowUpReminder(
  reportId: string,
  title: string,
  seconds = 10,
): Promise<string | null> {
  if (!(await hasNotificationPermission(true))) return null;

  try {
    return await scheduleNotificationAsync({
      content: {
        title: "Pengingat Tindak Lanjut CampusCare",
        body: `Cek kembali perkembangan laporan “${title}”.`,
        data: { reportId, screen: "/detail" },
        sound: "default",
        priority: AndroidNotificationPriority.HIGH,
      },
      trigger: {
        type: SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
      },
    });
  } catch (error) {
    console.warn("Failed to schedule report follow-up reminder:", error);
    return null;
  }
}

export async function cancelReportReminder(notificationId: string) {
  try {
    await cancelScheduledNotificationAsync(notificationId);
  } catch (error) {
    console.warn("Failed to cancel report reminder:", error);
  }
}

export async function scheduleDailyCampusReminder(): Promise<string | null> {
  if (!(await hasNotificationPermission(true))) return null;

  try {
    return await scheduleNotificationAsync({
      content: {
        title: "CampusCare: Pengingat Harian",
        body: "Cek pembaruan laporan fasilitas kampus hari ini.",
        data: { screen: "/explore" },
        sound: "default",
        priority: AndroidNotificationPriority.HIGH,
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DAILY,
        hour: 8,
        minute: 0,
      },
    });
  } catch (error) {
    console.warn("Failed to schedule daily campus reminder:", error);
    return null;
  }
}
