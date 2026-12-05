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
