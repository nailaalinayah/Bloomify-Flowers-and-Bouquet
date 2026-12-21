import type { Branch } from "../data/flowers";
import { supabase } from "./supabase";

// Types
export type BranchPayload = {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
};

export type ActiveBranch = {
  id: number;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  maps_url: string | null;
  is_active: boolean;
};

// Supabase Client
function requireClient() {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  return supabase;
}

// Normalize Branch Coordinates
function normalizeBranch(row: any): Branch {
  if (
    row.latitude === null ||
    row.latitude === undefined ||
    row.longitude === null ||
    row.longitude === undefined
  ) {
    throw new Error(
      `Koordinat cabang ${row.name} belum lengkap di database.`,
    );
  }

  const latitude = Number(row.latitude);
  const longitude = Number(row.longitude);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error(
      `Koordinat cabang ${row.name} tidak valid.`,
    );
  }

  return {
    ...row,
    latitude,
    longitude,
  } as Branch;
}

// READ: Get All Branches
export async function getBranches(): Promise<Branch[]> {
  const client = requireClient();

  const { data, error } = await client
    .from("branches")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(
      `Gagal memuat daftar cabang: ${error.message}`,
    );
  }

  return (data ?? []).map(normalizeBranch);
}

// READ: Get Active Branches
export async function getActiveBranches(): Promise<ActiveBranch[]> {
  const client = requireClient();

  const { data, error } = await client
    .from("branches")
    .select("id, name, address, latitude, longitude, maps_url, is_active")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(
      `Gagal memuat peta cabang: ${error.message}`,
    );
  }

  return (data ?? []).map((row) => ({
    ...row,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
  })) as ActiveBranch[];
}

// READ: Get Seller Branches
export async function getSellerBranches(
  userId: string,
): Promise<Branch[]> {
  const client = requireClient();

  const { data, error } = await client
    .from("branches")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(
      `Gagal memuat cabang seller: ${error.message}`,
    );
  }

  return (data ?? []).map(normalizeBranch);
}

// READ: Get Branch By ID
export async function getBranchById(
  id: number,
): Promise<Branch> {
  const client = requireClient();

  const { data, error } = await client
    .from("branches")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    throw new Error("Cabang tidak ditemukan.");
  }

  return normalizeBranch(data);
}

// CREATE: Add Branch
export async function createBranch(
  payload: BranchPayload,
  userId: string,
): Promise<Branch> {
  const client = requireClient();

  const { data, error } = await client
    .from("branches")
    .insert({
      user_id: userId,
      name: payload.name.trim(),
      address: payload.address.trim(),
      latitude: payload.latitude,
      longitude: payload.longitude,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(
      error?.message ?? "Gagal menambahkan cabang.",
    );
  }

  return normalizeBranch(data);
}

// UPDATE: Edit Branch
export async function updateBranch(
  id: number,
  payload: BranchPayload,
  userId: string,
): Promise<Branch> {
  const client = requireClient();

  const { data, error } = await client
    .from("branches")
    .update({
      name: payload.name.trim(),
      address: payload.address.trim(),
      latitude: payload.latitude,
      longitude: payload.longitude,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(
      error?.message ?? "Gagal memperbarui cabang.",
    );
  }

  return normalizeBranch(data);
}

// DELETE: Remove Branch
export async function deleteBranch(
  id: number,
  userId: string,
): Promise<void> {
  const client = requireClient();

  const { error } = await client
    .from("branches")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  if (error) {
    throw new Error(
      `Gagal menghapus cabang: ${error.message}`,
    );
  }
}