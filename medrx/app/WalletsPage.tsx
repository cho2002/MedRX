import {
    View, Text, ScrollView, Pressable,
    TextInput, StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Wallet, Plus, ArrowDownCircle, CreditCard, Smartphone } from 'lucide-react-native';
import { C, S } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';

// ── inline API base (same IP as your api.ts) ──
const BASE = 'http://192.168.39.155:3001/api';

async function apiPost(endpoint: string, body: object) {
    const res = await fetch(`${BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
}

const TOPUP_AMOUNTS = [100, 250, 500, 1000];
type PayMethod = 'UPI' | 'CARD';

function InnerWalletScreen() {
    const { user, updateWallet } = useAuth();

    // Top-up state
    const [topupMethod, setTopupMethod] = useState<PayMethod>('UPI');
    const [topupAmount, setTopupAmount] = useState('');
    const [upiId, setUpiId] = useState('');
    const [cardNum, setCardNum] = useState('');
    const [cardExpiry, setCardExpiry] = useState('');
    const [cardCvv, setCardCvv] = useState('');
    const [topupLoading, setTopupLoading] = useState(false);

    // Withdraw state
    const [withdrawMethod, setWithdrawMethod] = useState<PayMethod>('UPI');
    const [withdrawAmount, setWithdrawAmount] = useState('');
    const [withdrawUpi, setWithdrawUpi] = useState('');
    const [withdrawCard, setWithdrawCard] = useState('');
    const [withdrawLoading, setWithdrawLoading] = useState(false);

    if (!user) return null;

    const balance = Number(user.wallet_bal || 0);
    const isCustomer = user.role === 'customer';
    const canWithdraw = user.role === 'supplier' || user.role === 'deli_agent';

    /* ── Validate & Top-up ── */
    const handleTopUp = async () => {
        const amount = Number(topupAmount);
        if (!amount || amount <= 0) {
            Alert.alert('Invalid Amount', 'Please enter a valid amount greater than 0');
            return;
        }
        if (topupMethod === 'UPI') {
            if (!upiId.trim() || !upiId.includes('@')) {
                Alert.alert('Invalid UPI ID', 'Enter a valid UPI ID (e.g. name@upi)');
                return;
            }
        } else {
            if (cardNum.replace(/\s/g, '').length < 16) {
                Alert.alert('Invalid Card', 'Enter a valid 16-digit card number');
                return;
            }
            if (!cardExpiry.match(/^\d{2}\/\d{2}$/)) {
                Alert.alert('Invalid Expiry', 'Enter expiry in MM/YY format');
                return;
            }
            if (cardCvv.length < 3) {
                Alert.alert('Invalid CVV', 'Enter a valid 3-digit CVV');
                return;
            }
        }

        setTopupLoading(true);
        try {
            const res = await apiPost('/wallet/topup', {
                user_id: user.id,
                amount,
                method: topupMethod,
                reference: topupMethod === 'UPI' ? upiId : cardNum,
            });
            updateWallet(Number(res.wallet_bal));
            // Reset fields
            setTopupAmount('');
            setUpiId('');
            setCardNum('');
            setCardExpiry('');
            setCardCvv('');
            Alert.alert('Success ✓', `₹${amount} added to your wallet via ${topupMethod}!`);
        } catch (err: any) {
            Alert.alert('Top-up Failed', err.message || 'Something went wrong. Try again.');
        } finally {
            setTopupLoading(false);
        }
    };

    /* ── Validate & Withdraw ── */
    const handleWithdraw = async () => {
        const amount = Number(withdrawAmount);
        if (!amount || amount <= 0) {
            Alert.alert('Invalid Amount', 'Please enter a valid amount greater than 0');
            return;
        }
        if (amount > balance) {
            Alert.alert('Insufficient Balance', `Your balance is ₹${balance.toFixed(2)}`);
            return;
        }
        if (withdrawMethod === 'UPI') {
            if (!withdrawUpi.trim() || !withdrawUpi.includes('@')) {
                Alert.alert('Invalid UPI ID', 'Enter a valid UPI ID (e.g. name@upi)');
                return;
            }
        } else {
            if (withdrawCard.replace(/\s/g, '').length < 16) {
                Alert.alert('Invalid Card', 'Enter a valid 16-digit card number');
                return;
            }
        }

        setWithdrawLoading(true);
        try {
            const res = await apiPost('/wallet/withdraw', {
                user_id: user.id,
                amount,
                method: withdrawMethod,
                reference: withdrawMethod === 'UPI' ? withdrawUpi : withdrawCard,
            });
            updateWallet(Number(res.wallet_bal));
            setWithdrawAmount('');
            setWithdrawUpi('');
            setWithdrawCard('');
            Alert.alert('Success ✓', `₹${amount} withdrawal processed via ${withdrawMethod}!`);
        } catch (err: any) {
            Alert.alert('Withdrawal Failed', err.message || 'Something went wrong. Try again.');
        } finally {
            setWithdrawLoading(false);
        }
    };

    return (
        <ScrollView style={S.screen} contentContainerStyle={S.scrollContent}>

            {/* ── Balance Card ── */}
            <View style={styles.balanceCard}>
                <View style={styles.walletIcon}>
                    <Wallet size={32} color={C.white} />
                </View>
                <Text style={styles.balanceLabel}>Available Balance</Text>
                <Text style={styles.balance}>₹{balance.toFixed(2)}</Text>
                <Text style={styles.userInfo}>
                    {user.name} · {user.role.replace('_', ' ')}
                </Text>
            </View>

            {/* ── CUSTOMER: Add Money ── */}
            {isCustomer && (
                <View style={S.card}>
                    {/* Title */}
                    <View style={[S.row, { marginBottom: 16, gap: 10 }]}>
                        <View style={[S.iconBox, { backgroundColor: C.greenLight }]}>
                            <Plus size={18} color={C.green} />
                        </View>
                        <View>
                            <Text style={S.sectionTitle}>Add Money</Text>
                            <Text style={S.small}>Top up your wallet instantly</Text>
                        </View>
                    </View>

                    {/* Quick Amount Chips */}
                    <Text style={[S.small, { fontWeight: '700', marginBottom: 8 }]}>
                        Select Amount:
                    </Text>
                    <View style={styles.quickAmounts}>
                        {TOPUP_AMOUNTS.map(amt => (
                            <Pressable
                                key={amt}
                                style={[
                                    styles.amountChip,
                                    topupAmount === String(amt) && styles.amountChipActive,
                                ]}
                                onPress={() => setTopupAmount(String(amt))}
                            >
                                <Text style={[
                                    styles.amountChipText,
                                    topupAmount === String(amt) && { color: C.white },
                                ]}>
                                    ₹{amt}
                                </Text>
                            </Pressable>
                        ))}
                    </View>

                    {/* Custom Amount */}
                    <TextInput
                        style={[S.input, { marginTop: 12 }]}
                        placeholder="Or enter custom amount (₹)"
                        value={topupAmount}
                        onChangeText={setTopupAmount}
                        keyboardType="numeric"
                        placeholderTextColor={C.gray400}
                    />

                    {/* Payment Method Toggle */}
                    <Text style={[S.small, { fontWeight: '700', marginBottom: 8 }]}>
                        Payment Method:
                    </Text>
                    <View style={[S.row, { gap: 10, marginBottom: 14 }]}>
                        <Pressable
                            style={[
                                styles.methodBtn,
                                topupMethod === 'UPI' && styles.methodBtnActive,
                            ]}
                            onPress={() => setTopupMethod('UPI')}
                        >
                            <Smartphone size={15}
                                        color={topupMethod === 'UPI' ? C.white : C.gray600} />
                            <Text style={[
                                styles.methodBtnText,
                                topupMethod === 'UPI' && { color: C.white },
                            ]}>UPI</Text>
                        </Pressable>
                        <Pressable
                            style={[
                                styles.methodBtn,
                                topupMethod === 'CARD' && styles.methodBtnActive,
                            ]}
                            onPress={() => setTopupMethod('CARD')}
                        >
                            <CreditCard size={15}
                                        color={topupMethod === 'CARD' ? C.white : C.gray600} />
                            <Text style={[
                                styles.methodBtnText,
                                topupMethod === 'CARD' && { color: C.white },
                            ]}>Card</Text>
                        </Pressable>
                    </View>

                    {/* UPI Fields */}
                    {topupMethod === 'UPI' && (
                        <TextInput
                            style={S.input}
                            placeholder="Enter UPI ID (e.g. name@upi)"
                            value={upiId}
                            onChangeText={setUpiId}
                            autoCapitalize="none"
                            keyboardType="email-address"
                            placeholderTextColor={C.gray400}
                        />
                    )}

                    {/* Card Fields */}
                    {topupMethod === 'CARD' && (
                        <View>
                            <TextInput
                                style={S.input}
                                placeholder="Card Number (16 digits)"
                                value={cardNum}
                                onChangeText={setCardNum}
                                keyboardType="numeric"
                                maxLength={16}
                                placeholderTextColor={C.gray400}
                            />
                            <View style={[S.row, { gap: 10 }]}>
                                <TextInput
                                    style={[S.input, { flex: 1 }]}
                                    placeholder="MM/YY"
                                    value={cardExpiry}
                                    onChangeText={setCardExpiry}
                                    maxLength={5}
                                    placeholderTextColor={C.gray400}
                                />
                                <TextInput
                                    style={[S.input, { flex: 1 }]}
                                    placeholder="CVV"
                                    value={cardCvv}
                                    onChangeText={setCardCvv}
                                    keyboardType="numeric"
                                    maxLength={3}
                                    secureTextEntry
                                    placeholderTextColor={C.gray400}
                                />
                            </View>
                        </View>
                    )}

                    {/* Add Button */}
                    <Pressable
                        style={[S.btnPrimary, topupLoading && { opacity: 0.6 }]}
                        onPress={handleTopUp}
                        disabled={topupLoading}
                    >
                        {topupLoading
                            ? <ActivityIndicator color={C.white} />
                            : <Text style={S.btnPrimaryText}>
                                Add ₹{topupAmount || '0'} to Wallet
                            </Text>
                        }
                    </Pressable>
                </View>
            )}

            {/* ── SUPPLIER / AGENT: Withdraw ── */}
            {canWithdraw && (
                <View style={S.card}>
                    {/* Title */}
                    <View style={[S.row, { marginBottom: 16, gap: 10 }]}>
                        <View style={[S.iconBox, { backgroundColor: C.yellowLight }]}>
                            <ArrowDownCircle size={18} color={C.yellow} />
                        </View>
                        <View>
                            <Text style={S.sectionTitle}>Withdraw Earnings</Text>
                            <Text style={S.small}>
                                Available:{' '}
                                <Text style={{ fontWeight: '700', color: C.green }}>
                                    ₹{balance.toFixed(2)}
                                </Text>
                            </Text>
                        </View>
                    </View>

                    {/* Amount */}
                    <TextInput
                        style={S.input}
                        placeholder="Enter amount to withdraw"
                        value={withdrawAmount}
                        onChangeText={setWithdrawAmount}
                        keyboardType="numeric"
                        placeholderTextColor={C.gray400}
                    />

                    {/* Method Toggle */}
                    <Text style={[S.small, { fontWeight: '700', marginBottom: 8 }]}>
                        Withdraw to:
                    </Text>
                    <View style={[S.row, { gap: 10, marginBottom: 14 }]}>
                        <Pressable
                            style={[
                                styles.methodBtn,
                                withdrawMethod === 'UPI' && styles.methodBtnActive,
                            ]}
                            onPress={() => setWithdrawMethod('UPI')}
                        >
                            <Smartphone size={15}
                                        color={withdrawMethod === 'UPI' ? C.white : C.gray600} />
                            <Text style={[
                                styles.methodBtnText,
                                withdrawMethod === 'UPI' && { color: C.white },
                            ]}>UPI</Text>
                        </Pressable>
                        <Pressable
                            style={[
                                styles.methodBtn,
                                withdrawMethod === 'CARD' && styles.methodBtnActive,
                            ]}
                            onPress={() => setWithdrawMethod('CARD')}
                        >
                            <CreditCard size={15}
                                        color={withdrawMethod === 'CARD' ? C.white : C.gray600} />
                            <Text style={[
                                styles.methodBtnText,
                                withdrawMethod === 'CARD' && { color: C.white },
                            ]}>Card</Text>
                        </Pressable>
                    </View>

                    {/* UPI Field */}
                    {withdrawMethod === 'UPI' && (
                        <TextInput
                            style={S.input}
                            placeholder="Your UPI ID (e.g. name@upi)"
                            value={withdrawUpi}
                            onChangeText={setWithdrawUpi}
                            autoCapitalize="none"
                            keyboardType="email-address"
                            placeholderTextColor={C.gray400}
                        />
                    )}

                    {/* Card Field */}
                    {withdrawMethod === 'CARD' && (
                        <TextInput
                            style={S.input}
                            placeholder="Card Number (16 digits)"
                            value={withdrawCard}
                            onChangeText={setWithdrawCard}
                            keyboardType="numeric"
                            maxLength={16}
                            placeholderTextColor={C.gray400}
                        />
                    )}

                    {/* Withdraw Button */}
                    <Pressable
                        style={[styles.withdrawBtn, withdrawLoading && { opacity: 0.6 }]}
                        onPress={handleWithdraw}
                        disabled={withdrawLoading}
                    >
                        {withdrawLoading
                            ? <ActivityIndicator color={C.white} />
                            : <Text style={[S.btnPrimaryText, { color: C.white }]}>
                                Withdraw ₹{withdrawAmount || '0'}
                            </Text>
                        }
                    </Pressable>
                </View>
            )}

            {/* Admin / Doctor info */}
            {!isCustomer && !canWithdraw && (
                <View style={[S.card, { alignItems: 'center', padding: 24 }]}>
                    <Wallet size={36} color={C.gray400} />
                    <Text style={[S.body, { color: C.gray500, marginTop: 12, textAlign: 'center' }]}>
                        Your wallet balance is managed automatically by the system.
                    </Text>
                </View>
            )}

        </ScrollView>
    );
}

export default function WalletScreenPage() {
    return (
        <SidebarLayout>
            <InnerWalletScreen />
        </SidebarLayout>
    );
}

const styles = StyleSheet.create({
    balanceCard: {
        backgroundColor: C.green,
        borderRadius: 20,
        padding: 28,
        alignItems: 'center',
        marginBottom: 16,
    },
    walletIcon: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: 'rgba(255,255,255,0.2)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    balanceLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 14 },
    balance: { color: C.white, fontSize: 40, fontWeight: '800', marginTop: 4 },
    userInfo: { color: 'rgba(255,255,255,0.7)', fontSize: 13, marginTop: 6 },

    quickAmounts: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    amountChip: {
        backgroundColor: C.gray100,
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 10,
        minWidth: '22%',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: C.gray200,
    },
    amountChipActive: {
        backgroundColor: C.green,
        borderColor: C.green,
    },
    amountChipText: {
        color: C.green,
        fontWeight: '700',
        fontSize: 15,
    },

    methodBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 12,
        borderRadius: 10,
        backgroundColor: C.gray100,
        borderWidth: 1.5,
        borderColor: C.gray200,
    },
    methodBtnActive: {
        backgroundColor: C.green,
        borderColor: C.green,
    },
    methodBtnText: {
        fontWeight: '700',
        fontSize: 14,
        color: C.gray600,
    },

    withdrawBtn: {
        backgroundColor: C.yellow,
        paddingVertical: 14,
        borderRadius: 10,
        alignItems: 'center',
    },
});