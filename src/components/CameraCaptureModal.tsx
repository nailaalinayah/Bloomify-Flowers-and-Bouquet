// 1. Imports
import {
  CameraView,
  useCameraPermissions,
  type CameraType,
} from "expo-camera";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

// 2. Types
type CameraCaptureModalProps = {
  visible: boolean;
  onClose: () => void;
  onCapture: (uri: string) => void;
};

// 3. Camera Capture Modal Component
export function CameraCaptureModal({
  visible,
  onClose,
  onCapture,
}: CameraCaptureModalProps) {
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>("back");
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);

  // 4. Handlers
  const handleToggleFacing = () => {
    setFacing((current) => (current === "back" ? "front" : "back"));
  };

  const handleTakePicture = async () => {
    if (capturing || !cameraRef.current) return;

    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.7,
      });

      if (photo?.uri) {
        onCapture(photo.uri);
        onClose();
      } else {
        Alert.alert("Gagal", "Foto tidak berhasil diambil.");
      }
    } catch (error) {
      Alert.alert(
        "Kamera bermasalah",
        error instanceof Error
          ? error.message
          : "Tidak dapat mengambil foto saat ini.",
      );
    } finally {
      setCapturing(false);
    }
  };

  const handleClose = () => {
    if (capturing) return;
    setCameraReady(false);
    onClose();
  };

  // 5. Render Permission Gate & CameraView
  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={handleClose}
    >
      <View style={styles.container}>
        {!permission ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#B95F85" />
            <Text style={styles.infoText}>Memeriksa izin kamera...</Text>
          </View>
        ) : !permission.granted ? (
          <View style={styles.center}>
            <Text style={styles.permissionTitle}>Izin Kamera Diperlukan</Text>
            <Text style={styles.infoText}>
              Izinkan akses kamera agar Anda dapat mengambil foto produk buket
              secara langsung.
            </Text>
            <Pressable
              style={styles.primaryButton}
              onPress={requestPermission}
            >
              <Text style={styles.primaryButtonText}>Izinkan Kamera</Text>
            </Pressable>
            <Pressable style={styles.cancelButton} onPress={handleClose}>
              <Text style={styles.cancelButtonText}>Tutup</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.cameraWrapper}>
            <CameraView
              ref={cameraRef}
              style={styles.camera}
              facing={facing}
              onCameraReady={() => setCameraReady(true)}
            />

            <View style={styles.topBar}>
              <Pressable
                style={styles.overlayButton}
                onPress={handleClose}
                disabled={capturing}
              >
                <Text style={styles.overlayButtonText}>✕ Batal</Text>
              </Pressable>

              <Pressable
                style={styles.overlayButton}
                onPress={handleToggleFacing}
                disabled={capturing}
              >
                <Text style={styles.overlayButtonText}>
                  🔄 {facing === "back" ? "Depan" : "Belakang"}
                </Text>
              </Pressable>
            </View>

            <View style={styles.bottomBar}>
              <Pressable
                style={[
                  styles.captureButton,
                  (!cameraReady || capturing) && styles.disabledButton,
                ]}
                onPress={handleTakePicture}
                disabled={!cameraReady || capturing}
              >
                {capturing ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <View style={styles.captureInner} />
                )}
              </Pressable>
              <Text style={styles.hintText}>
                {cameraReady
                  ? "Ketuk tombol untuk mengambil foto"
                  : "Menyiapkan kamera..."}
              </Text>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

// 6. Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1A1116",
  },
  cameraWrapper: {
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: "#FFF9FC",
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#87435F",
    marginBottom: 10,
  },
  infoText: {
    color: "#806879",
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 20,
  },
  primaryButton: {
    backgroundColor: "#B95F85",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginBottom: 12,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  cancelButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  cancelButtonText: {
    color: "#984B6E",
    fontWeight: "600",
  },
  topBar: {
    position: "absolute",
    top: 48,
    left: 18,
    right: 18,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  overlayButton: {
    backgroundColor: "rgba(30, 15, 23, 0.7)",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  overlayButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  bottomBar: {
    position: "absolute",
    bottom: 36,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  captureButton: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: "rgba(185, 95, 133, 0.9)",
    borderWidth: 4,
    borderColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  captureInner: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#FFFFFF",
  },
  disabledButton: {
    opacity: 0.55,
  },
  hintText: {
    color: "#FFFFFF",
    marginTop: 12,
    fontSize: 13,
    backgroundColor: "rgba(30, 15, 23, 0.6)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
  },
});
