import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getInventory, getUserById } from '@/service/api';
import { Package, Wallet, TrendingUp } from 'lucide-react-native';
import { C, S } from '@/constants/styles';

function StatCard({ icon: Icon, label, value, sub, color = C.greenLight }: any) {
    return (
        <View style={[S.statCard, { margin: 4 }]}>
            <View style={[S.iconBox, { backgroundColor: color, marginBottom: 10 }]}>
                <Icon size={18} color={C.green} />
            </View>
            <Text style={S.label}>{label}</Text>
            <Text style={S.value}>{value}</Text>
            {sub && <Text style={S.tiny}>{sub}</Text>}
        </View>
    );
}

export default function SupplierDashboard() {
    const { user, updateWallet } = useAuth();
    const [inventory, setInventory] = useState<any[]>([]);

    if (!user) return null;

    useEffect(() => { loadData(); }, []);

    const loadData = async () => {
        try {
            const inv = await getInventory();
            setInventory(inv.filter((i: any) => i.supplier_id === user.id));

            // Always fetch fresh wallet balance — login value is stale
            const fresh = await getUserById(user.id);
            updateWallet(Number(fresh.wallet_bal || 0));
        } catch (err) { console.log('Supplier dashboard error:', err); }
    };

    const totalStock = inventory.reduce((sum, i) => sum + i.quantity, 0);
    const lowStock = inventory.filter(i => i.quantity < 50).length;
    const walletBalance = Number(user.wallet_bal || 0);

    return (
        <ScrollView style={S.screen} contentContainerStyle={S.scrollContent}>
            <Text style={S.pageTitle}>Supplier Dashboard</Text>
            <Text style={S.pageSubtitle}>Supplier ID: {user.id}</Text>

            <View style={S.wrap}>
                <StatCard icon={Package} label="Products" value={inventory.length} sub={`${lowStock} low stock`} />
                <StatCard icon={TrendingUp} label="Total Stock" value={totalStock} sub="units" color="#dbeafe" />
                <StatCard icon={Wallet} label="Wallet Balance" value={`₹${walletBalance.toFixed(2)}`} sub="available to withdraw" color="#fef3c7" />
            </View>

            <View style={S.card}>
                <Text style={S.sectionTitle}>My Inventory</Text>
                {inventory.map(item => {
                    const isLow = item.quantity < 50;
                    return (
                        <View key={item.inventory_id} style={styles.invItem}>
                            <View style={S.rowBetween}>
                                <Text style={[S.bold, { flex: 1 }]}>{item.name}</Text>
                                <Text style={[S.bold, { color: isLow ? C.red : C.green }]}>{item.quantity}</Text>
                            </View>
                            <Text style={S.tiny}>{item.category_name}</Text>
                            <View style={[S.rowBetween, { marginTop: 6 }]}>
                                <Text style={S.small}>Retail: ₹{item.retail}</Text>
                                <Text style={S.small}>Wholesale: ₹{item.wholesale}</Text>
                            </View>
                            <Text style={[S.tiny, { marginTop: 2 }]}>Expiry: {item.expiry}</Text>
                        </View>
                    );
                })}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    invItem: {
        backgroundColor: C.gray50,
        borderRadius: 10,
        padding: 12,
        marginBottom: 8,
    },
});