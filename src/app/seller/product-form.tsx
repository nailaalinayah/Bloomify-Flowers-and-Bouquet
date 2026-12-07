// 1. Imports
import * as ImagePicker from "expo-image-picker";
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
import { CameraCaptureModal } from "../../components/CameraCaptureModal";
import { ProductImage } from "../../components/ProductImage";
import { useAuth } from "../../context/AuthContext";
import { useShop } from "../../context/ShopContext";
import { PRODUCT_CATEGORIES } from "../../data/flowers";
import {
  createProduct,
  getFlowerById,
  updateProduct,
} from "../../services/flowerService";
import { uploadProductPhoto } from "../../services/storageService";

// 2. Seller Product Form Screen
export default function ProductFormScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const productId = Array.isArray(params.id) ? params.id[0] : params.id;
  const isEditing = Boolean(productId);

  const { session } = useAuth();
  const { refreshProducts } = useShop();

  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(PRODUCT_CATEGORIES[0]);
  const [priceText, setPriceText] = useState("");
  const [description, setDescription] = useState("");
  const [photoUri, setPhotoUri] = useState("");
  const [stockText, setStockText] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // 3. Load Initial Product (Edit Mode)
  useEffect(() => {
    const loadFormData = async () => {
      if (!session?.user) return;
      setLoadingInitial(true);
      setError("");

      try {
        if (isEditing && productId) {
          const existing = await getFlowerById(productId);
          if (existing.seller_id !== session.user.id) {
            throw new Error("Anda tidak memiliki izin mengedit produk ini.");
          }
          setName(existing.name);
          setCategory(existing.category);
          setPriceText(String(existing.price));
          setDescription(existing.description);
          setPhotoUri(existing.image);
          setStockText(String(existing.stock));
          setIsAvailable(existing.is_available);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Gagal memuat data produk.",
        );
      } finally {
        setLoadingInitial(false);
      }
    };

    loadFormData();
  }, [isEditing, productId, session?.user]);

  // 4. Image Picker Handler (Galeri)
  const handlePickFromGallery = async () => {
    if (submitting) return;
    setError("");

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Izin Galeri Ditolak",
          "Izinkan akses galeri foto untuk memilih gambar produk.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch (err) {
      Alert.alert(
        "Gagal memilih foto",
        err instanceof Error ? err.message : "Tidak dapat membuka galeri.",
      );
    }
  };

  // 5. Save Handler (Upload ke Supabase Storage -> Simpan ke Tabel Products)
  const handleSubmit = async () => {
    if (submitting || !session?.user) return;
    setError("");

    const normalizedPrice = priceText.trim().replace(",", ".");
    const parsedPrice = Number(normalizedPrice);
    const parsedStock = Number(stockText);
    if (!name.trim()) {
      setError("Nama produk wajib diisi.");
      return;
    }
    if (!category.trim()) {
      setError("Kategori produk wajib dipilih.");
      return;
    }
    if (
      !/^\d+(?:\.\d{1,2})?$/.test(normalizedPrice) ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice <= 0
    ) {
      setError("Harga produk harus lebih dari 0.");
      return;
    }
    if (
      !/^\d+$/.test(stockText.trim()) ||
      !Number.isSafeInteger(parsedStock) ||
      parsedStock < 0
    ) {
      setError("Stok produk harus berupa bilangan bulat minimal 0.");
      return;
    }
    if (!photoUri.trim()) {
      setError("Pilih atau ambil foto produk terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const publicImageUrl = await uploadProductPhoto(
        photoUri,
        session.user.id,
      );

      const payload = {
        name: name.trim(),
        category: category.trim(),
        price: parsedPrice,
        description: description.trim(),
        image: publicImageUrl,
        stock: parsedStock,
        is_available: isAvailable,
      };

      if (isEditing && productId) {
        await updateProduct(productId, payload, session.user.id);
      } else {
        await createProduct(payload, session.user.id);
      }

      await refreshProducts();
      Alert.alert(
        "Berhasil",
        isEditing
          ? "Produk berhasil diperbarui."
          : "Produk baru berhasil ditambahkan.",
      );
      router.back();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan produk.",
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
        {isEditing ? "Edit Produk Buket 🌷" : "Tambah Produk Buket 🌷"}
      </Text>

      <Text style={styles.label}>Foto Produk</Text>
      <ProductImage
        imageUrl={photoUri}
        productId={productId ?? "new-product"}
        imageStyle={styles.previewImage}
        fallbackStyle={styles.previewPlaceholder}
        fallbackContent={
          <Text style={styles.previewPlaceholderText}>
            {photoUri
              ? "Foto tidak dapat dimuat"
              : "Belum ada foto produk dipilih"}
          </Text>
        }
      />

      <View style={styles.photoButtonRow}>
        <Pressable
          style={styles.photoButton}
          onPress={() => setCameraOpen(true)}
          disabled={submitting}
        >
          <Text style={styles.photoButtonText}>📷 Ambil Foto</Text>
        </Pressable>

        <Pressable
          style={styles.photoButton}
          onPress={handlePickFromGallery}
          disabled={submitting}
        >
          <Text style={styles.photoButtonText}>🖼️ Pilih Galeri</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Nama Buket</Text>
      <TextInput
        style={styles.input}
        placeholder="Contoh: Rose Romantic Bouquet"
        placeholderTextColor="#A98A99"
        value={name}
        onChangeText={setName}
        editable={!submitting}
      />

      <Text style={styles.label}>Kategori</Text>
      <View style={styles.chipRow}>
        {PRODUCT_CATEGORIES.map((item) => (
          <Pressable
            key={item}
            style={[styles.chip, category === item && styles.chipActive]}
            onPress={() => setCategory(item)}
            disabled={submitting}
          >
            <Text
              style={[
                styles.chipText,
                category === item && styles.chipTextActive,
              ]}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Harga (Rp)</Text>
      <TextInput
        style={styles.input}
        placeholder="Contoh: 150000 atau 150000.50"
        placeholderTextColor="#A98A99"
        value={priceText}
        onChangeText={setPriceText}
        keyboardType="decimal-pad"
        editable={!submitting}
      />

      <Text style={styles.label}>Stok</Text>
      <TextInput
        style={styles.input}
        placeholder="Masukkan jumlah stok"
        placeholderTextColor="#A98A99"
        value={stockText}
        onChangeText={setStockText}
        keyboardType="number-pad"
        editable={!submitting}
      />

      <Text style={styles.label}>Ketersediaan</Text>
      <Pressable
        style={[styles.chip, isAvailable && styles.chipActive]}
        onPress={() => setIsAvailable((current) => !current)}
        disabled={submitting}
      >
        <Text
          style={[styles.chipText, isAvailable && styles.chipTextActive]}
        >
          {isAvailable ? "Tersedia untuk pembeli" : "Tidak tersedia"}
        </Text>
      </Pressable>

      <Text style={styles.label}>Deskripsi</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Jelaskan detail bunga dan momen yang cocok..."
        placeholderTextColor="#A98A99"
        value={description}
        onChangeText={setDescription}
        multiline
        textAlignVertical="top"
        editable={!submitting}
      />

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
            {isEditing ? "Simpan Perubahan" : "Simpan Produk"}
          </Text>
        )}
      </Pressable>

      <CameraCaptureModal
        visible={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(uri) => setPhotoUri(uri)}
      />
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
  previewImage: {
    width: "100%",
    height: 210,
    borderRadius: 15,
    backgroundColor: "#F6EAF0",
  },
  previewPlaceholder: {
    width: "100%",
    height: 170,
    borderRadius: 15,
    backgroundColor: "#F6EAF0",
    borderWidth: 1,
    borderColor: "#E8C8D7",
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
  },
  previewPlaceholderText: {
    color: "#927583",
  },
  photoButtonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
  },
  photoButton: {
    flex: 1,
    backgroundColor: "#F5E7EE",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  photoButtonText: {
    color: "#8C4765",
    fontWeight: "bold",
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
    minHeight: 96,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    backgroundColor: "#F5E7EE",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
  },
  chipActive: {
    backgroundColor: "#B95F85",
  },
  chipText: {
    color: "#8D5870",
    fontSize: 13,
  },
  chipTextActive: {
    color: "#FFFFFF",
    fontWeight: "bold",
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
    marginTop: 20,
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
