import {
  AndroidImportance,
  AndroidNotificationPriority,
  SchedulableTriggerInputTypes,
  cancelAllScheduledNotificationsAsync,
  cancelScheduledNotificationAsync,
  dismissAllNotificationsAsync,
  getAllScheduledNotificationsAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from "expo-notifications";
import { Platform } from "react-native";

export const FOLLOW_UP_PRESETS = [
  { label: "10 Detik (Demo)", seconds: 10 },
  { label: "1 Jam", seconds: 3600 },
  { label: "1 Hari", seconds: 86400 },
  { label: "3 Hari", seconds: 259200 },
] as const;

export type ActiveFollowUpReminder = {
  id: string;
  durationLabel: string;
};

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

export async function notifyReportDeadlineUpdated(
  reportId: string,
  title: string,
  formattedDeadline: string | null,
  deadlineNote?: string | null,
) {
  if (!(await hasNotificationPermission(false))) return;

  if (!formattedDeadline) {
    await showReportNotification({
      reportId,
      title: "Deadline laporan dihapus",
      body: `Admin menghapus tenggat waktu pada laporan “${title}”.`,
    });
    return;
  }

  const noteSuffix = deadlineNote?.trim() ? ` (${deadlineNote.trim()})` : "";
  await showReportNotification({
    reportId,
    title: "Deadline baru dari admin",
    body: `Laporan “${title}” ditargetkan selesai pada ${formattedDeadline}${noteSuffix}.`,
  });
}

export async function scheduleReportFollowUpReminder(
  reportId: string,
  title: string,
  seconds = 10,
  durationLabel?: string,
): Promise<string | null> {
  if (!(await hasNotificationPermission(true))) return null;

  try {
    return await scheduleNotificationAsync({
      content: {
        title: "Pengingat Tindak Lanjut CampusCare",
        body: `Cek kembali perkembangan laporan “${title}”.`,
        data: {
          reportId,
          screen: "/detail",
          reminderType: "follow-up",
          durationLabel: durationLabel ?? `${seconds} detik`,
        },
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

export async function getScheduledFollowUpReminder(
  reportId: string,
): Promise<ActiveFollowUpReminder | null> {
  if (Platform.OS === "web") return null;

  try {
    const scheduled = await getAllScheduledNotificationsAsync();
    const match = scheduled.find(
      (item) =>
        item.content.data?.reminderType === "follow-up" &&
        item.content.data?.reportId === reportId,
    );
    if (!match) return null;

    return {
      id: match.identifier,
      durationLabel: String(match.content.data?.durationLabel ?? "Aktif"),
    };
  } catch (error) {
    console.warn("Failed to load scheduled follow-up reminder:", error);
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
        data: {
          screen: "/notification-settings",
          reminderType: "daily-campus",
        },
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

export async function getScheduledDailyReminder(): Promise<string | null> {
  if (Platform.OS === "web") return null;

  try {
    const scheduled = await getAllScheduledNotificationsAsync();
    const match = scheduled.find(
      (item) => item.content.data?.reminderType === "daily-campus",
    );
    return match?.identifier ?? null;
  } catch (error) {
    console.warn("Failed to load daily campus reminder:", error);
    return null;
  }
}

export async function triggerInstantTestNotification(): Promise<string | null> {
  if (!(await hasNotificationPermission(true))) return null;

  try {
    return await scheduleNotificationAsync({
      content: {
        title: "CampusCare: Notifikasi Instan",
        body: "Notifikasi lokal berhasil ditampilkan pada perangkat ini.",
        data: { screen: "/notification-settings", source: "instant" },
        sound: "default",
        priority: AndroidNotificationPriority.HIGH,
      },
      trigger: null,
    });
  } catch (error) {
    console.warn("Failed to trigger instant notification:", error);
    return null;
  }
}

export async function scheduleDelayedTestNotification(
  seconds = 5,
): Promise<string | null> {
  if (!(await hasNotificationPermission(true))) return null;

  try {
    return await scheduleNotificationAsync({
      content: {
        title: `CampusCare: Pengingat ${seconds} Detik`,
        body: `Pengingat uji coba berhasil muncul setelah ${seconds} detik.`,
        data: { screen: "/notification-settings", source: "delayed-test" },
        sound: "default",
        priority: AndroidNotificationPriority.HIGH,
      },
      trigger: {
        type: SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
      },
    });
  } catch (error) {
    console.warn("Failed to schedule delayed test notification:", error);
    return null;
  }
}

export async function clearAllCampusNotifications(): Promise<void> {
  if (Platform.OS === "web") return;

  try {
    await cancelAllScheduledNotificationsAsync();
    await dismissAllNotificationsAsync();
  } catch (error) {
    console.warn("Failed to clear notifications:", error);
  }
}
