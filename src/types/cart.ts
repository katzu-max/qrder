import { MenuItem } from "./menu";
import { OrderMode } from "./restaurant";

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  notes?: string;
}

export interface CartContextType {
  items: CartItem[];
  addItem: (item: MenuItem, quantity?: number) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  removeItem: (itemId: string) => void;
  clearCart: () => void;
  getItemQuantity: (itemId: string) => number;
  totalItems: number;
  subtotal: number;
  orderMode: OrderMode;
  setOrderMode: (mode: OrderMode) => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isMounted: boolean;
}
