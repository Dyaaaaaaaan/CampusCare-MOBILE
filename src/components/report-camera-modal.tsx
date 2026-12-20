import { CameraType, CameraView, useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

interface ReportCameraModalProps {
  visible: boolean;
  onClose: () => void;
  onCapture: (uri: string) => void;
}

export default function ReportCameraModal({
  visible,
  onClose,
  onCapture,
}: ReportCameraModalProps) {
  const cameraRef = useRef<CameraView | null>(null);
  const [facing, setFacing] = useState<CameraType>("back");
  const [capturing, setCapturing] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();

  if (!visible) {
    return null;
  }

  function handleToggleFacing() {
    setFacing((current) => (current === "back" ? "front" : "back"));
  }

  async function handleTakePicture() {
    if (!cameraRef.current || capturing) return;
    setCaptureError(null);
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      if (photo?.uri) {
        onCapture(photo.uri);
        onClose();
      } else {
        setCaptureError("Gagal mengambil foto. Silakan coba lagi.");
      }
    } catch {
      setCaptureError("Kamera gagal mengambil foto. Silakan coba lagi.");
    } finally {
      setCapturing(false);
    }
  }

  function handleClose() {
    setCaptureError(null);
    onClose();
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={handleClose}
    >
      {!permission ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.message}>Memeriksa izin kamera...</Text>
          <Pressable style={styles.secondaryButton} onPress={handleClose}>
            <Text style={styles.secondaryButtonText}>Tutup</Text>
          </Pressable>
        </View>
      ) : !permission.granted ? (
        <View style={styles.center}>
          <Text style={styles.permissionTitle}>Izin Kamera Diperlukan</Text>
          <Text style={styles.message}>
            Izinkan CampusCare mengakses kamera agar Anda dapat memotret
            fasilitas kampus yang bermasalah.
          </Text>
          <Pressable style={styles.primaryButton} onPress={requestPermission}>
            <Text style={styles.primaryButtonText}>Izinkan Kamera</Text>
          </Pressable>
          <Pressable style={styles.secondaryButton} onPress={handleClose}>
            <Text style={styles.secondaryButtonText}>Tutup</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.container}>
          <CameraView
            ref={cameraRef}
            style={styles.camera}
            facing={facing}
          />
          {captureError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{captureError}</Text>
            </View>
          ) : null}
          <View style={styles.topBar}>
            <Pressable style={styles.overlayButton} onPress={handleClose}>
              <Text style={styles.overlayButtonText}>Tutup</Text>
            </Pressable>
          </View>
          <View style={styles.controls}>
            <View style={styles.controlSlot}>
              <Pressable
                style={styles.overlayButton}
                onPress={handleClose}
                disabled={capturing}
              >
                <Text style={styles.overlayButtonText}>Batal</Text>
              </Pressable>
            </View>
            <View style={styles.controlSlotCenter}>
              <Pressable
                style={[styles.captureButton, capturing && styles.disabled]}
                onPress={handleTakePicture}
                disabled={capturing}
              >
                {capturing ? (
                  <ActivityIndicator color="#0f172a" />
                ) : (
                  <Text style={styles.captureButtonText}>Ambil Foto</Text>
                )}
              </Pressable>
            </View>
            <View style={styles.controlSlot}>
              <Pressable
                style={styles.overlayButton}
                onPress={handleToggleFacing}
                disabled={capturing}
              >
                <Text style={styles.overlayButtonText}>Balik</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  camera: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#f1f5f9",
    gap: 12,
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
  },
  message: {
    fontSize: 14,
    lineHeight: 21,
    color: "#475569",
    textAlign: "center",
    maxWidth: 320,
  },
  primaryButton: {
    backgroundColor: "#2563eb",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 24,
    minWidth: 200,
    alignItems: "center",
    marginTop: 4,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    minWidth: 200,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: "#334155",
    fontSize: 14,
    fontWeight: "600",
  },
  topBar: {
    position: "absolute",
    top: Platform.OS === "ios" ? 56 : 24,
    left: 20,
    right: 20,
    flexDirection: "row",
    justifyContent: "flex-start",
  },
  errorBanner: {
    position: "absolute",
    top: Platform.OS === "ios" ? 112 : 80,
    left: 20,
    right: 20,
    backgroundColor: "rgba(220, 38, 38, 0.9)",
    borderRadius: 10,
    padding: 12,
  },
  errorText: {
    color: "#ffffff",
    fontSize: 13,
    textAlign: "center",
    fontWeight: "600",
  },
  controls: {
    position: "absolute",
    bottom: Platform.OS === "ios" ? 48 : 32,
    left: 20,
    right: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  controlSlot: {
    flex: 1,
    alignItems: "center",
  },
  controlSlotCenter: {
    flex: 1.4,
    alignItems: "center",
  },
  overlayButton: {
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.25)",
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  overlayButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  captureButton: {
    backgroundColor: "#ffffff",
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 22,
    minWidth: 128,
    alignItems: "center",
    justifyContent: "center",
  },
  captureButtonText: {
    color: "#0f172a",
    fontSize: 15,
    fontWeight: "800",
  },
  disabled: {
    opacity: 0.7,
  },
});
