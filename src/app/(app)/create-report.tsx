import ReportCameraModal from "@/components/report-camera-modal";
import {
  hapticError,
  hapticSelection,
  hapticSuccess,
  hapticWarning,
} from "@/services/haptics";
import { useReports } from "@/store/reports-store";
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
    });

    setSubmitting(false);

    if (failure) {
      setError(failure);
      void hapticError();
      return;
    }

    void hapticSuccess();
    router.replace("/"); // router.replace()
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
          <View style={styles.chipRow}>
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
          </View>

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
          ) : (
            <Text style={styles.locationHint}>
              Lokasi tidak wajib. Izin diminta hanya saat tombol ini dipilih.
            </Text>
          )}

          <Text style={styles.label}>Lampiran Foto Laporan (opsional)</Text>
          <View style={styles.photoActionRow}>
            <Pressable
              style={[styles.locationButton, styles.photoActionButton]}
              onPress={() => setCameraOpen(true)}
              disabled={submitting}
              accessibilityRole="button"
            >
              <Text style={styles.locationButtonText}>Ambil Foto</Text>
            </Pressable>
            <Pressable
              style={[styles.locationButton, styles.photoActionButton]}
              onPress={handlePickPhoto}
              disabled={submitting}
              accessibilityRole="button"
            >
              <Text style={styles.locationButtonText}>Pilih File</Text>
            </Pressable>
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

          <Pressable style={styles.cancel} onPress={() => router.back()}>
            <Text style={styles.cancelText}>Batal dan Kembali</Text>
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
  flex: { flex: 1, backgroundColor: "#f1f5f9" },
  content: { flexGrow: 1, padding: 22 },
  title: { fontSize: 28, fontWeight: "800", color: "#0f172a" },
  subtitle: { color: "#64748b", marginTop: 7, marginBottom: 22 },
  form: { backgroundColor: "#ffffff", borderRadius: 16, padding: 18 },
  label: { fontSize: 14, fontWeight: "700", color: "#334155", marginTop: 10 },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    padding: 12,
    marginTop: 7,
    marginBottom: 8,
    color: "#0f172a",
    fontSize: 15,
  },
  locationButton: {
    borderWidth: 1,
    borderColor: "#93c5fd",
    backgroundColor: "#eff6ff",
    borderRadius: 10,
    minHeight: 48,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 7,
  },
  locationButtonText: { color: "#1d4ed8", fontWeight: "700" },
  coordinatesCard: {
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
  },
  photoActionRow: {
    flexDirection: "row",
    gap: 8,
  },
  photoActionButton: {
    flex: 1,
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
