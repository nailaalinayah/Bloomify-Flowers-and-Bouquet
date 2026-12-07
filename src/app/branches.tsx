// 1. Imports
import * as Location from "expo-location";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  calculateHaversineDistanceKm,
  formatDistance,
  type Branch,
  type BranchWithDistance,
} from "../data/flowers";
import { getBranches } from "../services/branchService";

// 2. Types
type Coordinates = {
  latitude: number;
  longitude: number;
};

// 3. Buyer Branches Screen Component
export default function BranchesScreen() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [error, setError] = useState("");

  // 4. Load Branches & User Location
  const fetchUserLocation = useCallback(async () => {
    setLocating(true);
    setLocationMessage("");
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setUserCoords(null);
        setLocationMessage(
          "Izin lokasi ditolak. Cabang ditampilkan tanpa pengurutan jarak terdekat.",
        );
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setUserCoords({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });
    } catch {
      setLocationMessage(
        "Lokasi tidak dapat diambil saat ini. Menampilkan urutan standar.",
      );
    } finally {
      setLocating(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    getBranches()
      .then((branchList) => {
        if (active) {
          setBranches(branchList);
          setError("");
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Gagal memuat daftar cabang.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    Location.requestForegroundPermissionsAsync()
      .then(({ status }) => {
        if (!active) return null;
        if (status !== "granted") {
          setUserCoords(null);
          setLocationMessage(
            "Izin lokasi ditolak. Cabang ditampilkan tanpa pengurutan jarak terdekat.",
          );
          return null;
        }
        return Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
      })
      .then((position) => {
        if (active && position) {
          setUserCoords({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        }
      })
      .catch(() => {
        if (active) {
          setLocationMessage(
            "Lokasi tidak dapat diambil saat ini. Menampilkan urutan standar.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // 5. Sort Branches by Haversine Distance
  const sortedBranches: BranchWithDistance[] = useMemo(() => {
    const withDistance = branches.map((branch) => {
      const distanceKm = userCoords
        ? calculateHaversineDistanceKm(
            userCoords.latitude,
            userCoords.longitude,
            branch.latitude,
            branch.longitude,
          )
        : null;
      return { ...branch, distanceKm };
    });

    if (!userCoords) {
      return withDistance;
    }

    return [...withDistance].sort(
      (a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity),
    );
  }, [branches, userCoords]);

  const openGoogleMaps = async (branch: Branch) => {
    const url = `https://www.google.com/maps/search/?api=1&query=${branch.latitude},${branch.longitude}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Gagal membuka peta", "Tidak dapat membuka Google Maps.");
    }
  };

  // 6. Render UI
  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>Cabang Bloomify 📍</Text>
      <Text style={styles.subtitle}>
        Daftar cabang diurutkan otomatis dari lokasi terdekat Anda menggunakan
        rumus Haversine.
      </Text>

      <View style={styles.actionRow}>
        <Pressable
          style={styles.secondaryButton}
          onPress={fetchUserLocation}
          disabled={locating}
        >
          {locating ? (
            <ActivityIndicator size="small" color="#8C4765" />
          ) : (
            <Text style={styles.secondaryButtonText}>📍 Perbarui Lokasi</Text>
          )}
        </Pressable>

        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/map")}
        >
          <Text style={styles.primaryButtonText}>🗺️ Buka Peta</Text>
        </Pressable>
      </View>

      {userCoords && (
        <View style={styles.coordsBadge}>
          <Text style={styles.coordsText}>
            Lokasi Anda: {userCoords.latitude.toFixed(5)},{" "}
            {userCoords.longitude.toFixed(5)}
          </Text>
        </View>
      )}

      {locationMessage !== "" && (
        <View style={styles.noticeBox}>
          <Text style={styles.noticeText}>{locationMessage}</Text>
        </View>
      )}

      {loading && (
        <ActivityIndicator
          size="large"
          color="#B95F85"
          style={{ marginTop: 28 }}
        />
      )}

      {error !== "" && <Text style={styles.errorText}>{error}</Text>}

      {!loading && !error && sortedBranches.length === 0 && (
        <Text style={styles.emptyText}>
          Belum ada data cabang yang tersedia.
        </Text>
      )}

      {sortedBranches.map((branch, index) => (
        <View key={branch.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.branchName}>{branch.name}</Text>
            {userCoords && (
              <View style={styles.distanceBadge}>
                <Text style={styles.distanceText}>
                  {index === 0 ? "Terdekat • " : ""}
                  {formatDistance(branch.distanceKm)}
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.address}>{branch.address}</Text>
          <Text style={styles.latLng}>
            Koordinat: {branch.latitude.toFixed(5)},{" "}
            {branch.longitude.toFixed(5)}
          </Text>

          <Pressable
            style={styles.mapsButton}
            onPress={() => openGoogleMaps(branch)}
          >
            <Text style={styles.mapsButtonText}>Buka di Google Maps</Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

// 7. Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF9FC",
    padding: 18,
  },
  heading: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#87435F",
  },
  subtitle: {
    color: "#927583",
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 20,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: "#F5E7EE",
    padding: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: "#8C4765",
    fontWeight: "bold",
  },
  primaryButton: {
    flex: 1,
    backgroundColor: "#B95F85",
    padding: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  coordsBadge: {
    backgroundColor: "#F8E5ED",
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  coordsText: {
    color: "#82415E",
    fontSize: 12,
    fontWeight: "600",
  },
  noticeBox: {
    backgroundColor: "#FFF0F3",
    borderColor: "#E8B7C8",
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  noticeText: {
    color: "#8B4565",
    fontSize: 13,
    lineHeight: 19,
  },
  errorText: {
    color: "#A52D4E",
    marginTop: 15,
    textAlign: "center",
  },
  emptyText: {
    color: "#927583",
    marginTop: 25,
    textAlign: "center",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#F3E2EA",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  branchName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#603B4E",
    flex: 1,
  },
  distanceBadge: {
    backgroundColor: "#F9DFEA",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  distanceText: {
    color: "#984B6E",
    fontSize: 12,
    fontWeight: "bold",
  },
  address: {
    color: "#806879",
    marginTop: 8,
    lineHeight: 20,
  },
  latLng: {
    color: "#A17F90",
    fontSize: 12,
    marginTop: 6,
  },
  mapsButton: {
    marginTop: 12,
    backgroundColor: "#F5E7EE",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  mapsButtonText: {
    color: "#8C4765",
    fontWeight: "bold",
    fontSize: 13,
  },
});
