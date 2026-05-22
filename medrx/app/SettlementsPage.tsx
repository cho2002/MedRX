import { View, Text, ScrollView, Pressable, TextInput, StyleSheet, Alert, ActivityIndicator, Modal } from 'react-native';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getSettlements, withdrawWallet, getUserById } from '@/service/api';
import { ArrowDownCircle } from 'lucide-react-native';
import { C, S } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';

function InnerSettlementsScreen() {
    const { user, updateWallet } = useAuth();
    const [settlements, setSettlements] = useState<any[]>([]);
    const [withdrawModal, setWithdrawModal] = useState(false);
    const [withdrawAmount, setWithdrawAmount] = useState('');
    const [withdrawUpi, setWithdrawUpi] = useState('');
    const [withdrawing, setWithdrawing] = useState(false);

    // useEffect(() => {
    //     if (!user) return;
    //     // Fetch settlements AND refresh wallet balance from server (not stale login value)
    //     getSettlements().then(setSettlements).catch(console.error);
    //     getUserById(user.id)
    //         .then((fresh: any) => updateWallet(Number(fresh.wallet_bal || 0)))
    //         .catch(console.error);
    // }, [user?.id]);
    useEffect(() => {
        if (!user) return;

        getSettlements().then((data) => {
            setSettlements(data);

            // 🔥 calculate settlement for this supplier
            const myData = user.role === 'supplier'
                ? data.filter((s: any) => s.supplier_name === user.name)
                : data;

            const total = myData.reduce(
                (sum: number, s: any) => sum + Number(s.total_earned || 0),
                0
            );

            // 🔥 THIS FIXES EVERYTHING (GLOBAL WALLET)
            updateWallet(total);

        }).catch(console.error);

    }, [user?.id]);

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
        // const walletBal = Number(user.wallet_bal || 0);
        const walletBal = totalEarned;
        if (amount > walletBal) {

            Alert.alert('Insufficient Balance', `Available: ₹${walletBal.toFixed(2)}`);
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

    // const walletBalance = Number(user.wallet_bal || 0);

    const myData = user.role === 'supplier'
        ? settlements.filter((s: any) => s.supplier_name === user.name)
        : settlements;

    const totalEarned = myData.reduce((sum: number, s: any) => sum + Number(s.total_earned || 0), 0);
    const walletBalance = totalEarned;
    return (
        <ScrollView style={S.screen} contentContainerStyle={S.scrollContent}>
            <Text style={S.pageTitle}>Settlements</Text>
            <Text style={S.pageSubtitle}>Revenue after 5% platform fee</Text>

            {/* Wallet / Net Settlement Card */}
            <View style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>Net Settlement</Text>
                <Text style={styles.summaryAmount}>₹{totalEarned.toFixed(2)}</Text>
                <View style={styles.walletRow}>
                    <Text style={styles.walletLabel}>Wallet Balance:</Text>
                    <Text style={styles.walletValue}>₹{walletBalance.toFixed(2)}</Text>
                </View>
                <Pressable style={styles.withdrawBtn} onPress={() => setWithdrawModal(true)}>
                    <ArrowDownCircle size={16} color={C.green} />
                    <Text style={styles.withdrawBtnText}>Withdraw</Text>
                </Pressable>
            </View>

            <View style={S.card}>
                <Text style={S.sectionTitle}>Breakdown</Text>
                {myData.length === 0 ? (
                    <Text style={S.body}>No sales yet</Text>
                ) : (
                    myData.map((item: any, i: number) => (
                        <View key={i} style={[S.rowBetween, { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.gray100 }]}>
                            <View>
                                <Text style={S.bold}>{item.company_name}</Text>
                                <Text style={S.tiny}>{item.total_orders} orders</Text>
                            </View>
                            <Text style={{ fontWeight: '700', color: C.green, fontSize: 15 }}>
                                ₹{Number(item.total_earned).toFixed(2)}
                            </Text>
                        </View>
                    ))
                )}
            </View>

            {/* Withdraw Modal */}
            <Modal visible={withdrawModal} transparent animationType="fade">
                <Pressable style={styles.modalBg} onPress={() => !withdrawing && setWithdrawModal(false)}>
                    <Pressable style={styles.modalBox} onPress={() => {}}>
                        <Text style={[S.sectionTitle, { marginBottom: 4 }]}>Withdraw Balance</Text>
                        <Text style={[S.small, { color: C.gray500, marginBottom: 16 }]}>
                            Wallet Balance: ₹{walletBalance.toFixed(2)}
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
    summaryCard: {
        backgroundColor: C.green, borderRadius: 20,
        padding: 28, alignItems: 'center', marginBottom: 16,
    },
    summaryLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 14 },
    summaryAmount: { color: C.white, fontSize: 40, fontWeight: '800', marginTop: 4 },
    walletRow: { flexDirection: 'row', gap: 6, marginTop: 10, alignItems: 'center' },
    walletLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 13 },
    walletValue: { color: C.white, fontSize: 13, fontWeight: '700' },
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

export default function SettlementsScreenPage() {
    return (
        <SidebarLayout>
            <InnerSettlementsScreen />
        </SidebarLayout>
    );
}
