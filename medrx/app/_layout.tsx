import "../global.css";
import { Stack } from 'expo-router';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { PrescriptionProvider } from '@/context/PrescriptionContext';
import { DeliveryProvider } from '@/context/DeliveryContext';

export default function RootLayout() {
    return (
        <AuthProvider>
            <CartProvider>
                <PrescriptionProvider>
                    <DeliveryProvider>
                        <Stack screenOptions={{ headerShown: false }} />
                    </DeliveryProvider>
                </PrescriptionProvider>
            </CartProvider>
        </AuthProvider>
    );
}