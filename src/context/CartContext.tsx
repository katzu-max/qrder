"use client";

import React, { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { CartContextType, CartItem } from "@/types/cart";
import { MenuItem } from "@/types/menu";
import { OrderMode } from "@/types/restaurant";

const STORAGE_KEY_ITEMS = "qrder_cart_items_v1";
const STORAGE_KEY_MODE = "qrder_order_mode_v1";

const noopSubscribe = () => () => {};

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Idiomatic React 19 check for client mount without triggering cascading render warnings
  const isMounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );

  const [items, setItems] = useState<CartItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const storedItems = localStorage.getItem(STORAGE_KEY_ITEMS);
      return storedItems ? JSON.parse(storedItems) : [];
    } catch {
      return [];
    }
  });

  const [orderMode, setOrderModeState] = useState<OrderMode>(() => {
    if (typeof window === "undefined") return "dine_in_table";
    try {
      const storedMode = localStorage.getItem(STORAGE_KEY_MODE) as OrderMode | null;
      if (storedMode && ["dine_in_table", "dine_in_pickup", "takeout"].includes(storedMode)) {
        return storedMode;
      }
    } catch {
      // Ignore
    }
    return "dine_in_table";
  });

  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);

  // Sync items to localStorage on change
  useEffect(() => {
    if (!isMounted) return;
    try {
      localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(items));
    } catch {
      // Ignore write errors
    }
  }, [items, isMounted]);

  // Sync mode to localStorage
  const setOrderMode = (mode: OrderMode) => {
    setOrderModeState(mode);
    try {
      localStorage.setItem(STORAGE_KEY_MODE, mode);
    } catch {
      // Ignore write errors
    }
  };

  const addItem = (menuItem: MenuItem, quantity: number = 1) => {
    if (!menuItem.isAvailable) return;
    setItems((prevItems) => {
      const existingIndex = prevItems.findIndex((item) => item.menuItem.id === menuItem.id);
      if (existingIndex > -1) {
        const updated = [...prevItems];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + quantity,
        };
        return updated;
      }
      return [...prevItems, { menuItem, quantity }];
    });
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    setItems((prevItems) => {
      if (quantity <= 0) {
        return prevItems.filter((item) => item.menuItem.id !== itemId);
      }
      return prevItems.map((item) =>
        item.menuItem.id === itemId ? { ...item, quantity } : item
      );
    });
  };

  const removeItem = (itemId: string) => {
    setItems((prevItems) => prevItems.filter((item) => item.menuItem.id !== itemId));
  };

  const clearCart = () => {
    setItems([]);
  };

  const exposedItems = isMounted ? items : [];
  const exposedOrderMode = isMounted ? orderMode : "dine_in_table";

  const getItemQuantity = (itemId: string): number => {
    const found = exposedItems.find((item) => item.menuItem.id === itemId);
    return found ? found.quantity : 0;
  };

  const totalItems = exposedItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = exposedItems.reduce((sum, item) => sum + item.quantity * item.menuItem.price, 0);

  return (
    <CartContext.Provider
      value={{
        items: exposedItems,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        getItemQuantity,
        totalItems,
        subtotal,
        orderMode: exposedOrderMode,
        setOrderMode,
        isCartOpen,
        setIsCartOpen,
        isMounted,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = (): CartContextType => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
};
