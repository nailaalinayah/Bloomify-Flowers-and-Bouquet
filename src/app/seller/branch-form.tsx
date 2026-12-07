// 1. Imports
import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAuth } from "../../context/AuthContext";
import {
  createBranch,
  getBranchById,
  updateBranch,
} from "../../services/branchService";

// 2. Seller Branch Form Screen
export default function BranchFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const branchId = id ? Number(id) : null;
  const isEditing = branchId !== null && !Number.isNaN(branchId);

  const { session } = useAuth();

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [latitudeText, setLatitudeText] = useState("");
  const [longitudeText, setLongitudeText] = useState("");

  const [loadingInitial, setLoadingInitial] = useState(isEditing);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [error, setError] = useState("");

  // 3. Load Initial Branch (Edit Mode)
  useEffect(() => {
    if (!isEditing || branchId === null || !session?.user) return;

    const loadBranch = async () => {
      setLoadingInitial(true);
      setError("");
      try {
        const existing = await getBranchById(branchId);
        if (existing.user_id !== session.user.id) {
          throw new Error("Anda tidak memiliki izin mengedit cabang ini.");
        }
        setName(existing.name);
        setAddress(existing.address);
        setLatitudeText(String(existing.latitude));
        setLongitudeText(String(existing.longitude));
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Gagal memuat data cabang.",
        );
      } finally {
        setLoadingInitial(false);
      }
    };

    loadBranch();
  }, [isEditing, branchId, session?.user]);

  // 4. Use Current Location Handler (expo-location)
  const handleUseMyLocation = async () => {
    if (locating || submitting) return;

    setLocating(true);
    setLocationMessage("");
    setError("");

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        const deniedMsg =
          "Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan perangkat atau isi koordinat secara manual.";
        setLocationMessage(deniedMsg);
        Alert.alert("Izin Lokasi Ditolak", deniedMsg);
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setLatitudeText(position.coords.latitude.toFixed(6));
      setLongitudeText(position.coords.longitude.toFixed(6));
      setLocationMessage("Koordinat lokasi saat ini berhasil diisi.");
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : "Gagal mengambil lokasi perangkat.";
      setLocationMessage(errMsg);
      Alert.alert("Gagal Mengambil Lokasi", errMsg);
    } finally {
      setLocating(false);
    }
  };

  // 5. Submit Handler (Cegah Submit Ganda)
  const handleSubmit = async () => {
    if (submitting || !session?.user) return;
    setError("");

    const lat = Number(latitudeText.replace(",", "."));
    const lng = Number(longitudeText.replace(",", "."));

    if (!name.trim()) {
      setError("Nama cabang wajib diisi.");
      return;
    }
    if (!address.trim()) {
      setError("Alamat cabang wajib diisi.");
      return;
    }
    if (
      latitudeText.trim() === "" ||
      Number.isNaN(lat) ||
      lat < -90 ||
      lat > 90
    ) {
      setError("Latitude tidak valid (harus antara -90 sampai 90).");
      return;
    }
    if (
      longitudeText.trim() === "" ||
      Number.isNaN(lng) ||
      lng < -180 ||
      lng > 180
    ) {
      setError("Longitude tidak valid (harus antara -180 sampai 180).");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        address: address.trim(),
        latitude: lat,
        longitude: lng,
      };

      if (isEditing && branchId !== null) {
        await updateBranch(branchId, payload, session.user.id);
      } else {
        await createBranch(payload, session.user.id);
      }

      Alert.alert(
        "Berhasil",
        isEditing
          ? "Data cabang berhasil diperbarui."
          : "Cabang baru berhasil ditambahkan.",
      );
      router.back();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan data cabang.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 6. Loading Initial State
  if (loadingInitial) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#B95F85" />
      </View>
    );
  }

  // 7. Render UI
  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>
        {isEditing ? "Edit Cabang Toko 📍" : "Tambah Cabang Toko 📍"}
      </Text>

      <Text style={styles.label}>Nama Cabang</Text>
      <TextInput
        style={styles.input}
        placeholder="Contoh: Bloomify Cabang Tlogomas"
        placeholderTextColor="#A98A99"
        value={name}
        onChangeText={setName}
        editable={!submitting}
      />

      <Text style={styles.label}>Alamat Lengkap</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Contoh: Jl. Raya Tlogomas No. 246, Malang"
        placeholderTextColor="#A98A99"
        value={address}
        onChangeText={setAddress}
        multiline
        textAlignVertical="top"
        editable={!submitting}
      />

      <Pressable
        style={[styles.locationButton, locating && styles.disabledButton]}
        onPress={handleUseMyLocation}
        disabled={locating || submitting}
      >
        {locating ? (
          <ActivityIndicator color="#8C4765" />
        ) : (
          <Text style={styles.locationButtonText}>📍 Pakai lokasi saya</Text>
        )}
      </Pressable>

      {locationMessage !== "" && (
        <Text style={styles.locationMessage}>{locationMessage}</Text>
      )}

      <View style={styles.coordRow}>
        <View style={styles.coordCol}>
          <Text style={styles.label}>Latitude</Text>
          <TextInput
            style={styles.input}
            placeholder="-7.921100"
            placeholderTextColor="#A98A99"
            value={latitudeText}
            onChangeText={setLatitudeText}
            keyboardType="numbers-and-punctuation"
            editable={!submitting}
          />
        </View>

        <View style={styles.coordCol}>
          <Text style={styles.label}>Longitude</Text>
          <TextInput
            style={styles.input}
            placeholder="112.599300"
            placeholderTextColor="#A98A99"
            value={longitudeText}
            onChangeText={setLongitudeText}
            keyboardType="numbers-and-punctuation"
            editable={!submitting}
          />
        </View>
      </View>

      {error !== "" && <Text style={styles.errorText}>{error}</Text>}

      <Pressable
        style={[styles.submitButton, submitting && styles.disabledButton]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.submitButtonText}>
            {isEditing ? "Simpan Perubahan" : "Simpan Cabang"}
          </Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

// 8. Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF9FC",
    padding: 18,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFF9FC",
  },
  heading: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#87435F",
    marginBottom: 14,
  },
  label: {
    color: "#82415E",
    fontWeight: "bold",
    marginTop: 12,
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F0D5E1",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#633D50",
  },
  textArea: {
    minHeight: 90,
  },
  locationButton: {
    backgroundColor: "#F9DFEA",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 16,
  },
  locationButtonText: {
    color: "#8C4765",
    fontWeight: "bold",
    fontSize: 14,
  },
  locationMessage: {
    color: "#82415E",
    fontSize: 12,
    marginTop: 8,
    lineHeight: 18,
  },
  coordRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  coordCol: {
    flex: 1,
  },
  errorText: {
    color: "#A52D4E",
    marginTop: 14,
    lineHeight: 20,
  },
  submitButton: {
    backgroundColor: "#B95F85",
    paddingVertical: 15,
    borderRadius: 13,
    alignItems: "center",
    marginTop: 22,
    marginBottom: 35,
  },
  disabledButton: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 15,
  },
});
