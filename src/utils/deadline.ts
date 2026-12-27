export type DeadlineUrgency = "none" | "done" | "overdue" | "soon" | "normal";

export interface DeadlineInfo {
  urgency: DeadlineUrgency;
  formattedDate: string;
  badgeText: string;
  bgColor: string;
  textColor: string;
  borderColor: string;
}

const MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

export function formatDeadlineDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  const day = date.getDate();
  const month = MONTHS_ID[date.getMonth()];
  const year = date.getFullYear();
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  return `${day} ${month} ${year}, ${hours}:${minutes}`;
}

export function toDateInputValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function toTimeInputValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function addSecondsToNowInputs(seconds: number): {
  dateInput: string;
  timeInput: string;
} {
  const target = new Date(Date.now() + seconds * 1000);
  const iso = target.toISOString();
  return {
    dateInput: toDateInputValue(iso),
    timeInput: toTimeInputValue(iso),
  };
}

export function parseCustomDeadlineInput(
  dateInput: string,
  timeInput: string,
): { iso: string | null; error: string | null } {
  const trimmedDate = dateInput.trim();
  const trimmedTime = timeInput.trim();

  if (!trimmedDate) {
    return { iso: null, error: "Tanggal wajib diisi (format: YYYY-MM-DD)." };
  }

  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmedDate);
  if (!dateMatch) {
    return {
      iso: null,
      error: "Format tanggal harus YYYY-MM-DD (contoh: 2026-12-25).",
    };
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);

  let hours = 23;
  let minutes = 59;

  if (trimmedTime) {
    const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(trimmedTime);
    if (!timeMatch) {
      return {
        iso: null,
        error: "Format jam harus HH:MM (contoh: 17:00).",
      };
    }
    hours = Number(timeMatch[1]);
    minutes = Number(timeMatch[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return {
        iso: null,
        error: "Jam tidak valid (gunakan 00:00 sampai 23:59).",
      };
    }
  }

  const parsed = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return { iso: null, error: "Tanggal tidak valid pada kalender." };
  }

  return { iso: parsed.toISOString(), error: null };
}

function formatRemainingDuration(diffMs: number): string {
  const absMinutes = Math.max(1, Math.round(Math.abs(diffMs) / 60000));
  if (absMinutes < 60) {
    return `${absMinutes} menit`;
  }
  const absHours = Math.round(absMinutes / 60);
  if (absHours < 24) {
    return `${absHours} jam`;
  }
  const absDays = Math.round(absHours / 24);
  return `${absDays} hari`;
}

export function getDeadlineInfo(
  deadlineAt: string | null | undefined,
  reportStatus: string,
  nowMs = Date.now(),
): DeadlineInfo | null {
  if (!deadlineAt) return null;

  const targetMs = new Date(deadlineAt).getTime();
  if (Number.isNaN(targetMs)) return null;

  const formattedDate = formatDeadlineDate(deadlineAt);

  if (reportStatus === "Selesai") {
    return {
      urgency: "done",
      formattedDate,
      badgeText: "Selesai",
      bgColor: "#DCFCE7",
      textColor: "#15803D",
      borderColor: "#86EFAC",
    };
  }

  const diffMs = targetMs - nowMs;
  const durationLabel = formatRemainingDuration(diffMs);

  if (diffMs < 0) {
    return {
      urgency: "overdue",
      formattedDate,
      badgeText: `Terlewat ${durationLabel}`,
      bgColor: "#FEE2E2",
      textColor: "#B91C1C",
      borderColor: "#FCA5A5",
    };
  }

  if (diffMs <= 24 * 60 * 60 * 1000) {
    return {
      urgency: "soon",
      formattedDate,
      badgeText: `Sisa ${durationLabel}`,
      bgColor: "#FEF3C7",
      textColor: "#B45309",
      borderColor: "#FCD34D",
    };
  }

  return {
    urgency: "normal",
    formattedDate,
    badgeText: `Sisa ${durationLabel}`,
    bgColor: "#DBEAFE",
    textColor: "#1D4ED8",
    borderColor: "#93C5FD",
  };
}

export const DEADLINE_PRESETS = [
  { label: "+1 Jam", seconds: 3600 },
  { label: "+1 Hari", seconds: 86400 },
  { label: "+3 Hari", seconds: 259200 },
  { label: "+7 Hari", seconds: 604800 },
] as const;
