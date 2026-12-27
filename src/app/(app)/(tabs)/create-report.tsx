import ReportCameraModal from "@/components/report-camera-modal";
import {
  hapticError,
  hapticSelection,
  hapticSuccess,
  hapticWarning,
} from "@/services/haptics";
import { useReports } from "@/store/reports-store";
import {
  DEADLINE_PRESETS,
  addSecondsToNowInputs,
  parseCustomDeadlineInput,
} from "@/utils/deadline";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useRouter } from "expo-router";
import {
  getCurrentPositionAsync,
  hasServicesEnabledAsync,
  LocationAccuracy,
  requestForegroundPermissionsAsync,
  reverseGeocodeAsync,
} from "expo-location";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const CAMPUS_LOCATIONS = [
  "GKB 1",
  "GKB 2",
  "GKB 3",
  "GKB 4",
  "GKB 5",
  "Aula GKB 3",
  "Aula GKB 4",
  "Aula GKB 5",
  "Dome",
  "SC",
  "Parkiran",
  "ITC",
  "Perpustakaan",
  "Lab Informatika",
  "Masjid",
];

export default function CreateReportScreen() {
  const router = useRouter();
  const { addReport } = useReports();

  const [title, setTitle] = useState(""); //state
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [coordinates, setCoordinates] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locationMessage, setLocationMessage] = useState("");
  const [gettingLocation, setGettingLocation] = useState(false);
  const [detectedAddress, setDetectedAddress] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [deadlineDateInput, setDeadlineDateInput] = useState("");
  const [deadlineTimeInput, setDeadlineTimeInput] = useState("23:59");
  const [deadlineNoteInput, setDeadlineNoteInput] = useState("");

  function handleApplyDeadlinePreset(seconds: number) {
    const next = addSecondsToNowInputs(seconds);
    setDeadlineDateInput(next.dateInput);
    setDeadlineTimeInput(next.timeInput);
    setError("");
    void hapticSelection();
  }

  function handleClearDeadline() {
    setDeadlineDateInput("");
    setDeadlineTimeInput("23:59");
    setDeadlineNoteInput("");
    void hapticSelection();
  }

  async function handlePickPhoto() {
    const result = await DocumentPicker.getDocumentAsync({
      type: "image/*",
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    setPhotoName(result.assets[0].name);
    setPhotoUri(result.assets[0].uri);
    void hapticSuccess();
  }

  function handleCameraCapture(uri: string) {
    setPhotoUri(uri);
    setPhotoName("Foto Kamera");
    void hapticSuccess();
  }

  function handleClearPhoto() {
    setPhotoUri(null);
    setPhotoName(null);
    void hapticSelection();
  }
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleGetLocation() {
    if (gettingLocation) return;

    setGettingLocation(true);
    setLocationMessage("");

    try {
      const permission = await requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setCoordinates(null);
        setLocationMessage(
          "Izin lokasi ditolak. Laporan tetap bisa dikirim tanpa koordinat.",
        );
        void hapticWarning();
        return;
      }

      const servicesEnabled = await hasServicesEnabledAsync();
      if (!servicesEnabled) {
        setCoordinates(null);
        setLocationMessage(
          "Layanan lokasi perangkat tidak aktif. Aktifkan GPS lalu coba lagi.",
        );
        void hapticWarning();
        return;
      }

      const current = await getCurrentPositionAsync({
        accuracy: LocationAccuracy.Balanced,
      });
      const nextCoordinates = {
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
      };
      setCoordinates(nextCoordinates);

      const places = await reverseGeocodeAsync(nextCoordinates);
      const firstPlace = places[0];
      const formattedAddress = firstPlace
        ? [firstPlace.street, firstPlace.district, firstPlace.city]
            .filter(Boolean)
            .join(", ")
        : null;

      if (formattedAddress) {
        setDetectedAddress(formattedAddress);
        if (!location.trim()) {
          setLocation(formattedAddress);
        }
      }

      setLocationMessage("Lokasi kampus berhasil dideteksi.");
      void hapticSuccess();
    } catch {
      setCoordinates(null);
      setLocationMessage(
        "Lokasi tidak tersedia. Periksa GPS perangkat lalu coba lagi.",
      );
      void hapticError();
    } finally {
      setGettingLocation(false);
    }
  }

  async function handleSubmit() {
    // Cegah multiple submission.
    if (submitting) return;

    const cleanTitle = title.trim();
    const cleanLocation = location.trim();
    const cleanDescription = description.trim();

    if (!cleanTitle || !cleanLocation || !cleanDescription) {
      setError("Semua kolom wajib diisi.");
      void hapticError();
      return;
    }

    let deadlineAt: string | null = null;
    if (deadlineDateInput.trim()) {
      const parsed = parseCustomDeadlineInput(
        deadlineDateInput,
        deadlineTimeInput,
      );
      if (parsed.error || !parsed.iso) {
        setError(parsed.error ?? "Format deadline tidak valid.");
        void hapticError();
        return;
      }
      deadlineAt = parsed.iso;
    }

    setError("");
    setSubmitting(true);

    // INSERT ke Supabase (Optimistic UI: daftar di Home langsung diperbarui).
    const failure = await addReport({
      title: cleanTitle,
      location: cleanLocation,
      description: cleanDescription,
      latitude: coordinates?.latitude ?? null,
      longitude: coordinates?.longitude ?? null,
      photoUri,
      deadline_at: deadlineAt,
      deadline_note: deadlineAt ? deadlineNoteInput.trim() || null : null,
    });

    setSubmitting(false);

    if (failure) {
      setError(failure);
      void hapticError();
      return;
    }

    void hapticSuccess();
    setTitle("");
    setLocation("");
    setDescription("");
    setCoordinates(null);
    setLocationMessage("");
    setDetectedAddress(null);
    setPhotoUri(null);
    setPhotoName(null);
    setDeadlineDateInput("");
    setDeadlineTimeInput("23:59");
    setDeadlineNoteInput("");
    router.replace("/(app)/(tabs)"); // kembali ke Beranda
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Buat Laporan</Text>
        <Text style={styles.subtitle}>
          Isi informasi fasilitas kampus yang bermasalah.
        </Text>

        <View style={styles.form}>
          <Text style={styles.label}>Judul laporan</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Contoh: Lampu kelas mati"
            style={styles.input}
          />

          <Text style={styles.label}>Lokasi fasilitas</Text>
          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder="Contoh: Gedung Kuliah"
            style={styles.input}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {CAMPUS_LOCATIONS.map((area) => (
              <Pressable
                key={area}
                style={[
                  styles.areaChip,
                  location === area && styles.areaChipActive,
                ]}
                onPress={() => {
                  void hapticSelection();
                  setLocation(area);
                }}
              >
                <Text
                  style={[
                    styles.areaChipText,
                    location === area && styles.areaChipTextActive,
                  ]}
                >
                  {area}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Text style={styles.label}>Titik Lokasi Kampus (opsional)</Text>
          <Pressable
            style={[styles.locationButton, gettingLocation && styles.submitDisabled]}
            onPress={handleGetLocation}
            disabled={gettingLocation || submitting}
            accessibilityRole="button"
          >
            {gettingLocation ? (
              <ActivityIndicator color="#1d4ed8" />
            ) : (
              <Text style={styles.locationButtonText}>Deteksi Lokasi Otomatis</Text>
            )}
          </Pressable>
          {detectedAddress ? (
            <View style={styles.coordinatesCard}>
              <Text style={styles.coordinatesText}>
                Area terdeteksi: {detectedAddress}
              </Text>
            </View>
          ) : null}
          {locationMessage ? (
            <Text
              style={
                coordinates ? styles.locationSuccess : styles.locationHint
              }
            >
              {locationMessage}
            </Text>
          ) : null}

          <Text style={styles.label}>Lampiran Foto Laporan (opsional)</Text>
          <View style={styles.uploadBox}>
            <Ionicons name="camera-outline" size={28} color="#1D61E7" />
            <Text style={styles.uploadTitle}>Tambah Foto Laporan</Text>
            <View style={styles.uploadBtnRow}>
              <Pressable
                style={styles.uploadPillBtn}
                onPress={() => setCameraOpen(true)}
                disabled={submitting}
                accessibilityRole="button"
              >
                <Ionicons name="camera" size={16} color="#FFFFFF" />
                <Text style={styles.uploadPillText}>Kamera</Text>
              </Pressable>
              <Pressable
                style={[styles.uploadPillBtn, styles.uploadPillOutline]}
                onPress={handlePickPhoto}
                disabled={submitting}
                accessibilityRole="button"
              >
                <Ionicons name="images-outline" size={16} color="#1D61E7" />
                <Text style={styles.uploadPillOutlineText}>Galeri</Text>
              </Pressable>
            </View>
          </View>
          {photoUri ? (
            <View style={styles.photoPreviewCard}>
              <Image
                source={{ uri: photoUri }}
                style={styles.photoPreview}
                resizeMode="cover"
              />
              <View style={styles.photoPreviewMeta}>
                <Text style={styles.coordinatesText} numberOfLines={1}>
                  {photoName ?? "Foto laporan"}
                </Text>
                <Pressable
                  style={styles.clearPhotoButton}
                  onPress={handleClearPhoto}
                  disabled={submitting}
                >
                  <Text style={styles.clearPhotoText}>Hapus Foto</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <Text style={styles.label}>Deskripsi masalah</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Jelaskan kerusakannya"
            multiline
            textAlignVertical="top"
            style={[styles.input, styles.multiline]}
          />

          <Text style={styles.label}>Target Deadline Perbaikan (opsional)</Text>
          <Text style={styles.deadlineHint}>
            Tentukan tenggat waktu agar pihak kampus dapat segera menindaklanjuti.
          </Text>
          <View style={styles.chipRow}>
            {DEADLINE_PRESETS.map((preset) => (
              <Pressable
                key={preset.label}
                style={styles.areaChip}
                onPress={() => handleApplyDeadlinePreset(preset.seconds)}
                disabled={submitting}
              >
                <Text style={styles.areaChipText}>{preset.label}</Text>
              </Pressable>
            ))}
            {deadlineDateInput.trim() ? (
              <Pressable
                style={styles.clearDeadlineChip}
                onPress={handleClearDeadline}
                disabled={submitting}
              >
                <Text style={styles.clearDeadlineChipText}>Kosongkan</Text>
              </Pressable>
            ) : null}
          </View>
          <View style={styles.deadlineRow}>
            <View style={styles.deadlineDateCol}>
              <Text style={styles.deadlineSubLabel}>Tanggal (YYYY-MM-DD)</Text>
              <TextInput
                value={deadlineDateInput}
                onChangeText={(value) => {
                  setDeadlineDateInput(value);
                  setError("");
                }}
                placeholder="2026-12-30"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                style={styles.input}
              />
            </View>
            <View style={styles.deadlineTimeCol}>
              <Text style={styles.deadlineSubLabel}>Jam (HH:MM)</Text>
              <TextInput
                value={deadlineTimeInput}
                onChangeText={(value) => {
                  setDeadlineTimeInput(value);
                  setError("");
                }}
                placeholder="17:00"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                style={styles.input}
              />
            </View>
          </View>
          {deadlineDateInput.trim() ? (
            <TextInput
              value={deadlineNoteInput}
              onChangeText={setDeadlineNoteInput}
              placeholder="Catatan deadline (opsional, mis: Sebelum UAS)"
              placeholderTextColor="#94a3b8"
              style={styles.input}
            />
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            style={[styles.submit, submitting && styles.submitDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.submitText}>Kirim Laporan</Text>
            )}
          </Pressable>

        </View>
      </ScrollView>

      <ReportCameraModal
        visible={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={handleCameraCapture}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: "#F4F8FC" },
  content: { flexGrow: 1, padding: 20, paddingTop: 24, paddingBottom: 100 },
  title: { fontSize: 26, fontWeight: "800", color: "#0F254A" },
  subtitle: { color: "#64748B", marginTop: 6, marginBottom: 20 },
  form: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  label: { fontSize: 14, fontWeight: "700", color: "#0F254A", marginTop: 12 },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 14,
    padding: 13,
    marginTop: 7,
    marginBottom: 8,
    color: "#0f172a",
    fontSize: 15,
  },
  locationButton: {
    borderWidth: 1,
    borderColor: "#BFDBFE",
    backgroundColor: "#EFF6FF",
    borderRadius: 14,
    minHeight: 48,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 7,
  },
  locationButtonText: { color: "#1D61E7", fontWeight: "700" },
  coordinatesCard: {
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
  },
  uploadBox: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#93C5FD",
    backgroundColor: "#EFF6FF",
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 14,
    alignItems: "center",
    marginTop: 8,
    gap: 8,
  },
  uploadTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1E3A8A",
  },
  uploadBtnRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  uploadPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#1D61E7",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  uploadPillText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  uploadPillOutline: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  uploadPillOutlineText: {
    color: "#1D61E7",
    fontSize: 13,
    fontWeight: "700",
  },
  photoPreviewCard: {
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  photoPreview: {
    width: "100%",
    height: 160,
    borderRadius: 8,
    backgroundColor: "#e2e8f0",
  },
  photoPreviewMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    gap: 10,
  },
  clearPhotoButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#fecaca",
    backgroundColor: "#fef2f2",
  },
  clearPhotoText: {
    color: "#dc2626",
    fontSize: 12,
    fontWeight: "700",
  },
  coordinatesText: { color: "#0f172a", fontSize: 13, lineHeight: 20, flex: 1 },
  locationHint: { color: "#64748b", fontSize: 12, lineHeight: 18, marginTop: 7 },
  locationSuccess: { color: "#15803d", fontSize: 12, lineHeight: 18, marginTop: 7 },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  areaChip: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: "#ffffff",
  },
  areaChipActive: {
    backgroundColor: "#dbeafe",
    borderColor: "#2563eb",
  },
  areaChipText: {
    color: "#475569",
    fontSize: 12,
    fontWeight: "600",
  },
  areaChipTextActive: {
    color: "#1d4ed8",
  },
  deadlineHint: {
    color: "#64748b",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  deadlineRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
  },
  deadlineDateCol: {
    flex: 1.4,
  },
  deadlineTimeCol: {
    flex: 0.9,
  },
  deadlineSubLabel: {
    color: "#475569",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 6,
  },
  clearDeadlineChip: {
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: "#fef2f2",
  },
  clearDeadlineChipText: {
    color: "#dc2626",
    fontSize: 12,
    fontWeight: "600",
  },
  multiline: { minHeight: 110 },
  error: { color: "#dc2626", marginVertical: 8 },
  submit: {
    backgroundColor: "#2563eb",
    borderRadius: 12,
    padding: 15,
    alignItems: "center",
    marginTop: 12,
  },
  submitDisabled: { opacity: 0.7 },
  submitText: { color: "#ffffff", fontWeight: "700" },
  cancel: { padding: 14, alignItems: "center" },
  cancelText: { color: "#475569", fontWeight: "600" },
});
