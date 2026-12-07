// 1. Imports
import { supabase } from "./supabase";

// 2. Constants
export const PRODUCT_IMAGE_BUCKET = "Flower";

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

// 3. Helper to Check Local File URI
export function isLocalImageUri(uri: string): boolean {
  const normalized = uri.trim().toLowerCase();
  return (
    normalized.startsWith("file://") ||
    normalized.startsWith("content://") ||
    normalized.startsWith("ph://") ||
    normalized.startsWith("blob:") ||
    normalized.startsWith("data:")
  );
}

function getPublicImageUrl(storagePath: string): string {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  const normalizedPath = storagePath
    .trim()
    .replace(/^\/+/, "")
    .replace(new RegExp(`^${PRODUCT_IMAGE_BUCKET}/`), "");
  if (!normalizedPath) {
    throw new Error("Path foto di Supabase Storage tidak valid.");
  }

  const publicUrl = supabase.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .getPublicUrl(normalizedPath).data.publicUrl;

  if (!/^https?:\/\//i.test(publicUrl)) {
    throw new Error("Supabase tidak menghasilkan public URL foto yang valid.");
  }

  return publicUrl;
}

export function resolveProductImageUrl(image: string): string {
  const value = image.trim();
  if (!value) {
    return "";
  }
  if (/^https?:\/\//i.test(value)) {
    return value;
  }
  if (/^(data|file|content|ph|blob):/i.test(value)) {
    return value;
  }

  return getPublicImageUrl(value);
}

// 4. Upload Photo to Supabase Storage Bucket ("Flower")
export async function uploadProductPhoto(
  uri: string,
  userId: string,
): Promise<string> {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  const sourceUri = uri.trim();
  if (!sourceUri) {
    throw new Error("URI foto tidak valid.");
  }

  if (/^https?:\/\//i.test(sourceUri)) {
    logProductImage("using existing image URL", {
      imageUrl: safeImageUrlForLog(sourceUri),
    });
    return sourceUri;
  }

  if (!isLocalImageUri(sourceUri)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(sourceUri)) {
      throw new Error("Format URI foto produk tidak didukung.");
    }

    const publicUrl = resolveProductImageUrl(sourceUri);
    logProductImage("resolved existing Storage path", {
      bucket: PRODUCT_IMAGE_BUCKET,
      storagePath: sourceUri.replace(/^\/+/, ""),
      imageUrl: safeImageUrlForLog(publicUrl),
    });
    return publicUrl;
  }

  let response: Response;
  try {
    response = await fetch(sourceUri);
  } catch (error) {
    logProductImage("failed to read local image", {
      sourceUri: safeImageUrlForLog(sourceUri),
      error: error instanceof Error ? error.message : String(error),
    });
    throw new Error("Gagal membaca file foto yang dipilih.");
  }

  if (!response.ok && response.status !== 0) {
    logProductImage("failed to read local image", {
      sourceUri: safeImageUrlForLog(sourceUri),
      status: response.status,
    });
    throw new Error("Gagal membaca file foto yang dipilih.");
  }

  let arrayBuffer: ArrayBuffer;
  try {
    arrayBuffer = await response.arrayBuffer();
  } catch (error) {
    logProductImage("failed to read local image data", {
      sourceUri: safeImageUrlForLog(sourceUri),
      error: error instanceof Error ? error.message : String(error),
    });
    throw new Error("Gagal membaca data file foto yang dipilih.");
  }

  if (!arrayBuffer || arrayBuffer.byteLength === 0) {
    logProductImage("local image is empty", {
      sourceUri: safeImageUrlForLog(sourceUri),
      status: response.status,
    });
    throw new Error("File foto kosong atau tidak terbaca.");
  }

  const responseContentType = response.headers
    .get("content-type")
    ?.split(";")[0]
    .toLowerCase();
  const rawExtension = sourceUri
    .split(/[?#]/, 1)[0]
    .split(".")
    .pop()
    ?.toLowerCase();
  const contentType =
    responseContentType === "image/png" ||
    responseContentType === "image/webp" ||
    responseContentType === "image/jpeg"
      ? responseContentType
      : rawExtension === "png"
        ? "image/png"
        : rawExtension === "webp"
          ? "image/webp"
          : "image/jpeg";
  const extension =
    contentType === "image/png"
      ? "png"
      : contentType === "image/webp"
        ? "webp"
        : "jpg";

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const filePath = `${userId}/${uniqueSuffix}.${extension}`;

  let uploadedFile: { path: string } | null = null;
  let uploadError: { message: string } | null = null;
  try {
    const result = await supabase.storage
      .from(PRODUCT_IMAGE_BUCKET)
      .upload(filePath, arrayBuffer, { contentType, upsert: false });
    uploadedFile = result.data;
    uploadError = result.error;
  } catch (error) {
    logProductImage("Supabase Storage upload request failed", {
      bucket: PRODUCT_IMAGE_BUCKET,
      storagePath: filePath,
      error: error instanceof Error ? error.message : String(error),
    });
    throw new Error("Permintaan upload foto ke Supabase Storage gagal.");
  }

  if (uploadError) {
    logProductImage("Supabase Storage upload failed", {
      bucket: PRODUCT_IMAGE_BUCKET,
      storagePath: filePath,
      error: uploadError.message,
    });
    throw new Error(`Gagal mengunggah foto: ${uploadError.message}`);
  }

  if (!uploadedFile?.path) {
    logProductImage("Supabase Storage returned no uploaded path", {
      bucket: PRODUCT_IMAGE_BUCKET,
    });
    throw new Error("Supabase Storage tidak mengembalikan path foto.");
  }

  const publicUrl = getPublicImageUrl(uploadedFile.path);
  logProductImage("image uploaded successfully", {
    bucket: PRODUCT_IMAGE_BUCKET,
    storagePath: uploadedFile.path,
    byteLength: arrayBuffer.byteLength,
    contentType,
    imageUrl: safeImageUrlForLog(publicUrl),
  });

  return publicUrl;
}
