"use client";

import * as React from "react";
import { toast } from "sonner";

export interface CartItem {
  packageId: string;
  productId: string | null;
  productSlug: string | null;
  productName: string;
  packageName: string;
  packageType: string;
  priceIdr: number;
  isPriceVisible: boolean;
  quantity: number;
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  addItem: (item: Omit<CartItem, "quantity">) => void;
  removeItem: (packageId: string) => void;
  updateQuantity: (packageId: string, quantity: number) => void;
  clearCart: () => void;
  totalCount: number;
  subtotalIdr: number;
  hasCustomQuote: boolean;
}

const CartContext = React.createContext<CartContextValue | undefined>(undefined);
const STORAGE_KEY = "educatech-cart-v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = React.useState(false);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // ignore corrupted cart
    } finally {
      setHydrated(true);
    }
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items, hydrated]);

  const addItem = React.useCallback((incoming: Omit<CartItem, "quantity">) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.packageId === incoming.packageId);
      if (existing) {
        return prev.map((i) =>
          i.packageId === incoming.packageId
            ? { ...i, quantity: Math.min(20, i.quantity + 1) }
            : i
        );
      }
      return [...prev, { ...incoming, quantity: 1 }];
    });
    toast.success(`Ditambahkan ke pesanan`, {
      description: incoming.packageName,
    });
    setIsOpen(true);
  }, []);

  const removeItem = React.useCallback((packageId: string) => {
    setItems((prev) => prev.filter((i) => i.packageId !== packageId));
  }, []);

  const updateQuantity = React.useCallback((packageId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i.packageId !== packageId));
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.packageId === packageId ? { ...i, quantity: Math.min(20, quantity) } : i))
    );
  }, []);

  const clearCart = React.useCallback(() => {
    setItems([]);
  }, []);

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotalIdr = items.reduce(
    (sum, i) => sum + (i.isPriceVisible && i.priceIdr > 0 ? i.priceIdr * i.quantity : 0),
    0
  );
  const hasCustomQuote = items.some((i) => !i.isPriceVisible || i.priceIdr <= 0);

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        setIsOpen,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        totalCount,
        subtotalIdr,
        hasCustomQuote,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = React.useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
