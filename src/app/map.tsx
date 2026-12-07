import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { ActiveBranch } from "../services/branchService";
import { getActiveBranches } from "../services/branchService";

type MapModule = typeof import("react-native-maps");

function loadMapModule(): MapModule | null {
  if (Platform.OS === "web") {
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("react-native-maps") as MapModule;
  } catch {
    return null;
  }
}

class MapErrorBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

export default function MapScreen() {
  const [branches, setBranches] = useState<ActiveBranch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mapFailed, setMapFailed] = useState(Platform.OS === "web");
  const mapModule = useMemo(() => loadMapModule(), []);

  const loadBranches = useCallback(async () => {
    try {
      const activeBranches = await getActiveBranches();
      setBranches(activeBranches);
      setError("");
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Gagal memuat data cabang.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const retryLoadBranches = () => {
    setLoading(true);
    setError("");
    void loadBranches();
  };

  useEffect(() => {
    let active = true;

    getActiveBranches()
      .then((activeBranches) => {
        if (!active) return;
        setBranches(activeBranches);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Gagal memuat data cabang.",
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const openBranchLocation = async (branch: ActiveBranch) => {
    const url = branch.maps_url?.trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      Alert.alert(
        "Lokasi tidak tersedia",
        "URL peta untuk cabang ini belum tersedia atau tidak valid.",
      );
      return;
    }

    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        "Gagal membuka lokasi",
        "Periksa URL peta atau coba lagi nanti.",
      );
    }
  };

  const MapViewComponent = mapModule?.default;
  const MarkerComponent = mapModule?.Marker;
  const canRenderMap =
    !mapFailed &&
    MapViewComponent !== undefined &&
    MarkerComponent !== undefined &&
    branches.length > 0;
  const initialRegion = branches[0]
    ? {
        latitude: branches[0].latitude,
        longitude: branches[0].longitude,
        latitudeDelta: 0.08,
        longitudeDelta: 0.08,
      }
    : undefined;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#B95F85" />
        <Text style={styles.secondaryText}>Memuat cabang aktif...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      <Text style={styles.title}>Peta Cabang Bloomify 🗺️</Text>
      <Text style={styles.subtitle}>
        Temukan cabang Bloomify yang sedang aktif dan buka petunjuk lokasinya.
      </Text>

      {error !== "" && (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            style={styles.retryButton}
            onPress={retryLoadBranches}
          >
            <Text style={styles.retryButtonText}>Coba Lagi</Text>
          </Pressable>
        </View>
      )}

      {error === "" && branches.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Belum ada cabang aktif</Text>
          <Text style={styles.secondaryText}>
            Cabang aktif akan muncul di halaman ini.
          </Text>
        </View>
      )}

      {error === "" && branches.length > 0 && (
        <>
          {canRenderMap && initialRegion ? (
            <View style={styles.mapContainer}>
              <MapErrorBoundary onError={() => setMapFailed(true)}>
                <MapViewComponent
                  style={styles.map}
                  initialRegion={initialRegion}
                >
                  {branches.map((branch) => (
                    <MarkerComponent
                      key={branch.id}
                      coordinate={{
                        latitude: branch.latitude,
                        longitude: branch.longitude,
                      }}
                      title={branch.name}
                      description={branch.address}
                    />
                  ))}
                </MapViewComponent>
              </MapErrorBoundary>
            </View>
          ) : (
            <View style={styles.mapUnavailable}>
              <Text style={styles.mapUnavailableTitle}>
                Peta interaktif tidak tersedia
              </Text>
              <Text style={styles.secondaryText}>
                Daftar cabang dan tombol lokasi tetap dapat digunakan.
              </Text>
            </View>
          )}

          <Text style={styles.sectionTitle}>
            Cabang Aktif ({branches.length})
          </Text>
          {branches.map((branch) => (
            <View key={branch.id} style={styles.branchCard}>
              <View style={styles.branchHeader}>
                <Text style={styles.branchName}>{branch.name}</Text>
                <View style={styles.activeBadge}>
                  <Text style={styles.activeText}>Aktif</Text>
                </View>
              </View>
              <Text style={styles.address}>{branch.address}</Text>
              <Pressable
                style={styles.locationButton}
                onPress={() => void openBranchLocation(branch)}
              >
                <Text style={styles.locationButtonText}>Lihat Lokasi</Text>
              </Pressable>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF9FC",
  },
  content: {
    padding: 18,
    paddingBottom: 30,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF9FC",
    padding: 20,
  },
  title: {
    color: "#87435F",
    fontSize: 23,
    fontWeight: "bold",
  },
  subtitle: {
    color: "#927583",
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 16,
  },
  mapContainer: {
    height: 260,
    overflow: "hidden",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F3E2EA",
    marginBottom: 18,
  },
  map: {
    flex: 1,
  },
  mapUnavailable: {
    backgroundColor: "#F8DDE9",
    borderRadius: 16,
    padding: 18,
    marginBottom: 18,
  },
  mapUnavailableTitle: {
    color: "#884260",
    fontWeight: "bold",
    marginBottom: 6,
  },
  sectionTitle: {
    color: "#87435F",
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 12,
  },
  branchCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F3E2EA",
    padding: 16,
    marginBottom: 12,
  },
  branchHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },
  branchName: {
    color: "#603B4E",
    flex: 1,
    fontSize: 16,
    fontWeight: "bold",
  },
  activeBadge: {
    backgroundColor: "#E8F5EA",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  activeText: {
    color: "#397448",
    fontSize: 12,
    fontWeight: "bold",
  },
  address: {
    color: "#806879",
    lineHeight: 20,
    marginTop: 8,
  },
  locationButton: {
    alignItems: "center",
    backgroundColor: "#B95F85",
    borderRadius: 11,
    marginTop: 14,
    paddingVertical: 12,
  },
  locationButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  emptyCard: {
    alignItems: "center",
    backgroundColor: "#F8DDE9",
    borderRadius: 16,
    padding: 22,
    marginTop: 12,
  },
  emptyTitle: {
    color: "#884260",
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 6,
  },
  errorCard: {
    alignItems: "center",
    backgroundColor: "#FFF0F3",
    borderColor: "#E8B7C8",
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginTop: 12,
  },
  errorText: {
    color: "#A52D4E",
    textAlign: "center",
  },
  retryButton: {
    backgroundColor: "#B95F85",
    borderRadius: 10,
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  secondaryText: {
    color: "#927583",
    lineHeight: 20,
    textAlign: "center",
  },
});
