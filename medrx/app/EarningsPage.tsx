import { View, Text, ScrollView, Pressable, TextInput, StyleSheet, Alert, ActivityIndicator, Modal } from 'react-native';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getDeliveries, withdrawWallet } from '@/service/api';
import { Wallet, TrendingUp, Package, ArrowDownCircle } from 'lucide-react-native';
import { C, S } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';

function InnerEarningsScreen() {
    const { user, updateWallet } = useAuth();
    const [deliveries, setDeliveries] = useState<any[]>([]);
    const [withdrawModal, setWithdrawModal] = useState(false);
    const [withdrawAmount, setWithdrawAmount] = useState('');
    const [withdrawUpi, setWithdrawUpi] = useState('');
    const [withdrawing, setWithdrawing] = useState(false);

    useEffect(() => { fetchData(); }, []);

    const fetchData = async () => {
        try {
            const data = await getDeliveries();
            setDeliveries(data.filter((d: any) => d.agent_id === user?.id));
        } catch (err) { console.error(err); }
    };

    const handleWithdraw = async () => {
        const amount = parseFloat(withdrawAmount);
        if (!amount || amount <= 0) {
            Alert.alert('Invalid Amount', 'Enter a valid amount greater than 0.');
            return;
        }
        if (!withdrawUpi.trim() || !withdrawUpi.includes('@')) {
            Alert.alert('Invalid UPI ID', 'Enter a valid UPI ID (e.g. name@upi).');
            return;
        }
        if (!user) return;
        if (amount > Number(user.wallet_bal || 0)) {
            Alert.alert('Insufficient Balance', `Available: ₹${Number(user.wallet_bal || 0).toFixed(2)}`);
            return;
        }
        setWithdrawing(true);
        try {
            const res = await withdrawWallet({ user_id: user.id, amount, method: 'UPI', reference: withdrawUpi });
            updateWallet(Number(res.wallet_bal));
            setWithdrawModal(false);
            setWithdrawAmount('');
            setWithdrawUpi('');
            Alert.alert('Withdrawal Successful', `₹${amount} sent to ${withdrawUpi}`);
        } catch (err: any) {
            Alert.alert('Withdrawal Failed', err.message || 'Something went wrong.');
        } finally {
            setWithdrawing(false);
        }
    };

    if (!user) return null;

    const walletBalance = Number(user.wallet_bal || 0);
    const delivered = deliveries.filter(d => d.delivery_status === 'DELIVERED');

    return (
        <ScrollView style={S.screen} contentContainerStyle={S.scrollContent}>
            <Text style={S.pageTitle}>Earnings</Text>
            <Text style={S.pageSubtitle}>Your delivery earnings summary</Text>

            {/* Wallet Balance Card */}
            <View style={styles.earningsCard}>
                <View style={[S.iconBox, { backgroundColor: 'rgba(255,255,255,0.2)', marginBottom: 12 }]}>
                    <Wallet size={24} color={C.white} />
                </View>
                <Text style={styles.earningsLabel}>Wallet Balance</Text>
                <Text style={styles.earningsAmount}>₹{walletBalance.toFixed(2)}</Text>
                <Pressable style={styles.withdrawBtn} onPress={() => setWithdrawModal(true)}>
                    <ArrowDownCircle size={16} color={C.green} />
                    <Text style={styles.withdrawBtnText}>Withdraw</Text>
                </Pressable>
            </View>

            <View style={S.wrap}>
                <View style={[S.statCard, { margin: 4 }]}>
                    <View style={[S.iconBox, { marginBottom: 10 }]}>
                        <TrendingUp size={18} color={C.green} />
                    </View>
                    <Text style={S.label}>Deliveries</Text>
                    <Text style={S.value}>{delivered.length}</Text>
                    <Text style={S.tiny}>₹70 / delivery</Text>
                </View>
                <View style={[S.statCard, { margin: 4 }]}>
                    <View style={[S.iconBox, { marginBottom: 10, backgroundColor: C.blueLight }]}>
                        <Package size={18} color={C.blue} />
                    </View>
                    <Text style={S.label}>Total Assigned</Text>
                    <Text style={S.value}>{deliveries.length}</Text>
                </View>
            </View>

            {/* Withdraw Modal */}
            <Modal visible={withdrawModal} transparent animationType="fade">
                <Pressable style={styles.modalBg} onPress={() => !withdrawing && setWithdrawModal(false)}>
                    <Pressable style={styles.modalBox} onPress={() => {}}>
                        <Text style={[S.sectionTitle, { marginBottom: 4 }]}>Withdraw Earnings</Text>
                        <Text style={[S.small, { color: C.gray500, marginBottom: 16 }]}>
                            Available: ₹{walletBalance.toFixed(2)}
                        </Text>
                        <Text style={[S.small, { fontWeight: '600', marginBottom: 6 }]}>Amount (₹)</Text>
                        <TextInput
                            style={[S.input, { marginBottom: 12 }]}
                            placeholder="e.g. 500"
                            keyboardType="numeric"
                            value={withdrawAmount}
                            onChangeText={setWithdrawAmount}
                            placeholderTextColor={C.gray400}
                        />
                        <Text style={[S.small, { fontWeight: '600', marginBottom: 6 }]}>UPI ID</Text>
                        <TextInput
                            style={[S.input, { marginBottom: 16 }]}
                            placeholder="e.g. name@upi"
                            autoCapitalize="none"
                            value={withdrawUpi}
                            onChangeText={setWithdrawUpi}
                            placeholderTextColor={C.gray400}
                        />
                        <View style={{ flexDirection: 'row', gap: 12 }}>
                            <Pressable
                                style={[S.btnPrimary, { flex: 1, opacity: withdrawing ? 0.6 : 1 }]}
                                onPress={handleWithdraw}
                                disabled={withdrawing}
                            >
                                {withdrawing
                                    ? <ActivityIndicator color={C.white} size="small" />
                                    : <Text style={S.btnPrimaryText}>Withdraw</Text>
                                }
                            </Pressable>
                            <Pressable
                                style={[styles.cancelBtn, { flex: 1 }]}
                                onPress={() => setWithdrawModal(false)}
                                disabled={withdrawing}
                            >
                                <Text style={styles.cancelBtnText}>Cancel</Text>
                            </Pressable>
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    earningsCard: {
        backgroundColor: C.green, borderRadius: 20,
        padding: 28, alignItems: 'center', marginBottom: 16,
    },
    earningsLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 14 },
    earningsAmount: { color: C.white, fontSize: 40, fontWeight: '800', marginTop: 4 },
    withdrawBtn: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: C.white, paddingHorizontal: 20, paddingVertical: 10,
        borderRadius: 20, marginTop: 16,
    },
    withdrawBtnText: { color: C.green, fontWeight: '700', fontSize: 14 },
    modalBg: {
        flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center', justifyContent: 'center',
    },
    modalBox: {
        backgroundColor: C.white, borderRadius: 20,
        padding: 24, width: '85%', maxWidth: 380,
    },
    cancelBtn: {
        backgroundColor: C.gray100, paddingVertical: 14,
        borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    },
    cancelBtnText: { color: C.gray500, fontWeight: '700', fontSize: 15 },
});

export default function EarningsScreenPage() {
    return (
        <SidebarLayout>
            <InnerEarningsScreen />
        </SidebarLayout>
    );
}
