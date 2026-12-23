
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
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
import { ProductImage } from "../../components/ProductImage";
import { useAuth } from "../../context/AuthContext";
import { useShop } from "../../context/ShopContext";
import { formatRupiah, type Branch, type Flower } from "../../data/flowers";
import { deleteBranch, getSellerBranches } from "../../services/branchService";
import { deleteProduct, getSellerFlowers } from "../../services/flowerService";
import { supabase } from "../../services/supabase";

type SellerTab = "products" | "branches" | "broadcast";

export default function SellerDashboardScreen() {
  const { session, isSeller } = useAuth();
  const { refreshProducts } = useShop();

  const [activeTab, setActiveTab] = useState<SellerTab>("products");
  const [products, setProducts] = useState<Flower[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [branchError, setBranchError] = useState("");

  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastBody, setBroadcastBody] = useState("");
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  const userId = session?.user?.id;

  const loadSellerData = useCallback(async () => {
    if (!userId || !isSeller) return;

    setLoading(true);
    setError("");

    try {
      const [productResult, branchResult] = await Promise.allSettled([
        getSellerFlowers(userId),
        getSellerBranches(userId),
      ]);

      if (productResult.status === "rejected") {
        throw productResult.reason;
      }

      setProducts(productResult.value);

      if (branchResult.status === "fulfilled") {
        setBranches(branchResult.value);
        setBranchError("");
      } else {
        setBranches([]);
        setBranchError(
          branchResult.reason instanceof Error
            ? branchResult.reason.message
            : "Gagal memuat data cabang.",
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat data seller.",
      );
    } finally {
      setLoading(false);
    }
  }, [userId, isSeller]);

  useFocusEffect(
    useCallback(() => {
      loadSellerData();
    }, [loadSellerData]),
  );

  const handleDeleteProduct = (product: Flower) => {
    if (!session?.user || deletingKey) return;

    Alert.alert("Hapus Produk", `Yakin ingin menghapus "${product.name}"?`, [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: async () => {
          const key = `product-${product.id}`;
          setDeletingKey(key);

          try {
            await deleteProduct(product.id, session.user.id);
            setProducts((prev) =>
              prev.filter((item) => item.id !== product.id),
            );
            await refreshProducts();
          } catch (err) {
            Alert.alert(
              "Gagal menghapus produk",
              err instanceof Error ? err.message : "Terjadi kesalahan.",
            );
          } finally {
            setDeletingKey(null);
          }
        },
      },
    ]);
  };

  const handleDeleteBranch = (branch: Branch) => {
    if (!session?.user || deletingKey) return;

    Alert.alert("Hapus Cabang", `Yakin ingin menghapus "${branch.name}"?`, [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: async () => {
          const key = `branch-${branch.id}`;
          setDeletingKey(key);

          try {
            await deleteBranch(branch.id, session.user.id);
            setBranches((prev) =>
              prev.filter((item) => item.id !== branch.id),
            );
          } catch (err) {
            Alert.alert(
              "Gagal menghapus cabang",
              err instanceof Error ? err.message : "Terjadi kesalahan.",
            );
          } finally {
            setDeletingKey(null);
          }
        },
      },
    ]);
  };

  const handleSendBroadcast = async () => {
    const title = broadcastTitle.trim();
    const body = broadcastBody.trim();

    if (!title || !body) {
      Alert.alert("Data belum lengkap", "Isi judul dan pesan notifikasi.");
      return;
    }

    if (title.length > 100) {
      Alert.alert("Judul terlalu panjang", "Judul maksimal 100 karakter.");
      return;
    }

    if (body.length > 1000) {
      Alert.alert("Pesan terlalu panjang", "Pesan maksimal 1000 karakter.");
      return;
    }

    if (!supabase) {
      Alert.alert("Gagal", "Koneksi Supabase belum tersedia.");
      return;
    }

    if (!isSeller) {
      Alert.alert("Akses ditolak", "Hanya Seller yang dapat mengirim notifikasi.");
      return;
    }

    setSendingBroadcast(true);

    try {
      const { data, error: functionError } =
        await supabase.functions.invoke("send-broadcast", {
          body: {
            title,
            body,
          },
        });

      if (functionError) {
        throw new Error(functionError.message);
      }

      if (!data?.success) {
        throw new Error(data?.error || "Broadcast gagal dikirim.");
      }

      Alert.alert(
        "Broadcast Selesai",
        `${data.message}\n\nTotal token: ${data.totalTokens}\nBerhasil diproses: ${data.successCount}\nGagal: ${data.failedCount}`,
      );

      setBroadcastTitle("");
      setBroadcastBody("");
    } catch (err) {
      Alert.alert(
        "Gagal Mengirim Notifikasi",
        err instanceof Error ? err.message : "Terjadi kesalahan.",
      );
    } finally {
      setSendingBroadcast(false);
    }
  };

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>Kelola Toko Seller 🏪</Text>
      <Text style={styles.subtitle}>
        Kelola produk, cabang, dan kirim informasi terbaru kepada pengguna
        Bloomify.
      </Text>

      <View style={styles.tabRow}>
        <Pressable
          style={[
            styles.tabButton,
            activeTab === "products" && styles.tabButtonActive,
          ]}
          onPress={() => setActiveTab("products")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "products" && styles.tabTextActive,
            ]}
          >
            Produk ({products.length})
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.tabButton,
            activeTab === "branches" && styles.tabButtonActive,
          ]}
          onPress={() => setActiveTab("branches")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "branches" && styles.tabTextActive,
            ]}
          >
            Cabang ({branches.length})
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.tabButton,
            activeTab === "broadcast" && styles.tabButtonActive,
          ]}
          onPress={() => setActiveTab("broadcast")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "broadcast" && styles.tabTextActive,
            ]}
          >
            Broadcast
          </Text>
        </Pressable>
      </View>

      {activeTab !== "broadcast" && (
        <Pressable
          style={styles.addButton}
          onPress={() =>
            router.push(
              activeTab === "products"
                ? "/seller/product-form"
                : "/seller/branch-form",
            )
          }
        >
          <Text style={styles.addButtonText}>
            {activeTab === "products" ? "+ Tambah Produk" : "+ Tambah Cabang"}
          </Text>
        </Pressable>
      )}

      {loading && activeTab !== "broadcast" && (
        <ActivityIndicator
          size="large"
          color="#B95F85"
          style={{ marginTop: 26 }}
        />
      )}

      {activeTab === "products" && error !== "" && (
        <Text style={styles.errorText}>{error}</Text>
      )}

      {activeTab === "branches" && branchError !== "" && (
        <Text style={styles.errorText}>{branchError}</Text>
      )}

      {!loading &&
        !error &&
        activeTab === "products" &&
        products.length === 0 && (
          <Text style={styles.emptyText}>
            Anda belum memiliki produk. Tekan &quot;+ Tambah Produk&quot; untuk
            membuat produk pertama.
          </Text>
        )}

      {!loading &&
        !branchError &&
        activeTab === "branches" &&
        branches.length === 0 && (
          <Text style={styles.emptyText}>
            Anda belum memiliki cabang. Tekan &quot;+ Tambah Cabang&quot; untuk
            menambahkan lokasi cabang.
          </Text>
        )}

      {!loading &&
        activeTab === "products" &&
        products.map((product) => {
          const isDeleting = deletingKey === `product-${product.id}`;

          return (
            <View key={product.id} style={styles.card}>
              <View style={styles.productRow}>
                <ProductImage
                  imageUrl={product.image}
                  productId={product.id}
                  imageStyle={styles.productImage}
                  fallbackStyle={styles.placeholderImage}
                  fallbackContent={
                    <Text style={styles.placeholderEmoji}>💐</Text>
                  }
                />

                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>{product.name}</Text>
                  <Text style={styles.cardCategory}>{product.category}</Text>
                  <Text style={styles.cardPrice}>
                    {formatRupiah(product.price)}
                  </Text>
                </View>
              </View>

              <View style={styles.cardActions}>
                <Pressable
                  style={styles.editButton}
                  onPress={() =>
                    router.push(`/seller/product-form?id=${product.id}`)
                  }
                  disabled={Boolean(deletingKey)}
                >
                  <Text style={styles.editButtonText}>Edit</Text>
                </Pressable>

                <Pressable
                  style={styles.deleteButton}
                  onPress={() => handleDeleteProduct(product)}
                  disabled={Boolean(deletingKey)}
                >
                  {isDeleting ? (
                    <ActivityIndicator size="small" color="#A52D4E" />
                  ) : (
                    <Text style={styles.deleteButtonText}>Hapus</Text>
                  )}
                </Pressable>
              </View>
            </View>
          );
        })}

      {!loading &&
        activeTab === "branches" &&
        branches.map((branch) => {
          const isDeleting = deletingKey === `branch-${branch.id}`;

          return (
            <View key={branch.id} style={styles.card}>
              <Text style={styles.cardTitle}>{branch.name}</Text>
              <Text style={styles.branchAddress}>{branch.address}</Text>
              <Text style={styles.branchCoords}>
                Lat: {branch.latitude.toFixed(5)} | Lng:{" "}
                {branch.longitude.toFixed(5)}
              </Text>

              <View style={styles.cardActions}>
                <Pressable
                  style={styles.editButton}
                  onPress={() =>
                    router.push(`/seller/branch-form?id=${branch.id}`)
                  }
                  disabled={Boolean(deletingKey)}
                >
                  <Text style={styles.editButtonText}>Edit</Text>
                </Pressable>

                <Pressable
                  style={styles.deleteButton}
                  onPress={() => handleDeleteBranch(branch)}
                  disabled={Boolean(deletingKey)}
                >
                  {isDeleting ? (
                    <ActivityIndicator size="small" color="#A52D4E" />
                  ) : (
                    <Text style={styles.deleteButtonText}>Hapus</Text>
                  )}
                </Pressable>
              </View>
            </View>
          );
        })}

      {activeTab === "broadcast" && (
        <View style={styles.broadcastCard}>
          <Text style={styles.broadcastTitle}>🔔 Kirim Broadcast</Text>
          <Text style={styles.broadcastDescription}>
            Kirim notifikasi promo, informasi produk baru, atau pengumuman
            kepada pengguna Bloomify yang sudah mengaktifkan notifikasi.
          </Text>

          <Text style={styles.inputLabel}>Judul Notifikasi</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Promo Spesial Bloomify!"
            placeholderTextColor="#A98A99"
            value={broadcastTitle}
            onChangeText={setBroadcastTitle}
            maxLength={100}
          />
          <Text style={styles.characterCount}>
            {broadcastTitle.length}/100 karakter
          </Text>

          <Text style={styles.inputLabel}>Isi Notifikasi</Text>
          <TextInput
            style={[styles.input, styles.messageInput]}
            placeholder="Tulis informasi atau promo yang ingin disampaikan..."
            placeholderTextColor="#A98A99"
            value={broadcastBody}
            onChangeText={setBroadcastBody}
            multiline
            textAlignVertical="top"
            maxLength={1000}
          />
          <Text style={styles.characterCount}>
            {broadcastBody.length}/1000 karakter
          </Text>

          <Pressable
            style={[
              styles.sendButton,
              sendingBroadcast && styles.sendButtonDisabled,
            ]}
            onPress={handleSendBroadcast}
            disabled={sendingBroadcast}
          >
            {sendingBroadcast ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.sendButtonText}>
                🔔 Kirim Notifikasi
              </Text>
            )}
          </Pressable>

          <Text style={styles.broadcastNote}>
            Notifikasi dikirim ke semua Expo Push Token yang tersimpan di
            database Bloomify.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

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
    marginBottom: 18,
    lineHeight: 20,
  },
  tabRow: {
    flexDirection: "row",
    gap: 7,
    marginBottom: 14,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 12,
    backgroundColor: "#F5E7EE",
    alignItems: "center",
  },
  tabButtonActive: {
    backgroundColor: "#B95F85",
  },
  tabText: {
    color: "#8C4765",
    fontWeight: "bold",
    fontSize: 12,
  },
  tabTextActive: {
    color: "#FFFFFF",
  },
  addButton: {
    backgroundColor: "#8D4968",
    paddingVertical: 14,
    borderRadius: 13,
    alignItems: "center",
    marginBottom: 18,
  },
  addButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 15,
  },
  errorText: {
    color: "#A52D4E",
    textAlign: "center",
    marginTop: 15,
  },
  emptyText: {
    color: "#927583",
    textAlign: "center",
    marginTop: 24,
    lineHeight: 21,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#F3E2EA",
  },
  productRow: {
    flexDirection: "row",
    gap: 12,
  },
  productImage: {
    width: 78,
    height: 78,
    borderRadius: 12,
    backgroundColor: "#F6EAF0",
  },
  placeholderImage: {
    width: 78,
    height: 78,
    borderRadius: 12,
    backgroundColor: "#F6EAF0",
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderEmoji: {
    fontSize: 28,
  },
  cardInfo: {
    flex: 1,
    justifyContent: "center",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#603B4E",
  },
  cardCategory: {
    color: "#A17F90",
    fontSize: 12,
    marginTop: 3,
  },
  cardPrice: {
    color: "#B4517B",
    fontWeight: "bold",
    marginTop: 5,
  },
  branchAddress: {
    color: "#806879",
    marginTop: 6,
    lineHeight: 20,
  },
  branchCoords: {
    color: "#A17F90",
    fontSize: 12,
    marginTop: 5,
  },
  cardActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  editButton: {
    flex: 1,
    backgroundColor: "#F5E7EE",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  editButtonText: {
    color: "#8C4765",
    fontWeight: "bold",
  },
  deleteButton: {
    flex: 1,
    backgroundColor: "#FCE8EE",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  deleteButtonText: {
    color: "#A52D4E",
    fontWeight: "bold",
  },
  broadcastCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#F3E2EA",
    marginBottom: 20,
  },
  broadcastTitle: {
    fontSize: 19,
    fontWeight: "bold",
    color: "#87435F",
  },
  broadcastDescription: {
    color: "#927583",
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 20,
  },
  inputLabel: {
    color: "#603B4E",
    fontWeight: "bold",
    marginBottom: 8,
    marginTop: 10,
  },
  input: {
    backgroundColor: "#FFF9FC",
    borderWidth: 1,
    borderColor: "#F0D5E1",
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 12,
    color: "#603B4E",
    fontSize: 14,
  },
  messageInput: {
    minHeight: 120,
  },
  characterCount: {
    textAlign: "right",
    color: "#A17F90",
    fontSize: 11,
    marginTop: 5,
  },
  sendButton: {
    backgroundColor: "#B95F85",
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 20,
  },
  sendButtonDisabled: {
    opacity: 0.6,
  },
  sendButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 15,
  },
  broadcastNote: {
    color: "#A17F90",
    fontSize: 11,
    lineHeight: 17,
    textAlign: "center",
    marginTop: 12,
  },
});
