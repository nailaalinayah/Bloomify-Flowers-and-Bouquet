// 1. Imports
import { router } from "expo-router";
import { useState } from "react";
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
import { ProductImage } from "../components/ProductImage";
import { useAuth } from "../context/AuthContext";
import { useShop } from "../context/ShopContext";
import { formatRupiah, PRODUCT_CATEGORIES } from "../data/flowers";

// 2. Constants
const categories = ["Semua", ...PRODUCT_CATEGORIES];

// 3. Home Screen Component
export default function HomeScreen() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua");
  const [signingOut, setSigningOut] = useState(false);

  const {
    flowers,
    loadingProducts,
    productsError,
    refreshProducts,
    favorites,
    toggleFavorite,
    cart,
  } = useShop();
  const { signOut, isSeller, role } = useAuth();

  // 4. Handlers
  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } catch (signOutError) {
      Alert.alert(
        "Gagal keluar",
        signOutError instanceof Error
          ? signOutError.message
          : "Silakan coba lagi.",
      );
    } finally {
      setSigningOut(false);
    }
  };

  const filteredFlowers = flowers.filter((flower) => {
    const matchSearch = flower.name
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchCategory = category === "Semua" || flower.category === category;

    return matchSearch && matchCategory;
  });

  // 5. Render UI
  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.logo}>Bloomify 🌷</Text>
          <Text style={styles.subtitle}>
            Flowers for every moment ({role === "seller" ? "Seller" : "Buyer"})
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            style={styles.topButton}
            onPress={() => router.push("/cart")}
          >
            <Text style={styles.topButtonText}>🛒 {cart.length}</Text>
          </Pressable>
          <Pressable
            style={styles.signOutButton}
            onPress={handleSignOut}
            disabled={signingOut}
          >
            {signingOut ? (
              <ActivityIndicator size="small" color="#984B6E" />
            ) : (
              <Text style={styles.signOutText}>Keluar</Text>
            )}
          </Pressable>
        </View>
      </View>

      <View style={styles.hero}>
        <Text style={styles.heroTitle}>Bunga indah,</Text>
        <Text style={styles.heroTitle}>untuk cerita indahmu.</Text>
        <Text style={styles.heroText}>
          Temukan buket favoritmu dan cabang Bloomify terdekat.
        </Text>
      </View>

      {isSeller && (
        <Pressable
          style={styles.sellerBanner}
          onPress={() => router.push("/seller")}
        >
          <View style={styles.sellerBannerTextWrap}>
            <Text style={styles.sellerBannerTitle}>🏪 Dashboard Seller</Text>
            <Text style={styles.sellerBannerSub}>
              Kelola produk buket dan cabang toko Anda
            </Text>
          </View>
          <Text style={styles.sellerBannerArrow}>Buka →</Text>
        </Pressable>
      )}

      <TextInput
        style={styles.search}
        placeholder="Cari buket bunga..."
        placeholderTextColor="#A98A99"
        value={search}
        onChangeText={setSearch}
      />

      <View style={styles.quickLinks}>
        <Pressable
          style={styles.quickButton}
          onPress={() => router.push("/favorites")}
        >
          <Text style={styles.quickText}>♡ Favorit ({favorites.length})</Text>
        </Pressable>

        <Pressable
          style={styles.quickButton}
          onPress={() => router.push("/cart")}
        >
          <Text style={styles.quickText}>🛒 Keranjang</Text>
        </Pressable>
      </View>

      <View style={styles.quickLinks}>
        <Pressable
          style={styles.branchQuickButton}
          onPress={() => router.push("/branches")}
        >
          <Text style={styles.quickText}>📍 Cabang Terdekat</Text>
        </Pressable>

        <Pressable
          style={styles.branchQuickButton}
          onPress={() => router.push("/map")}
        >
          <Text style={styles.quickText}>🗺️ Peta Cabang</Text>
        </Pressable>
      </View>

      <Pressable
        style={styles.notificationQuickButton}
        onPress={() => router.push("/notifications")}
      >
        <Text style={styles.quickText}>🔔 Notifikasi & Pengingat Promo</Text>
      </Pressable>

      <Text style={styles.sectionTitle}>Kategori</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoryList}
      >
        {categories.map((item) => (
          <Pressable
            key={item}
            style={[
              styles.categoryButton,
              category === item && styles.categoryActive,
            ]}
            onPress={() => setCategory(item)}
          >
            <Text
              style={[
                styles.categoryText,
                category === item && styles.categoryTextActive,
              ]}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Pilihan Buket</Text>
        <Pressable onPress={refreshProducts} disabled={loadingProducts}>
          <Text style={styles.refreshText}>
            {loadingProducts ? "Memuat..." : "↻ Segarkan"}
          </Text>
        </Pressable>
      </View>

      {loadingProducts && (
        <ActivityIndicator
          size="large"
          color="#B95F85"
          style={{ marginTop: 25 }}
        />
      )}

      {productsError !== "" && (
        <Text style={styles.emptyText}>{productsError}</Text>
      )}

      <View style={styles.productList}>
        {filteredFlowers.map((flower) => (
          <View key={flower.id} style={styles.card}>
            <Pressable onPress={() => router.push(`/product/${flower.id}`)}>
              <ProductImage
                imageUrl={flower.image}
                productId={flower.id}
                imageStyle={styles.productImage}
                fallbackStyle={styles.placeholderImage}
                fallbackContent={
                  <Text style={styles.placeholderEmoji}>💐</Text>
                }
              />
              <View style={styles.productInfo}>
                <Text style={styles.productName}>{flower.name}</Text>
                <Text style={styles.productCategory}>{flower.category}</Text>
                <Text style={styles.price}>{formatRupiah(flower.price)}</Text>
              </View>
            </Pressable>

            <View style={styles.cardButtons}>
              <Pressable
                style={styles.favoriteButton}
                onPress={() => toggleFavorite(flower.id)}
              >
                <Text style={styles.favoriteText}>
                  {favorites.includes(flower.id) ? "♥" : "♡"}
                </Text>
              </Pressable>

              <Pressable
                style={styles.detailButton}
                onPress={() => router.push(`/product/${flower.id}`)}
              >
                <Text style={styles.detailButtonText}>Lihat Detail</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>

      {!loadingProducts && !productsError && filteredFlowers.length === 0 && (
        <Text style={styles.emptyText}>
          Belum ada buket yang sesuai.{" "}
          {isSeller
            ? "Tambahkan produk dari Dashboard Seller."
            : "Coba kata kunci lain atau tunggu seller menambah produk."}
        </Text>
      )}

      <Text style={styles.footer}>Bloomify — made with love 🌸</Text>
    </ScrollView>
  );
}

// 6. Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF9FC",
    paddingHorizontal: 18,
  },
  header: {
    paddingTop: 20,
    paddingBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  logo: {
    fontSize: 27,
    fontWeight: "bold",
    color: "#A34E73",
  },
  subtitle: {
    color: "#927583",
    marginTop: 3,
  },
  topButton: {
    backgroundColor: "#F9DFEA",
    padding: 12,
    borderRadius: 15,
  },
  topButtonText: {
    color: "#914769",
    fontWeight: "bold",
  },
  headerActions: {
    alignItems: "flex-end",
    gap: 8,
  },
  signOutButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  signOutText: {
    color: "#984B6E",
    fontSize: 12,
    fontWeight: "600",
  },
  hero: {
    backgroundColor: "#F8DDE9",
    borderRadius: 22,
    padding: 22,
    marginBottom: 14,
  },
  heroTitle: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#884260",
  },
  heroText: {
    marginTop: 10,
    color: "#815D6D",
  },
  sellerBanner: {
    backgroundColor: "#B95F85",
    borderRadius: 16,
    padding: 15,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sellerBannerTextWrap: {
    flex: 1,
    paddingRight: 10,
  },
  sellerBannerTitle: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 15,
  },
  sellerBannerSub: {
    color: "#FCE8F1",
    fontSize: 12,
    marginTop: 3,
  },
  sellerBannerArrow: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 14,
  },
  search: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F0D5E1",
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 13,
    marginBottom: 12,
    color: "#633D50",
  },
  quickLinks: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  quickButton: {
    flex: 1,
    backgroundColor: "#F5E7EE",
    padding: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  branchQuickButton: {
    flex: 1,
    backgroundColor: "#F9DFEA",
    padding: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  notificationQuickButton: {
    backgroundColor: "#F5E7EE",
    padding: 12,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 16,
  },
  quickText: {
    color: "#8C4765",
    fontWeight: "600",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  refreshText: {
    color: "#984B6E",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "bold",
    color: "#87435F",
    marginBottom: 12,
  },
  categoryList: {
    marginBottom: 20,
  },
  categoryButton: {
    backgroundColor: "#F5E7EE",
    paddingHorizontal: 17,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 8,
  },
  categoryActive: {
    backgroundColor: "#B95F85",
  },
  categoryText: {
    color: "#8D5870",
  },
  categoryTextActive: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  productList: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 14,
  },
  card: {
    width: "48%",
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#F3E2EA",
    paddingBottom: 10,
  },
  productImage: {
    width: "100%",
    height: 135,
    backgroundColor: "#F6EAF0",
  },
  placeholderImage: {
    width: "100%",
    height: 135,
    backgroundColor: "#F6EAF0",
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderEmoji: {
    fontSize: 38,
  },
  productInfo: {
    paddingHorizontal: 10,
    paddingTop: 10,
  },
  productName: {
    color: "#603B4E",
    fontWeight: "bold",
    fontSize: 14,
  },
  productCategory: {
    color: "#A17F90",
    fontSize: 12,
    marginTop: 4,
  },
  price: {
    color: "#B4517B",
    fontWeight: "bold",
    marginTop: 7,
  },
  cardButtons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    marginTop: 10,
  },
  favoriteButton: {
    backgroundColor: "#F9E8F0",
    borderRadius: 9,
    padding: 8,
  },
  favoriteText: {
    color: "#B4517B",
    fontSize: 17,
  },
  detailButton: {
    flex: 1,
    backgroundColor: "#B95F85",
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: "center",
  },
  detailButtonText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "bold",
  },
  emptyText: {
    color: "#927583",
    textAlign: "center",
    marginTop: 25,
    lineHeight: 20,
  },
  footer: {
    textAlign: "center",
    color: "#A17F90",
    paddingVertical: 28,
  },
});
