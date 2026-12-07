// NIM: 202410370110011

// 1. Imports
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Flower } from "../data/flowers";
import { getFlowers } from "../services/flowerService";
import { useAuth } from "./AuthContext";

// 2. Types
type CartItem = {
  flowerId: string;
  quantity: number;
};

type ShopContextType = {
  flowers: Flower[];
  loadingProducts: boolean;
  productsError: string;
  refreshProducts: () => Promise<void>;
  favorites: string[];
  cart: CartItem[];
  toggleFavorite: (id: string) => void;
  addToCart: (id: string, quantity?: number) => void;
  updateQuantity: (id: string, quantity: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
};

const ShopContext = createContext<ShopContextType | undefined>(undefined);

// 3. ShopProvider Component
export function ShopProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [flowers, setFlowers] = useState<Flower[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productsError, setProductsError] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);

  const refreshProducts = useCallback(async () => {
    if (!session) {
      setFlowers([]);
      setProductsError("");
      setLoadingProducts(false);
      return;
    }

    setLoadingProducts(true);
    setProductsError("");
    try {
      const data = await getFlowers();
      setFlowers(data);
    } catch (err) {
      setProductsError(
        err instanceof Error ? err.message : "Gagal memuat data produk.",
      );
    } finally {
      setLoadingProducts(false);
    }
  }, [session]);

  useEffect(() => {
    if (!session) {
      return;
    }

    let active = true;
    getFlowers()
      .then((data) => {
        if (active) {
          setFlowers(data);
          setProductsError("");
        }
      })
      .catch((err) => {
        if (active) {
          setProductsError(
            err instanceof Error ? err.message : "Gagal memuat data produk.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, [session]);

  // 4. Favorites & Cart Handlers
  const toggleFavorite = (id: string) => {
    setFavorites((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  };

  const addToCart = (id: string, quantity = 1) => {
    setCart((previous) => {
      const existing = previous.find((item) => item.flowerId === id);

      if (existing) {
        return previous.map((item) =>
          item.flowerId === id
            ? { ...item, quantity: item.quantity + quantity }
            : item,
        );
      }

      return [...previous, { flowerId: id, quantity }];
    });
  };

  const updateQuantity = (id: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((previous) => previous.filter((item) => item.flowerId !== id));
      return;
    }

    setCart((previous) =>
      previous.map((item) =>
        item.flowerId === id ? { ...item, quantity } : item,
      ),
    );
  };

  const removeFromCart = (id: string) => {
    setCart((previous) => previous.filter((item) => item.flowerId !== id));
  };

  const clearCart = () => setCart([]);

  return (
    <ShopContext.Provider
      value={{
        flowers: session ? flowers : [],
        loadingProducts,
        productsError,
        refreshProducts,
        favorites,
        cart,
        toggleFavorite,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}

// 5. Custom Hook
export function useShop() {
  const context = useContext(ShopContext);

  if (!context) {
    throw new Error("useShop harus digunakan di dalam ShopProvider");
  }

  return context;
}
