import {
  hapticError,
  hapticImpactMedium,
  hapticSelection,
  hapticSuccess,
} from "@/services/haptics";
import {
  ActiveFollowUpReminder,
  FOLLOW_UP_PRESETS,
  cancelReportReminder,
  getScheduledFollowUpReminder,
  scheduleReportFollowUpReminder,
} from "@/services/report-notifications";
import { REPORT_STATUSES, ReportStatus, useReports } from "@/store/reports-store";
import { useAuth } from "@/store/auth-context";
import {
  DEADLINE_PRESETS,
  addSecondsToNowInputs,
  getDeadlineInfo,
  parseCustomDeadlineInput,
  toDateInputValue,
  toTimeInputValue,
} from "@/utils/deadline";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export default function DetailScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { reports, updateStatus, updateDeadline, deleteReport } = useReports();
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [selectedPresetIndex, setSelectedPresetIndex] = useState(0);
  const [activeReminder, setActiveReminder] =
    useState<ActiveFollowUpReminder | null>(null);
  const [reminderBusy, setReminderBusy] = useState(false);
  const [photoModalVisible, setPhotoModalVisible] = useState(false);
  const report = reports.find((item) => item.id === id);
  const reportId = report?.id;
  const canManageStatus = user?.app_metadata?.role === "admin";
  const canDelete = Boolean(user?.id && report && report.user_id === user.id);
  const canManageDeadline = canManageStatus || canDelete;
  const deadlineInfo = report
    ? getDeadlineInfo(report.deadline_at, report.status)
    : null;

  const [deadlineDateInput, setDeadlineDateInput] = useState(() =>
    report?.deadline_at ? toDateInputValue(report.deadline_at) : "",
  );
  const [deadlineTimeInput, setDeadlineTimeInput] = useState(() =>
    report?.deadline_at ? toTimeInputValue(report.deadline_at) : "23:59",
  );
  const [deadlineNoteInput, setDeadlineNoteInput] = useState(
    () => report?.deadline_note ?? "",
  );
  const [deadlineError, setDeadlineError] = useState("");
  const [deadlineSuccess, setDeadlineSuccess] = useState("");
  const [deadlineBusy, setDeadlineBusy] = useState(false);

  const expandAnim = useRef(new Animated.Value(0.88)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (reduceMotion) {
        expandAnim.setValue(1);
        opacityAnim.setValue(1);
        return;
      }
      Animated.parallel([
        Animated.spring(expandAnim, {
          toValue: 1,
          friction: 7,
          tension: 60,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    });
  }, [expandAnim, opacityAnim]);

  useEffect(() => {
    if (!reportId) return;

    let cancelled = false;
    void getScheduledFollowUpReminder(reportId).then((reminder) => {
      if (!cancelled) {
        setActiveReminder(reminder);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [reportId]);

  async function handleStatus(status: ReportStatus) {
    if (!report || report.status === status) return;
    setError("");
    void hapticSelection();
    const failure = await updateStatus(report, status); // UPDATE
    if (failure) {
      setError(failure);
      void hapticError();
      return;
    }
    void hapticSuccess();
  }

  async function handleDelete() {
    if (!report || !canDelete) return;
    setError("");
    const failure = await deleteReport(report); // DELETE
    if (failure) {
      setError(failure);
      setConfirmDelete(false);
      void hapticError();
      return;
    }
    void hapticSuccess();
    router.back();
  }

  function handleApplyDeadlinePreset(seconds: number) {
    const next = addSecondsToNowInputs(seconds);
    setDeadlineDateInput(next.dateInput);
    setDeadlineTimeInput(next.timeInput);
    setDeadlineError("");
    setDeadlineSuccess("");
    void hapticSelection();
  }

  async function handleSaveDeadline() {
    if (!report || deadlineBusy) return;
    setDeadlineError("");
    setDeadlineSuccess("");

    const parsed = parseCustomDeadlineInput(
      deadlineDateInput,
      deadlineTimeInput,
    );
    if (parsed.error || !parsed.iso) {
      setDeadlineError(parsed.error ?? "Format deadline tidak valid.");
      void hapticError();
      return;
    }

    setDeadlineBusy(true);
    try {
      const failure = await updateDeadline(
        report,
        parsed.iso,
        deadlineNoteInput,
      );
      if (failure) {
        setDeadlineError(failure);
        void hapticError();
        return;
      }
      setDeadlineSuccess(
        canManageStatus
          ? "Deadline berhasil disimpan dan dikirim ke user."
          : "Deadline berhasil disimpan.",
      );
      void hapticSuccess();
    } finally {
      setDeadlineBusy(false);
    }
  }

  async function handleClearDeadline() {
    if (!report || deadlineBusy) return;
    setDeadlineError("");
    setDeadlineSuccess("");
    setDeadlineBusy(true);
    try {
      const failure = await updateDeadline(report, null, null);
      if (failure) {
        setDeadlineError(failure);
        void hapticError();
        return;
      }
      setDeadlineDateInput("");
      setDeadlineTimeInput("23:59");
      setDeadlineNoteInput("");
      setDeadlineSuccess("Deadline berhasil dihapus.");
      void hapticSuccess();
    } finally {
      setDeadlineBusy(false);
    }
  }

  async function handleScheduleReminder() {
    if (!report || reminderBusy) return;
    const preset = FOLLOW_UP_PRESETS[selectedPresetIndex];
    setReminderBusy(true);
    void hapticSelection();
    try {
      const scheduledId = await scheduleReportFollowUpReminder(
        report.id,
        report.title,
        preset.seconds,
        preset.label,
      );
      if (scheduledId) {
        setActiveReminder({
          id: scheduledId,
          durationLabel: preset.label,
        });
        void hapticSuccess();
      } else {
        void hapticError();
      }
    } finally {
      setReminderBusy(false);
    }
  }

  async function handleCancelReminder() {
    if (!activeReminder || reminderBusy) return;
    setReminderBusy(true);
    void hapticSelection();
    try {
      await cancelReportReminder(activeReminder.id);
      setActiveReminder(null);
      void hapticSuccess();
    } finally {
      setReminderBusy(false);
    }
  }

  if (!report) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Laporan tidak ditemukan</Text>
        <Pressable style={[styles.button, styles.notFoundButton]} onPress={() => router.back()}>
          <Text style={styles.buttonText}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  const color =
    report.status === "Selesai"
      ? "#15803d"
      : report.status === "Diproses"
        ? "#b45309"
        : "#475569";

  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: opacityAnim,
        transform: [{ scale: expandAnim }],
      }}
    >
      <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>DETAIL LAPORAN #{report.id.slice(0, 8).toUpperCase()}</Text>
      <Text style={styles.title}>{report.title}</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Status</Text>
        <Text style={[styles.value, { color }]}>{report.status}</Text>

        <Text style={styles.label}>Lokasi</Text>
        <Text style={styles.value}>{report.location}</Text>

        {(report.photoUri ?? report.photo_uri) ? (
          <>
            <Text style={styles.label}>Foto Laporan</Text>
            <Pressable onPress={() => setPhotoModalVisible(true)}>
              <Image
                source={{ uri: (report.photoUri ?? report.photo_uri)! }}
                style={styles.photo}
                resizeMode="cover"
              />
            </Pressable>
            <Modal
              visible={photoModalVisible}
              transparent
              animationType="fade"
              onRequestClose={() => setPhotoModalVisible(false)}
            >
              <Pressable
                style={styles.modalBackdrop}
                onPress={() => setPhotoModalVisible(false)}
              >
                <Image
                  source={{ uri: (report.photoUri ?? report.photo_uri)! }}
                  style={styles.modalImage}
                  resizeMode="contain"
                />
                <Text style={styles.modalCloseText}>Ketuk di mana saja untuk tutup</Text>
              </Pressable>
            </Modal>
          </>
        ) : null}

        <Text style={styles.label}>Deskripsi</Text>
        <Text style={styles.value}>{report.description}</Text>

        <Text style={styles.label}>Deadline Tindak Lanjut</Text>
        {deadlineInfo ? (
          <View
            style={[
              styles.deadlineBox,
              {
                backgroundColor: deadlineInfo.bgColor,
                borderColor: deadlineInfo.borderColor,
              },
            ]}
          >
            <View style={styles.deadlineBoxRow}>
              <Text
                style={[styles.deadlineDateText, { color: deadlineInfo.textColor }]}
              >
                {deadlineInfo.formattedDate}
              </Text>
              <View
                style={[
                  styles.deadlineBadge,
                  { backgroundColor: "rgba(255,255,255,0.75)" },
                ]}
              >
                <Text
                  style={[
                    styles.deadlineBadgeText,
                    { color: deadlineInfo.textColor },
                  ]}
                >
                  {deadlineInfo.badgeText}
                </Text>
              </View>
            </View>
            {report.deadline_note ? (
              <Text
                style={[
                  styles.deadlineNoteText,
                  { color: deadlineInfo.textColor },
                ]}
              >
                Catatan: {report.deadline_note}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text style={styles.deadlineEmptyText}>
            Belum ada tenggat waktu.
          </Text>
        )}
      </View>

      {canManageStatus ? (
        <>
          <Text style={styles.sectionLabel}>Ubah status</Text>
          <View style={styles.statusRow}>
            {REPORT_STATUSES.map((status) => (
              <Pressable
                key={status}
                style={[styles.chip, report.status === status && styles.chipActive]}
                onPress={() => handleStatus(status)}
              >
                <Text
                  style={[
                    styles.chipText,
                    report.status === status && styles.chipTextActive,
                  ]}
                >
                  {status}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <Text style={styles.adminNote}>
          Status laporan diperbarui oleh admin melalui CampusCare.
        </Text>
      )}

      {canManageDeadline ? (
        <View style={styles.deadlineAdminCard}>
          <Text style={styles.reminderTitle}>
            {canManageStatus
              ? "Atur Deadline Kustom"
              : "Atur Target Deadline Perbaikan"}
          </Text>
          <Text style={styles.reminderHint}>
            {canManageStatus
              ? "Tentukan tenggat waktu penyelesaian untuk user. Perubahan akan langsung dikirim secara realtime."
              : "Tentukan tenggat waktu agar pihak kampus dapat memprioritaskan perbaikan laporan ini."}
          </Text>

            <View style={styles.presetRow}>
              {DEADLINE_PRESETS.map((preset) => (
                <Pressable
                  key={preset.label}
                  style={styles.presetChip}
                  onPress={() => handleApplyDeadlinePreset(preset.seconds)}
                >
                  <Text style={styles.presetChipText}>{preset.label}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.deadlineInputRow}>
              <View style={styles.deadlineInputCol}>
                <Text style={styles.inputLabel}>Tanggal (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.textInput}
                  value={deadlineDateInput}
                  onChangeText={(value) => {
                    setDeadlineDateInput(value);
                    setDeadlineError("");
                    setDeadlineSuccess("");
                  }}
                  placeholder="2026-12-25"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                />
              </View>
              <View style={styles.deadlineTimeCol}>
                <Text style={styles.inputLabel}>Jam (HH:MM)</Text>
                <TextInput
                  style={styles.textInput}
                  value={deadlineTimeInput}
                  onChangeText={(value) => {
                    setDeadlineTimeInput(value);
                    setDeadlineError("");
                    setDeadlineSuccess("");
                  }}
                  placeholder="17:00"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                />
              </View>
            </View>

            <Text style={styles.inputLabel}>
              {canManageStatus
                ? "Catatan untuk user (opsional)"
                : "Catatan tenggat waktu (opsional)"}
            </Text>
            <TextInput
              style={[styles.textInput, styles.noteInput]}
              value={deadlineNoteInput}
              onChangeText={(value) => {
                setDeadlineNoteInput(value);
                setDeadlineSuccess("");
              }}
              placeholder="Contoh: Teknisi dijadwalkan datang pagi hari"
              placeholderTextColor="#94a3b8"
              multiline
            />

            {deadlineError ? (
              <Text style={styles.error}>{deadlineError}</Text>
            ) : null}
            {deadlineSuccess ? (
              <Text style={styles.successText}>{deadlineSuccess}</Text>
            ) : null}

            <View style={styles.deadlineActionRow}>
              <Pressable
                style={[
                  styles.button,
                  styles.saveDeadlineButton,
                  deadlineBusy && styles.disabledButton,
                ]}
                onPress={handleSaveDeadline}
                disabled={deadlineBusy}
              >
                {deadlineBusy ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.buttonText}>Simpan Deadline</Text>
                )}
              </Pressable>

              {report.deadline_at ? (
                <Pressable
                  style={[
                    styles.clearDeadlineButton,
                    deadlineBusy && styles.disabledButton,
                  ]}
                  onPress={handleClearDeadline}
                  disabled={deadlineBusy}
                >
                  <Text style={styles.clearDeadlineText}>Hapus</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.reminderCard}>
        <Text style={styles.reminderTitle}>Pengingat Tindak Lanjut</Text>
        {activeReminder ? (
          <>
            <View style={styles.reminderActiveBadge}>
              <Text style={styles.reminderActiveText}>
                Pengingat aktif: {activeReminder.durationLabel}
              </Text>
            </View>
            <Pressable
              style={[
                styles.button,
                styles.cancelReminderButton,
                reminderBusy && styles.disabledButton,
              ]}
              onPress={handleCancelReminder}
              disabled={reminderBusy}
            >
              {reminderBusy ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.buttonText}>Batalkan Pengingat</Text>
              )}
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.reminderHint}>
              Pilih durasi pengingat untuk mengecek kembali perkembangan laporan
              ini.
            </Text>
            <View style={styles.presetRow}>
              {FOLLOW_UP_PRESETS.map((preset, index) => (
                <Pressable
                  key={preset.label}
                  style={[
                    styles.presetChip,
                    selectedPresetIndex === index && styles.presetChipActive,
                  ]}
                  onPress={() => {
                    void hapticSelection();
                    setSelectedPresetIndex(index);
                  }}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      selectedPresetIndex === index &&
                        styles.presetChipTextActive,
                    ]}
                  >
                    {preset.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              style={[
                styles.button,
                styles.scheduleReminderButton,
                reminderBusy && styles.disabledButton,
              ]}
              onPress={handleScheduleReminder}
              disabled={reminderBusy}
            >
              {reminderBusy ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.buttonText}>Jadwalkan Pengingat</Text>
              )}
            </Pressable>
          </>
        )}
      </View>

      <Pressable style={styles.button} onPress={() => router.back()}>
        <Text style={styles.buttonText}>‹ Kembali</Text>
      </Pressable>

      {canDelete ? (
        confirmDelete ? (
          <View style={styles.confirmRow}>
            <Pressable style={styles.danger} onPress={handleDelete}>
              <Text style={styles.buttonText}>Ya, hapus</Text>
            </Pressable>
            <Pressable style={styles.cancel} onPress={() => setConfirmDelete(false)}>
              <Text style={styles.cancelText}>Batal</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            style={styles.deleteLink}
            onPress={() => {
              void hapticImpactMedium();
              setConfirmDelete(true);
            }}
          >
            <Text style={styles.deleteText}>Hapus Laporan</Text>
          </Pressable>
        )
      ) : null}
    </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, backgroundColor: "#f1f5f9", padding: 22 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#f1f5f9",
  },
  eyebrow: { color: "#1D61E7", fontWeight: "700", fontSize: 11 },
  title: { color: "#0F254A", fontSize: 26, fontWeight: "800", marginTop: 8 },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 20,
    marginTop: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  label: { color: "#64748b", fontSize: 13, marginTop: 12 },
  value: { color: "#0f172a", fontSize: 16, fontWeight: "600", marginTop: 5 },
  photo: {
    width: "100%",
    height: 200,
    borderRadius: 12,
    marginTop: 8,
    backgroundColor: "#e2e8f0",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.92)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalImage: {
    width: "100%",
    height: "80%",
  },
  modalCloseText: {
    color: "#cbd5e1",
    fontSize: 13,
    marginTop: 12,
  },
  button: {
    backgroundColor: "#1D61E7",
    padding: 15,
    borderRadius: 14,
    alignItems: "center",
  },
  notFoundButton: {
    marginTop: 18,
    minWidth: 160,
  },
  reminderCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  reminderTitle: {
    color: "#0f172a",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 8,
  },
  reminderHint: {
    color: "#64748b",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  presetRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  presetChip: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 12,
    backgroundColor: "#ffffff",
  },
  presetChipActive: {
    backgroundColor: "#ccfbf1",
    borderColor: "#0f766e",
  },
  presetChipText: {
    color: "#475569",
    fontSize: 12,
    fontWeight: "600",
  },
  presetChipTextActive: {
    color: "#0f766e",
    fontWeight: "700",
  },
  reminderActiveBadge: {
    backgroundColor: "#fef3c7",
    borderColor: "#f59e0b",
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  reminderActiveText: {
    color: "#92400e",
    fontSize: 13,
    fontWeight: "700",
  },
  scheduleReminderButton: {
    backgroundColor: "#0f766e",
  },
  cancelReminderButton: {
    backgroundColor: "#d97706",
  },
  disabledButton: {
    opacity: 0.7,
  },
  buttonText: { color: "#ffffff", fontWeight: "700" },
  sectionLabel: { color: "#334155", fontWeight: "700", marginBottom: 10 },
  adminNote: {
    color: "#64748b",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    lineHeight: 20,
  },
  statusRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  chip: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: "#ffffff",
  },
  chipActive: { backgroundColor: "#dbeafe", borderColor: "#2563eb" },
  chipText: { color: "#475569", fontWeight: "600", fontSize: 13 },
  chipTextActive: { color: "#1d4ed8" },
  deadlineBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
    gap: 6,
  },
  deadlineBoxRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  deadlineDateText: {
    fontSize: 15,
    fontWeight: "800",
  },
  deadlineBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  deadlineBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  deadlineNoteText: {
    fontSize: 13,
    lineHeight: 18,
  },
  deadlineEmptyText: {
    color: "#64748b",
    fontSize: 14,
    fontStyle: "italic",
    marginTop: 5,
  },
  deadlineAdminCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  deadlineInputRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  deadlineInputCol: {
    flex: 1.4,
  },
  deadlineTimeCol: {
    flex: 1,
  },
  inputLabel: {
    color: "#334155",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 6,
  },
  textInput: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0f172a",
    backgroundColor: "#f8fafc",
  },
  noteInput: {
    minHeight: 64,
    textAlignVertical: "top",
    marginBottom: 12,
  },
  deadlineActionRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  saveDeadlineButton: {
    flex: 1,
    backgroundColor: "#1D61E7",
  },
  clearDeadlineButton: {
    borderWidth: 1,
    borderColor: "#fca5a5",
    backgroundColor: "#fef2f2",
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  clearDeadlineText: {
    color: "#dc2626",
    fontWeight: "700",
  },
  successText: {
    color: "#15803d",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 10,
  },
  error: { color: "#dc2626", marginBottom: 12 },
  confirmRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  danger: {
    flex: 1,
    backgroundColor: "#dc2626",
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  cancel: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  cancelText: { color: "#475569", fontWeight: "600" },
  deleteLink: { padding: 14, alignItems: "center", marginTop: 6 },
  deleteText: { color: "#dc2626", fontWeight: "700" },
});
