// NIM: 202410370110011

// 1. Product & Branch Interfaces
export interface Flower {
  id: string;
  seller_id: string | null;
  name: string;
  category: string;
  price: number;
  description: string;
  image: string;
  stock: number;
  is_available: boolean;
}

export interface Branch {
  id: number;
  user_id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  created_at?: string;
  updated_at?: string;
}

export interface BranchWithDistance extends Branch {
  distanceKm: number | null;
}

// 2. Formatting Helpers
export const PRODUCT_CATEGORIES = ["Mawar", "Sunflower", "Pink", "Putih"] as const;

export const formatRupiah = (amount: number) =>
  "Rp" + amount.toLocaleString("id-ID");

export function formatDistance(distanceKm: number | null): string {
  if (distanceKm === null || Number.isNaN(distanceKm)) {
    return "Jarak tidak tersedia";
  }
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

// 3. Haversine Distance Calculation
export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const earthRadiusKm = 6371;
  const toRadians = (degree: number) => (degree * Math.PI) / 180;

  const deltaLat = toRadians(lat2 - lat1);
  const deltaLon = toRadians(lon2 - lon1);

  const haversineA =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(deltaLon / 2) *
      Math.sin(deltaLon / 2);

  const centralAngle =
    2 * Math.atan2(Math.sqrt(haversineA), Math.sqrt(1 - haversineA));

  return earthRadiusKm * centralAngle;
}
