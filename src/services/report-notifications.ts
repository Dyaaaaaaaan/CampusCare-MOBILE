import {
  AndroidImportance,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from "expo-notifications";
import { Platform } from "react-native";

export interface ReportNotificationPayload {
  reportId: string;
  title: string;
  body: string;
}

if (Platform.OS !== "web") {
  setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

async function hasNotificationPermission(requestIfNeeded: boolean) {
  if (Platform.OS === "web") return false;

  try {
    if (Platform.OS === "android") {
      await setNotificationChannelAsync("default", {
        name: "Pembaruan laporan",
        importance: AndroidImportance.DEFAULT,
      });
    }

    const current = await getPermissionsAsync();
    if (current.granted) return true;
    if (!requestIfNeeded || !current.canAskAgain) return false;

    const requested = await requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

async function showReportNotification(payload: ReportNotificationPayload) {
  try {
    await scheduleNotificationAsync({
      content: {
        title: payload.title,
        body: payload.body,
        data: { reportId: payload.reportId },
      },
      trigger: null,
    });
  } catch {
    // A notification failure must not undo a report saved in Supabase.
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

export async function notifyReportStatusChanged(
  reportId: string,
  title: string,
  status: string,
) {
  if (!(await hasNotificationPermission(false))) return;

  const bodyByStatus: Record<string, string> = {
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
