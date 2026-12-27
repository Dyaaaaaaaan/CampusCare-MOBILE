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

export async function ensureNotificationPermission() {
  return false;
}

export async function notifyReportCreated(_reportId: string, _title: string) {}

export async function notifyAdminNewReport(
  _reportId: string,
  _title: string,
  _location: string,
) {}

export async function notifyReportStatusChanged(
  _reportId: string,
  _title: string,
  _status: string,
) {}

export async function notifyReportDeadlineUpdated(
  _reportId: string,
  _title: string,
  _formattedDeadline: string | null,
  _deadlineNote?: string | null,
) {}

export async function scheduleReportFollowUpReminder(
  _reportId: string,
  _title: string,
  _seconds = 10,
  _durationLabel?: string,
): Promise<string | null> {
  return null;
}

export async function getScheduledFollowUpReminder(
  _reportId: string,
): Promise<ActiveFollowUpReminder | null> {
  return null;
}

export async function cancelReportReminder(_notificationId: string) {}

export async function scheduleDailyCampusReminder(): Promise<string | null> {
  return null;
}

export async function getScheduledDailyReminder(): Promise<string | null> {
  return null;
}

export async function triggerInstantTestNotification(): Promise<string | null> {
  return null;
}

export async function scheduleDelayedTestNotification(
  _seconds = 5,
): Promise<string | null> {
  return null;
}

export async function clearAllCampusNotifications(): Promise<void> {}
