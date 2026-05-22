import React, { createContext, useContext, useState, ReactNode, useMemo } from 'react';

/* ── Types ── */
export interface CartItem {
    inventory_id: number;
    quantity: number;
    item: {
        name: string;
        retail: number;
        wholesale: number;
        pre_required: boolean;
        category?: string;
        quantity: number; // stock quantity
    };
}

interface CartContextType {
    items: CartItem[];
    itemCount: number;
    total: number;
    addItem: (inventoryId: number, itemData: CartItem['item']) => void;
    removeItem: (inventoryId: number) => void;
    updateQuantity: (inventoryId: number, quantity: number) => void;
    clearCart: () => void;
    isInCart: (inventoryId: number) => boolean;
    getQuantity: (inventoryId: number) => number;
}

/* ── Context ── */
const CartContext = createContext<CartContextType | null>(null);

/* ── Provider ── */
export function CartProvider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<CartItem[]>([]);

    const addItem = (inventoryId: number, itemData: CartItem['item']) => {
        setItems(prev => {
            const existing = prev.find(i => i.inventory_id === inventoryId);
            if (existing) {
                return prev.map(i =>
                    i.inventory_id === inventoryId
                        ? { ...i, quantity: i.quantity + 1 }
                        : i
                );
            }
            return [...prev, { inventory_id: inventoryId, quantity: 1, item: itemData }];
        });
    };

    const removeItem = (inventoryId: number) =>
        setItems(prev => prev.filter(i => i.inventory_id !== inventoryId));

    const updateQuantity = (inventoryId: number, quantity: number) => {
        if (quantity <= 0) {
            removeItem(inventoryId);
            return;
        }
        setItems(prev =>
            prev.map(i =>
                i.inventory_id === inventoryId ? { ...i, quantity } : i
            )
        );
    };

    const clearCart = () => setItems([]);

    const isInCart = (inventoryId: number) =>
        items.some(i => i.inventory_id === inventoryId);

    const getQuantity = (inventoryId: number) =>
        items.find(i => i.inventory_id === inventoryId)?.quantity ?? 0;

    const itemCount = useMemo(
        () => items.reduce((sum, i) => sum + i.quantity, 0),
        [items]
    );

    const total = useMemo(
        () => items.reduce((sum, i) => sum + i.item.retail * i.quantity, 0),
        [items]
    );

    return (
        <CartContext.Provider value={{
            items, itemCount, total,
            addItem, removeItem, updateQuantity,
            clearCart, isInCart, getQuantity,
        }}>
            {children}
        </CartContext.Provider>
    );
}

/* ── Hook ── */
export function useCart(): CartContextType {
    const ctx = useContext(CartContext);
    if (!ctx) throw new Error('useCart must be used within CartProvider');
    return ctx;
}