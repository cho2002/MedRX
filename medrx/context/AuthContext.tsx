import React, { createContext, useContext, useState, ReactNode } from 'react';

/* ── Types ── */
export interface User {
    id: number;
    name: string;
    role: 'admin' | 'customer' | 'doctor' | 'supplier' | 'deli_agent';
    email: string;
    phone: string;
    wallet_bal: number;
    loyalty_points?: number;
    address?: string;
    dob?: string;
    gender?: string;
}

interface AuthContextType {
    user: User | null;
    login: (userData: User) => void;
    logout: () => void;
    updateWallet: (newBalance: number) => void;
    updateLoyaltyPoints: (points: number) => void;
}

/* ── Context ── */
const AuthContext = createContext<AuthContextType | null>(null);

/* ── Provider ── */
export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);

    const login = (userData: User) => setUser(userData);
    const logout = () => setUser(null);
    const updateWallet = (newBalance: number) =>
        setUser(prev => prev ? { ...prev, wallet_bal: newBalance } : prev);
    const updateLoyaltyPoints = (points: number) =>
        setUser(prev => prev ? { ...prev, loyalty_points: points } : prev);

    return (
        <AuthContext.Provider value={{ user, login, logout, updateWallet, updateLoyaltyPoints }}>
            {children}
        </AuthContext.Provider>
    );
}

/* ── Hook ── */
export function useAuth(): AuthContextType {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
}
