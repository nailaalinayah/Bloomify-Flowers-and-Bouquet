// NIM: 202410370110011

// 1. Imports
import type { Flower } from "../data/flowers";
import { resolveProductImageUrl } from "./storageService";
import { supabase } from "./supabase";

// 2. Types
type ProductRow = {
  id: string;
  seller_id: string | null;
  name: string;
  category: string;
  price: number | string;
  description: string | null;
  image: string | null;
  stock: number;
  is_available: boolean;
};

const PRODUCT_SELECT_COLUMNS =
  "id,seller_id,name,category,price,description,image,stock,is_available";

function logProductImage(message: string, details: Record<string, unknown>) {
  if (__DEV__) {
    console.info(`[Bloomify image] ${message}`, details);
  }
}

function safeImageUrlForLog(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (normalized.startsWith("data:")) return "data:[redacted]";
  if (normalized.startsWith("file://")) return "file://[local-image]";
  if (normalized.startsWith("content://")) return "content://[local-image]";
  if (normalized.startsWith("ph://")) return "ph://[local-image]";
  if (normalized.startsWith("blob:")) return "blob:[local-image]";

  return value
    .replace(/\/\/[^/@]+@/, "//[redacted]@")
    .split(/[?#]/, 1)[0];
}

export type ProductPayload = {
  name: string;
  category: string;
  price: number;
  description: string;
  image: string;
  stock: number;
  is_available: boolean;
};

// 3. Mapper Helper
function mapRowToFlower(row: ProductRow): Flower {
  const image = row.image ? resolveProductImageUrl(row.image) : "";

  if (!row.image) {
    logProductImage("product has no image", { productId: row.id });
  }

  logProductImage("mapped product image", {
    productId: row.id,
    databaseImage: row.image ? safeImageUrlForLog(row.image) : row.image,
    image: image ? safeImageUrlForLog(image) : image,
  });

  return {
    id: row.id,
    seller_id: row.seller_id,
    name: row.name,
    category: row.category,
    price: Number(row.price),
    description: row.description ?? "",
    image,
    stock: row.stock,
    is_available: row.is_available,
  };
}

function requireImageUrl(image: string): string {
  const value = image.trim();
  if (!value) {
    throw new Error("URL foto produk wajib diisi.");
  }
  if (!/^https?:\/\//i.test(value)) {
    throw new Error("URL foto produk harus berupa URL HTTP(S) yang valid.");
  }
  return value;
}

function requireClient() {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }
  return supabase;
}

// 4. Read Queries (Buyer & Seller)
export async function getFlowers(): Promise<Flower[]> {
  const client = requireClient();
  const { data, error } = await client
    .from("products")
    .select(PRODUCT_SELECT_COLUMNS)
    .eq("is_available", true)
    .gt("stock", 0)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat produk: ${error.message}`);
  }

  return ((data ?? []) as ProductRow[]).map(mapRowToFlower);
}

export async function getSellerFlowers(sellerId: string): Promise<Flower[]> {
  const client = requireClient();
  const { data, error } = await client
    .from("products")
    .select(PRODUCT_SELECT_COLUMNS)
    .eq("seller_id", sellerId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat produk seller: ${error.message}`);
  }

  return ((data ?? []) as ProductRow[]).map(mapRowToFlower);
}

export async function getFlowerById(id: string): Promise<Flower> {
  if (!id) {
    throw new Error("ID produk tidak valid.");
  }

  const client = requireClient();
  const { data, error } = await client
    .from("products")
    .select(PRODUCT_SELECT_COLUMNS)
    .eq("id", id)
    .single();

  if (error?.code === "PGRST116") {
    throw new Error("Produk tidak ditemukan.");
  }
  if (error) {
    throw new Error(`Gagal memuat produk: ${error.message}`);
  }
  if (!data) {
    throw new Error("Produk tidak ditemukan.");
  }

  return mapRowToFlower(data as ProductRow);
}

// 5. Write Mutations (Seller CRUD)
export async function createProduct(
  payload: ProductPayload,
  sellerId: string,
): Promise<Flower> {
  const client = requireClient();
  const image = requireImageUrl(payload.image);
  logProductImage("saving image for new product", {
    image: safeImageUrlForLog(image),
  });

  const { data, error } = await client
    .from("products")
    .insert({
      seller_id: sellerId,
      name: payload.name.trim(),
      category: payload.category.trim(),
      price: payload.price,
      description: payload.description.trim(),
      image,
      stock: payload.stock,
      is_available: payload.is_available,
    })
    .select(PRODUCT_SELECT_COLUMNS)
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Gagal menambahkan produk.");
  }

  logProductImage("database returned image for new product", {
    productId: data.id,
    image: data.image ? safeImageUrlForLog(data.image) : data.image,
  });
  return mapRowToFlower(data as ProductRow);
}

export async function updateProduct(
  id: string,
  payload: ProductPayload,
  sellerId: string,
): Promise<Flower> {
  const client = requireClient();
  const image = requireImageUrl(payload.image);
  logProductImage("saving image for product update", {
    productId: id,
    image: safeImageUrlForLog(image),
  });

  const { data, error } = await client
    .from("products")
    .update({
      name: payload.name.trim(),
      category: payload.category.trim(),
      price: payload.price,
      description: payload.description.trim(),
      image,
      stock: payload.stock,
      is_available: payload.is_available,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("seller_id", sellerId)
    .select(PRODUCT_SELECT_COLUMNS)
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Gagal memperbarui produk.");
  }

  logProductImage("database returned image for updated product", {
    productId: data.id,
    image: data.image ? safeImageUrlForLog(data.image) : data.image,
  });
  return mapRowToFlower(data as ProductRow);
}

export async function deleteProduct(id: string, sellerId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from("products")
    .delete()
    .eq("id", id)
    .eq("seller_id", sellerId);

  if (error) {
    throw new Error(`Gagal menghapus produk: ${error.message}`);
  }
}
