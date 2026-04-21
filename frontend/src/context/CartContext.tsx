import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { CartItem, Product } from '../types';

interface CartCtx {
  items: CartItem[];
  open: boolean;
  setOpen: (v: boolean) => void;
  addItem: (product: Product, size: string, qty?: number, color?: string, colorName?: string) => void;
  removeItem: (productId: number, size: string, color?: string) => void;
  updateQty: (productId: number, size: string, qty: number, color?: string) => void;
  clearCart: () => void;
  total: number;
  count: number;
}

const CartContext = createContext<CartCtx | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('flamingo_cart');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('flamingo_cart', JSON.stringify(items));
  }, [items]);

  const addItem = (product: Product, size: string, qty = 1, color?: string, colorName?: string) => {
    setItems(prev => {
      const existing = prev.find(i => i.product.id === product.id && i.size === size && (i.color || '') === (color || ''));
      if (existing) {
        return prev.map(i =>
          i.product.id === product.id && i.size === size && (i.color || '') === (color || '')
            ? { ...i, quantity: i.quantity + qty }
            : i
        );
      }
      const image = product.primary_image || product.images?.[0]?.url || '';
      return [...prev, { product, quantity: qty, size, color, colorName, image }];
    });
    setOpen(true);
  };

  const removeItem = (productId: number, size: string, color?: string) => {
    setItems(prev => prev.filter(i => !(i.product.id === productId && i.size === size && (i.color || '') === (color || ''))));
  };

  const updateQty = (productId: number, size: string, qty: number, color?: string) => {
    if (qty <= 0) { removeItem(productId, size, color); return; }
    setItems(prev => prev.map(i =>
      i.product.id === productId && i.size === size && (i.color || '') === (color || '') ? { ...i, quantity: qty } : i
    ));
  };

  const clearCart = () => setItems([]);

  const total = items.reduce((s, i) => s + i.product.price * i.quantity, 0);
  const count = items.reduce((s, i) => s + i.quantity, 0);

  return (
    <CartContext.Provider value={{ items, open, setOpen, addItem, removeItem, updateQty, clearCart, total, count }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be inside CartProvider');
  return ctx;
};
