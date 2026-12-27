import * as FileSystem from "expo-file-system/legacy";
import { supabase } from "@/lib/supabase";
import {
  ensureNotificationPermission,
  notifyAdminNewReport,
  notifyReportCreated,
  notifyReportDeadlineUpdated,
  notifyReportStatusChanged,
} from "@/services/report-notifications";
import { formatDeadlineDate } from "@/utils/deadline";
import { useAuth } from "@/store/auth-context";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export const REPORT_STATUSES = ["Menunggu", "Diproses", "Selesai"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

// Bentuk satu baris tabel `reports` di Supabase.
export interface Report {
  id: string;
  user_id: string;
  title: string;
  location: string;
  description: string;
  status: ReportStatus;
  created_at: string;
  latitude: number | null;
  longitude: number | null;
  deadline_at?: string | null;
  deadline_note?: string | null;
  photoUri?: string | null;
  photo_uri?: string | null;
}

export type NewReport = Pick<Report, "title" | "location" | "description"> &
  Partial<
    Pick<
      Report,
      "latitude" | "longitude" | "photoUri" | "deadline_at" | "deadline_note"
    >
  >;

// Semua aksi tulis mengembalikan pesan error (string) atau null jika sukses.
interface ReportsContextType {
  reports: Report[];
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addReport: (report: NewReport) => Promise<string | null>;
  updateStatus: (report: Report, status: ReportStatus) => Promise<string | null>;
  updateDeadline: (
    report: Report,
    deadlineAt: string | null,
    deadlineNote?: string | null,
  ) => Promise<string | null>;
  deleteReport: (report: Report) => Promise<string | null>;
}

const ReportsContext = createContext<ReportsContextType | undefined>(undefined);

const byNewest = (a: Report, b: Report) =>
  b.created_at.localeCompare(a.created_at);

export function ReportProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const isAdmin = user?.app_metadata?.role === "admin";

  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Mencegah respons lama menimpa data setelah user berganti / logout.
  const requestId = useRef(0);
  const reportsRef = useRef<Report[]>([]);
  const knownStatuses = useRef(new Map<string, ReportStatus>());
  const knownDeadlines = useRef(new Map<string, string | null>());
  const pendingMobileStatusChanges = useRef(new Set<string>());
  const pendingMobileDeadlineChanges = useRef(new Set<string>());

  useEffect(() => {
    reportsRef.current = reports;
    knownStatuses.current = new Map(reports.map((report) => [report.id, report.status]));
    knownDeadlines.current = new Map(
      reports.map((report) => [report.id, report.deadline_at ?? null]),
    );
  }, [reports]);

  // READ (SELECT): urut dari terbaru. Isolasi data dijaga oleh RLS di database,
  // sehingga tidak ada filter user_id di sisi client.
  const load = useCallback(async (mode: "initial" | "refresh") => {
    const current = ++requestId.current;
    if (mode === "initial") setIsLoading(true);
    else setIsRefreshing(true);
    setError(null);

    try {
      const { data, error: queryError } = await supabase
        .from("reports")
        .select("*")
        .order("created_at", { ascending: false });

      if (current !== requestId.current) return;

      if (queryError) {
        setError(queryError.message);
      } else {
        const nextReports = (data ?? []) as Report[];
        reportsRef.current = nextReports;
        knownStatuses.current = new Map(
          nextReports.map((report) => [report.id, report.status]),
        );
        knownDeadlines.current = new Map(
          nextReports.map((report) => [report.id, report.deadline_at ?? null]),
        );
        setReports(nextReports);
      }
    } catch (caught) {
      if (current !== requestId.current) return;
      setError(caught instanceof Error ? caught.message : "Gagal memuat laporan.");
    } finally {
      if (current === requestId.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!userId) {
      // Logout: kosongkan data agar tidak bocor ke akun berikutnya.
      requestId.current++;
      reportsRef.current = [];
      knownStatuses.current.clear();
      knownDeadlines.current.clear();
      pendingMobileStatusChanges.current.clear();
      pendingMobileDeadlineChanges.current.clear();
      // Prevent a previous account's reports from rendering after sign-out.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setReports([]);
      setError(null);
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    load("initial");
    void ensureNotificationPermission();
  }, [userId, load]);

  useEffect(() => {
    if (!userId) return;

    let channel = supabase.channel(`reports-status:${userId}`);
    const changes = {
      event: "UPDATE" as const,
      schema: "public",
      table: "reports",
    };

    channel = isAdmin
      ? channel
          .on("postgres_changes", changes, handleReportUpdate)
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "reports" },
            handleReportInsert,
          )
      : channel.on(
          "postgres_changes",
          { ...changes, filter: `user_id=eq.${userId}` },
          handleReportUpdate,
        );

    function handleReportInsert(payload: { new: Record<string, unknown> }) {
      const inserted = payload.new as unknown as Report;
      if (!inserted.id || !inserted.title) return;
      if (reportsRef.current.some((report) => report.id === inserted.id)) return;

      const nextReports = [inserted, ...reportsRef.current].sort(byNewest);
      reportsRef.current = nextReports;
      knownStatuses.current.set(inserted.id, inserted.status);
      setReports(nextReports);

      if (inserted.user_id !== userId) {
        void notifyAdminNewReport(inserted.id, inserted.title, inserted.location);
      }
    }

    function handleReportUpdate(payload: { new: Record<string, unknown> }) {
      const updated = payload.new as unknown as Report;
      if (!updated.id || !updated.status) return;

      const previousStatus = knownStatuses.current.get(updated.id);
      const previousDeadline = knownDeadlines.current.get(updated.id) ?? null;
      const hasDeadlineField = Object.prototype.hasOwnProperty.call(
        payload.new,
        "deadline_at",
      );
      const nextDeadline = hasDeadlineField
        ? (updated.deadline_at ?? null)
        : previousDeadline;
      const isOwnMobileChange = pendingMobileStatusChanges.current.has(updated.id);
      const isOwnDeadlineChange = pendingMobileDeadlineChanges.current.has(
        updated.id,
      );
      const previousReport = reportsRef.current.find(
        (report) => report.id === updated.id,
      );

      knownStatuses.current.set(updated.id, updated.status);
      if (hasDeadlineField) {
        knownDeadlines.current.set(updated.id, nextDeadline);
      }
      if (previousReport) {
        const nextReports = reportsRef.current.map((report) =>
          report.id === updated.id ? { ...report, ...updated } : report,
        );
        reportsRef.current = nextReports;
        setReports(nextReports);
      }

      if (
        previousReport &&
        previousStatus &&
        previousStatus !== updated.status &&
        !isOwnMobileChange
      ) {
        void notifyReportStatusChanged(
          updated.id,
          previousReport.title,
          updated.status,
        );
      }

      if (
        previousReport &&
        hasDeadlineField &&
        previousDeadline !== nextDeadline &&
        !isOwnDeadlineChange
      ) {
        void notifyReportDeadlineUpdated(
          updated.id,
          previousReport.title,
          nextDeadline ? formatDeadlineDate(nextDeadline) : null,
          updated.deadline_note ?? null,
        );
      }
    }

    void channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [isAdmin, userId]);

  const refresh = useCallback(() => load("refresh"), [load]);

  // CREATE (INSERT) + Optimistic UI.
  const addReport = useCallback(
    async (input: NewReport): Promise<string | null> => {
      if (!userId) return "Anda belum masuk.";

      const { photoUri, ...dbInput } = input;
      const normalizedDeadlineAt = dbInput.deadline_at ?? null;
      const normalizedDeadlineNote = normalizedDeadlineAt
        ? dbInput.deadline_note?.trim() || null
        : null;
      const tempId = `temp-${Date.now()}`;
      const optimistic: Report = {
        id: tempId,
        user_id: userId,
        ...dbInput,
        deadline_at: normalizedDeadlineAt,
        deadline_note: normalizedDeadlineNote,
        status: "Menunggu",
        created_at: new Date().toISOString(),
        latitude: dbInput.latitude ?? null,
        longitude: dbInput.longitude ?? null,
        photoUri: photoUri ?? null,
      };

      const optimisticReports = [optimistic, ...reportsRef.current];
      reportsRef.current = optimisticReports;
      knownStatuses.current.set(optimistic.id, optimistic.status);
      setReports(optimisticReports);

      try {
        let finalPhotoUrl = photoUri ?? null;
        if (
          finalPhotoUrl &&
          (finalPhotoUrl.startsWith("file://") ||
            finalPhotoUrl.startsWith("content://"))
        ) {
          const fileExt =
            finalPhotoUrl.split(".").pop()?.split("?")[0] || "jpg";
          const filePath = `${userId}/${Date.now()}.${fileExt}`;
          const mimeType = `image/${fileExt === "png" ? "png" : "jpeg"}`;

          const base64 = await FileSystem.readAsStringAsync(finalPhotoUrl, {
            encoding: "base64",
          });
          const binaryString = atob(base64);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }

          const { error: uploadError } = await supabase.storage
            .from("report-photos")
            .upload(filePath, bytes.buffer, {
              contentType: mimeType,
              upsert: false,
            });

          if (uploadError) {
            throw new Error(`Gagal upload foto: ${uploadError.message}`);
          }

          const { data: publicData } = supabase.storage
            .from("report-photos")
            .getPublicUrl(filePath);
          finalPhotoUrl = publicData.publicUrl;
        }

        const { data, error: insertError } = await supabase
          .from("reports")
          .insert({
            ...dbInput,
            deadline_at: normalizedDeadlineAt,
            deadline_note: normalizedDeadlineNote,
            photo_uri: finalPhotoUrl,
            status: "Menunggu",
            user_id: userId,
          })
          .select()
          .single();

        if (insertError || !data) {
          throw new Error(insertError?.message ?? "Gagal menyimpan laporan.");
        }

        // Ganti data sementara dengan baris asli dari server.
        setReports((current) =>
          current.map((item) => (item.id === tempId ? (data as Report) : item)),
        );
        reportsRef.current = reportsRef.current.map((item) =>
          item.id === tempId ? (data as Report) : item,
        );
        knownStatuses.current.delete(tempId);
        knownStatuses.current.set(data.id, data.status as ReportStatus);
        knownDeadlines.current.set(data.id, data.deadline_at ?? null);
        void notifyReportCreated(data.id, data.title);
        return null;
      } catch (caught) {
        // Rollback.
        setReports((current) => current.filter((item) => item.id !== tempId));
        reportsRef.current = reportsRef.current.filter(
          (item) => item.id !== tempId,
        );
        knownStatuses.current.delete(tempId);
        return caught instanceof Error ? caught.message : "Gagal menyimpan laporan.";
      }
    },
    [userId],
  );

  // UPDATE + Optimistic UI.
  const updateStatus = useCallback(
    async (report: Report, status: ReportStatus): Promise<string | null> => {
      if (!isAdmin) return "Hanya admin yang dapat mengubah status laporan.";

      pendingMobileStatusChanges.current.add(report.id);
      const optimisticReports = reportsRef.current.map((item) =>
        item.id === report.id ? { ...item, status } : item,
      );
      reportsRef.current = optimisticReports;
      setReports(optimisticReports);

      try {
        const { error: updateError } = await supabase
          .from("reports")
          .update({ status })
          .eq("id", report.id);

        if (updateError) throw new Error(updateError.message);
        knownStatuses.current.set(report.id, status);
        pendingMobileStatusChanges.current.delete(report.id);
        return null;
      } catch (caught) {
        // Rollback ke status sebelumnya.
        setReports((current) =>
          current.map((item) => (item.id === report.id ? report : item)),
        );
        reportsRef.current = reportsRef.current.map((item) =>
          item.id === report.id ? report : item,
        );
        knownStatuses.current.set(report.id, report.status);
        pendingMobileStatusChanges.current.delete(report.id);
        return caught instanceof Error ? caught.message : "Gagal memperbarui status.";
      }
    },
    [isAdmin],
  );

  // UPDATE DEADLINE + Optimistic UI (admin atau pemilik laporan).
  const updateDeadline = useCallback(
    async (
      report: Report,
      deadlineAt: string | null,
      deadlineNote?: string | null,
    ): Promise<string | null> => {
      const isOwner = Boolean(userId && report.user_id === userId);
      if (!isAdmin && !isOwner) {
        return "Anda hanya dapat mengatur deadline laporan milik sendiri.";
      }

      const normalizedNote = deadlineAt ? deadlineNote?.trim() || null : null;

      pendingMobileDeadlineChanges.current.add(report.id);
      const optimisticReports = reportsRef.current.map((item) =>
        item.id === report.id
          ? {
              ...item,
              deadline_at: deadlineAt,
              deadline_note: normalizedNote,
            }
          : item,
      );
      reportsRef.current = optimisticReports;
      setReports(optimisticReports);

      try {
        const { data: updatedRows, error: updateError } = await supabase
          .from("reports")
          .update({
            deadline_at: deadlineAt,
            deadline_note: normalizedNote,
          })
          .eq("id", report.id)
          .select("id");

        if (updateError) throw new Error(updateError.message);
        if (!updatedRows || updatedRows.length === 0) {
          throw new Error(
            "Deadline tidak tersimpan. Pastikan migration SQL izin deadline pemilik laporan sudah dijalankan di Supabase.",
          );
        }
        knownDeadlines.current.set(report.id, deadlineAt);
        pendingMobileDeadlineChanges.current.delete(report.id);
        return null;
      } catch (caught) {
        // Rollback ke deadline sebelumnya.
        setReports((current) =>
          current.map((item) => (item.id === report.id ? report : item)),
        );
        reportsRef.current = reportsRef.current.map((item) =>
          item.id === report.id ? report : item,
        );
        knownDeadlines.current.set(report.id, report.deadline_at ?? null);
        pendingMobileDeadlineChanges.current.delete(report.id);
        return caught instanceof Error
          ? caught.message
          : "Gagal memperbarui deadline.";
      }
    },
    [isAdmin, userId],
  );

  // DELETE + Optimistic UI (khusus pemilik laporan).
  const deleteReport = useCallback(
    async (report: Report): Promise<string | null> => {
      if (!userId) return "Anda belum masuk.";
      if (report.user_id !== userId) {
        return "Anda hanya dapat menghapus laporan milik sendiri.";
      }

      const remainingReports = reportsRef.current.filter(
        (item) => item.id !== report.id,
      );
      reportsRef.current = remainingReports;
      knownStatuses.current.delete(report.id);
      setReports(remainingReports);

      try {
        const { data: deletedRows, error: deleteError } = await supabase
          .from("reports")
          .delete()
          .eq("id", report.id)
          .eq("user_id", userId)
          .select("id");

        if (deleteError) throw new Error(deleteError.message);
        if (!deletedRows || deletedRows.length === 0) {
          throw new Error("Laporan tidak dapat dihapus (bukan milik akun Anda).");
        }
        return null;
      } catch (caught) {
        // Rollback: kembalikan item lalu urutkan ulang.
        setReports((current) => [...current, report].sort(byNewest));
        reportsRef.current = [...reportsRef.current, report].sort(byNewest);
        knownStatuses.current.set(report.id, report.status);
        return caught instanceof Error ? caught.message : "Gagal menghapus laporan.";
      }
    },
    [userId],
  );

  const value = useMemo<ReportsContextType>(
    () => ({
      reports,
      isLoading,
      isRefreshing,
      error,
      refresh,
      addReport,
      updateStatus,
      updateDeadline,
      deleteReport,
    }),
    [
      reports,
      isLoading,
      isRefreshing,
      error,
      refresh,
      addReport,
      updateStatus,
      updateDeadline,
      deleteReport,
    ],
  );

  return <ReportsContext.Provider value={value}>{children}</ReportsContext.Provider>;
}

export function useReports() {
  const context = useContext(ReportsContext);

  if (!context) {
    throw new Error("useReports harus digunakan di dalam ReportProvider.");
  }

  return context;
}
