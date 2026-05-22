import React, { useState, useMemo, useEffect } from 'react';
import {
    View, Text, ScrollView, Pressable,
    TextInput, Alert, StyleSheet, ActivityIndicator, Image, Switch, Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { usePrescriptions } from '@/context/PrescriptionContext';
import { createOrder, getCustomerLoyalty } from '@/service/api';
import { C, S } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';
import { FileText, Info, Upload, CheckCircle, Gift, Wallet } from 'lucide-react-native';

// ── Cross-platform base64 conversion ──
// expo-file-system only works on native; on web we use FileReader
const imageToBase64 = async (uri: string): Promise<string> => {
    if (Platform.OS === 'web') {
        // Web: fetch the blob and use FileReader
        const response = await fetch(uri);
        const blob = await response.blob();
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    } else {
        // Native: use expo-file-system
        const FileSystem = await import('expo-file-system');
        const base64 = await FileSystem.readAsStringAsync(uri, {
            encoding: FileSystem.EncodingType.Base64,
        });
        return `data:image/jpeg;base64,${base64}`;
    }
};

function InnerCheckoutScreen() {
    const router = useRouter();
    const { user, updateWallet, updateLoyaltyPoints } = useAuth();
    const { items, total, itemCount, clearCart } = useCart();
    const { addPrescription } = usePrescriptions();

    const [paymentMode, setPaymentMode] = useState<'COD' | 'ONLINE'>('COD');
    const [upiId, setUpiId] = useState('');
    const [upiVerified, setUpiVerified] = useState(false);
    const [paymentConfirmed, setPaymentConfirmed] = useState(false);
    const [placingOrder, setPlacingOrder] = useState(false);

    // Prescription upload state — OPTIONAL
    const [prescriptionImage, setPrescriptionImage] = useState<any>(null);

    // Loyalty points
    const [loyaltyPoints, setLoyaltyPoints] = useState(0);
    const [useLoyalty, setUseLoyalty] = useState(false);
    const [loyaltyToRedeem, setLoyaltyToRedeem] = useState('');

    // Wallet
    const [useWalletPay, setUseWalletPay] = useState(false);
    const [walletToUse, setWalletToUse] = useState('');

    const walletBalance = Number(user?.wallet_bal || 0);

    useEffect(() => {
        if (user?.role === 'customer') {
            if (user.loyalty_points !== undefined) {
                setLoyaltyPoints(user.loyalty_points);
            } else {
                getCustomerLoyalty(user.id)
                    .then(data => setLoyaltyPoints(data.loyalty_points || 0))
                    .catch(console.error);
            }
        }
    }, [user]);

    const rxItems = useMemo(() => items.filter(i => i.item.pre_required), [items]);
    const hasRxItems = rxItems.length > 0;

    // Discounts
    const maxLoyaltyDiscount = Math.floor(total * 0.5);
    const loyaltyRedeemAmt = useLoyalty
        ? Math.min(parseInt(loyaltyToRedeem) || 0, loyaltyPoints, maxLoyaltyDiscount)
        : 0;
    const afterLoyalty = total - loyaltyRedeemAmt;
    const walletUseAmt = useWalletPay
        ? Math.min(parseFloat(walletToUse) || 0, walletBalance, afterLoyalty)
        : 0;
    const finalTotal = Math.max(0, afterLoyalty - walletUseAmt);

    // Prescription is OPTIONAL — order can be placed without it
    // Doctor will review after placement
    const paymentReady = finalTotal === 0 || paymentMode === 'COD' || paymentConfirmed;
    const canPlaceOrder = items.length > 0 && paymentReady;

    const handlePickPrescription = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.6,
        });
        if (!result.canceled) setPrescriptionImage(result.assets[0]);
    };

    const handleVerifyUpi = () => {
        if (!upiId.includes('@')) {
            Alert.alert('Invalid UPI ID', 'Enter a valid UPI ID (e.g. name@upi)');
            return;
        }
        setUpiVerified(true);
    };

    const handlePlaceOrder = async () => {
        if (!canPlaceOrder || !user) return;

        setPlacingOrder(true);

        try {
            let prescription_url: string | undefined;
            if (prescriptionImage) {
                prescription_url = await imageToBase64(prescriptionImage.uri);
            }

            const payload = {
                customer_id: user.id,
                payment_mode: paymentMode,
                total_amt: finalTotal,

                items: items.map(i => ({
                    inventory_id: i.inventory_id,
                    quantity: i.quantity,
                })),

                prescription_url,
                use_loyalty_points: loyaltyRedeemAmt,
                use_wallet: walletUseAmt,
            };

            console.log("ORDER PAYLOAD:", payload);

            const order = await createOrder(payload);

            console.log("ORDER SUCCESS:", order);

            const orderId = order?.order_id || order?.id;

            // keep your original logic
            if (hasRxItems && prescriptionImage && orderId) {
                addPrescription(user.id, orderId, {
                    name: prescriptionImage.fileName || `prescription_${orderId}.jpg`,
                    uri: prescriptionImage.uri,
                    type: 'image/jpeg',
                });
            }

            if (walletUseAmt > 0) updateWallet(walletBalance - walletUseAmt);
            if (loyaltyRedeemAmt > 0) updateLoyaltyPoints(loyaltyPoints - loyaltyRedeemAmt);

            clearCart();
            setPrescriptionImage(null);

            const msg = hasRxItems
                ? prescriptionImage
                    ? 'Your prescription has been submitted. A doctor will review it shortly.'
                    : 'Order placed! A doctor will review your Rx items — you can upload your prescription from My Orders.'
                : 'Your order has been placed successfully.';

            Alert.alert(
                hasRxItems ? 'Order Placed — Pending Review' : 'Order Placed!',
                msg,
                [{ text: 'View My Orders', onPress: () => router.replace('/OrdersPage' as any) }]
            );

            router.replace('/(tabs)/customer' as any);

        } catch (err: any) {
            console.error("ORDER ERROR:", err);
            Alert.alert('Order Failed', err.message || 'Failed to place order. Please try again.');
        } finally {
            setPlacingOrder(false);
        }
    };

    if (items.length === 0) {
        return (
            <View style={S.center}>
                <Text style={S.body}>Your cart is empty</Text>
                <Pressable style={[S.btnPrimary, { marginTop: 16 }]} onPress={() => router.push('/MedicineCatalog' as any)}>
                    <Text style={S.btnPrimaryText}>Browse Medicines</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <ScrollView style={S.screen} contentContainerStyle={S.scrollContent}>
            <Text style={S.pageTitle}>Checkout</Text>
            <Text style={S.pageSubtitle}>{itemCount} item{itemCount !== 1 ? 's' : ''} · ₹{total.toFixed(2)}</Text>

            {/* ── Prescription Upload (OPTIONAL) ── */}
            {hasRxItems && (
                <View style={S.card}>
                    <View style={[S.row, { marginBottom: 12, gap: 10 }]}>
                        <View style={[S.iconBox, { backgroundColor: C.yellowLight }]}>
                            <FileText size={18} color={C.yellow} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[S.sectionTitle, { marginBottom: 2 }]}>Prescription (Optional)</Text>
                            <Text style={S.small}>Upload now or skip — doctor will review your order:</Text>
                        </View>
                    </View>

                    {rxItems.map(ci => (
                        <View key={ci.inventory_id} style={styles.rxItem}>
                            <View style={styles.rxDot} />
                            <Text style={S.small}>{ci.item.name}</Text>
                        </View>
                    ))}

                    <View style={{ marginTop: 14 }}>
                        {!prescriptionImage ? (
                            <Pressable style={styles.uploadBox} onPress={handlePickPrescription}>
                                <Upload size={28} color={C.green} />
                                <Text style={[S.bold, { marginTop: 8 }]}>Tap to upload prescription</Text>
                                <Text style={S.tiny}>JPG, PNG · Optional — you can skip</Text>
                            </Pressable>
                        ) : (
                            <View>
                                <Image source={{ uri: prescriptionImage.uri }} style={styles.prescriptionPreview} resizeMode="cover" />
                                <View style={[S.row, { gap: 10, marginTop: 10 }]}>
                                    <View style={[S.row, { gap: 6, flex: 1 }]}>
                                        <CheckCircle size={16} color={C.green} />
                                        <Text style={[S.small, { color: C.green, fontWeight: '700' }]}>Prescription uploaded</Text>
                                    </View>
                                    <Pressable onPress={handlePickPrescription}>
                                        <Text style={[S.small, { color: C.blue, fontWeight: '600' }]}>Change</Text>
                                    </Pressable>
                                    <Pressable onPress={() => setPrescriptionImage(null)}>
                                        <Text style={[S.small, { color: C.red, fontWeight: '600' }]}>Remove</Text>
                                    </Pressable>
                                </View>
                            </View>
                        )}
                    </View>

                    <View style={styles.infoRow}>
                        <Info size={13} color={C.blue} />
                        <Text style={[S.tiny, { color: C.blue, flex: 1 }]}>
                            A doctor will review this order regardless. Invalid prescriptions will be rejected.
                        </Text>
                    </View>
                </View>
            )}

            {/* ── Loyalty Points ── */}
            {loyaltyPoints > 0 && (
                <View style={S.card}>
                    <View style={[S.row, { gap: 10, marginBottom: 12 }]}>
                        <View style={[S.iconBox, { backgroundColor: '#fef9c3' }]}>
                            <Gift size={18} color="#ca8a04" />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[S.sectionTitle, { marginBottom: 2 }]}>Loyalty Points</Text>
                            <Text style={S.small}>
                                You have{' '}
                                <Text style={{ fontWeight: '700', color: '#ca8a04' }}>{loyaltyPoints} pts</Text>
                                {' '}· Max discount: ₹{maxLoyaltyDiscount.toFixed(0)}
                            </Text>
                        </View>
                        <Switch
                            value={useLoyalty}
                            onValueChange={v => { setUseLoyalty(v); if (!v) setLoyaltyToRedeem(''); }}
                            trackColor={{ true: C.green }}
                        />
                    </View>
                    {useLoyalty && (
                        <View>
                            <Text style={[S.small, { marginBottom: 6, fontWeight: '600' }]}>
                                Points to redeem (1 pt = ₹1, max {Math.min(loyaltyPoints, maxLoyaltyDiscount)} pts)
                            </Text>
                            <TextInput
                                style={S.input}
                                placeholder={`Enter points (max ${Math.min(loyaltyPoints, maxLoyaltyDiscount)})`}
                                keyboardType="numeric"
                                value={loyaltyToRedeem}
                                onChangeText={setLoyaltyToRedeem}
                                placeholderTextColor={C.gray400}
                            />
                            {loyaltyRedeemAmt > 0 && (
                                <Text style={[S.small, { color: C.green, marginTop: 6, fontWeight: '600' }]}>
                                    Discount applied: −₹{loyaltyRedeemAmt.toFixed(2)}
                                </Text>
                            )}
                        </View>
                    )}
                </View>
            )}

            {/* ── Wallet Payment ── */}
            {walletBalance > 0 && (
                <View style={S.card}>
                    <View style={[S.row, { gap: 10, marginBottom: 12 }]}>
                        <View style={[S.iconBox, { backgroundColor: C.blueLight }]}>
                            <Wallet size={18} color={C.blue} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[S.sectionTitle, { marginBottom: 2 }]}>Wallet Balance</Text>
                            <Text style={S.small}>
                                Available:{' '}
                                <Text style={{ fontWeight: '700', color: C.blue }}>₹{walletBalance.toFixed(2)}</Text>
                            </Text>
                        </View>
                        <Switch
                            value={useWalletPay}
                            onValueChange={v => { setUseWalletPay(v); if (!v) setWalletToUse(''); }}
                            trackColor={{ true: C.green }}
                        />
                    </View>
                    {useWalletPay && (
                        <View>
                            <Text style={[S.small, { marginBottom: 6, fontWeight: '600' }]}>
                                Amount to use (max ₹{Math.min(walletBalance, afterLoyalty).toFixed(2)})
                            </Text>
                            <TextInput
                                style={S.input}
                                placeholder={`Enter amount (max ₹${Math.min(walletBalance, afterLoyalty).toFixed(2)})`}
                                keyboardType="numeric"
                                value={walletToUse}
                                onChangeText={setWalletToUse}
                                placeholderTextColor={C.gray400}
                            />
                            {walletUseAmt > 0 && (
                                <Text style={[S.small, { color: C.blue, marginTop: 6, fontWeight: '600' }]}>
                                    Wallet deduction: −₹{walletUseAmt.toFixed(2)}
                                </Text>
                            )}
                        </View>
                    )}
                </View>
            )}

            {/* ── Payment Method ── */}
            {finalTotal > 0 && (
                <View style={S.card}>
                    <Text style={S.sectionTitle}>Payment Method</Text>
                    <Pressable style={styles.radioRow} onPress={() => setPaymentMode('COD')}>
                        <View style={[styles.radio, paymentMode === 'COD' && styles.radioActive]} />
                        <View>
                            <Text style={S.bold}>Cash on Delivery</Text>
                            <Text style={S.tiny}>Pay when your order arrives</Text>
                        </View>
                    </Pressable>
                    <Pressable style={styles.radioRow} onPress={() => setPaymentMode('ONLINE')}>
                        <View style={[styles.radio, paymentMode === 'ONLINE' && styles.radioActive]} />
                        <View>
                            <Text style={S.bold}>UPI Payment</Text>
                            <Text style={S.tiny}>Pay now via UPI</Text>
                        </View>
                    </Pressable>
                    {paymentMode === 'ONLINE' && (
                        <View style={{ marginTop: 14 }}>
                            <TextInput
                                placeholder="Enter UPI ID (e.g. name@upi)"
                                value={upiId}
                                onChangeText={setUpiId}
                                style={S.input}
                                placeholderTextColor={C.gray400}
                                autoCapitalize="none"
                            />
                            {!upiVerified ? (
                                <Pressable style={S.btnPrimary} onPress={handleVerifyUpi}>
                                    <Text style={S.btnPrimaryText}>Verify UPI</Text>
                                </Pressable>
                            ) : !paymentConfirmed ? (
                                <View>
                                    <Text style={{ color: C.green, fontWeight: '700', marginBottom: 8 }}>✓ UPI Verified</Text>
                                    <Pressable style={S.btnPrimary} onPress={() => setPaymentConfirmed(true)}>
                                        <Text style={S.btnPrimaryText}>Confirm Payment ₹{finalTotal.toFixed(2)}</Text>
                                    </Pressable>
                                </View>
                            ) : (
                                <Text style={{ color: C.green, fontWeight: '700' }}>✓ Payment Confirmed</Text>
                            )}
                        </View>
                    )}
                </View>
            )}

            {/* ── Order Summary ── */}
            <View style={S.card}>
                <Text style={S.sectionTitle}>Order Summary</Text>
                {items.map(ci => (
                    <View key={ci.inventory_id} style={[S.rowBetween, styles.itemRow]}>
                        <Text style={[S.body, { flex: 1 }]}>
                            {ci.item.name}{ci.item.pre_required ? ' (Rx)' : ''} ×{ci.quantity}
                        </Text>
                        <Text style={S.bold}>₹{(ci.item.retail * ci.quantity).toFixed(2)}</Text>
                    </View>
                ))}
                <View style={[S.rowBetween, { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.gray100 }]}>
                    <Text style={S.small}>Subtotal</Text>
                    <Text style={S.small}>₹{total.toFixed(2)}</Text>
                </View>
                {loyaltyRedeemAmt > 0 && (
                    <View style={[S.rowBetween, { marginTop: 4 }]}>
                        <Text style={[S.small, { color: '#ca8a04' }]}>Loyalty Discount ({loyaltyRedeemAmt} pts)</Text>
                        <Text style={[S.small, { color: '#ca8a04', fontWeight: '700' }]}>−₹{loyaltyRedeemAmt.toFixed(2)}</Text>
                    </View>
                )}
                {walletUseAmt > 0 && (
                    <View style={[S.rowBetween, { marginTop: 4 }]}>
                        <Text style={[S.small, { color: C.blue }]}>Wallet Payment</Text>
                        <Text style={[S.small, { color: C.blue, fontWeight: '700' }]}>−₹{walletUseAmt.toFixed(2)}</Text>
                    </View>
                )}
                <View style={[S.rowBetween, { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.gray100 }]}>
                    <Text style={{ fontSize: 16, fontWeight: '700' }}>Total Due</Text>
                    <Text style={{ fontSize: 22, fontWeight: '800', color: C.green }}>
                        {finalTotal === 0 ? 'FREE' : `₹${finalTotal.toFixed(2)}`}
                    </Text>
                </View>
            </View>

            {/* ── Place Order Button ── */}
            <Pressable
                style={[S.btnPrimary, !canPlaceOrder && { opacity: 0.4 }]}
                disabled={!canPlaceOrder || placingOrder}
                onPress={handlePlaceOrder}
            >
                {placingOrder
                    ? <ActivityIndicator color={C.white} />
                    : <Text style={S.btnPrimaryText}>
                        {hasRxItems ? 'Place Order (Pending Doctor Review)' : 'Place Order'}
                    </Text>
                }
            </Pressable>

            {hasRxItems && (
                <View style={[S.row, { gap: 6, marginTop: 10, justifyContent: 'center' }]}>
                    <Info size={13} color={C.gray500} />
                    <Text style={[S.tiny, { textAlign: 'center', color: C.gray500 }]}>
                        Order stays pending until doctor reviews your prescription
                    </Text>
                </View>
            )}
        </ScrollView>
    );
}

export default function CheckoutPage() {
    return (
        <SidebarLayout>
            <InnerCheckoutScreen />
        </SidebarLayout>
    );
}

const styles = StyleSheet.create({
    rxItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
    rxDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.yellow },
    uploadBox: {
        alignItems: 'center', paddingVertical: 28,
        borderWidth: 2, borderColor: C.gray200,
        borderStyle: 'dashed', borderRadius: 12, backgroundColor: C.gray50,
    },
    prescriptionPreview: { width: '100%', height: 180, borderRadius: 10 },
    infoRow: {
        flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12,
        backgroundColor: C.blueLight, padding: 8, borderRadius: 8,
    },
    radioRow: {
        flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12,
        borderBottomWidth: 1, borderBottomColor: C.gray100,
    },
    radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: C.gray400 as any },
    radioActive: { borderColor: C.green, backgroundColor: C.green },
    itemRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.gray50 },
});