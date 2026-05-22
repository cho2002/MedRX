import { View, Text, FlatList, ScrollView, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { getOrdersByCustomer, getCustomers, getAvailableInventory } from '@/service/api';
import { ShoppingCart, ClipboardList, Star, Pill } from 'lucide-react-native';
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

export default function CustomerDashboard() {
    const { user } = useAuth();
    const { itemCount, total } = useCart();
    const [orders, setOrders] = useState<any[]>([]);
    const [profile, setProfile] = useState<any>(null);
    const [meds, setMeds] = useState<any[]>([]);

    if (!user) return null;

    useEffect(() => { loadData(); }, []);

    const loadData = async () => {
        try {
            const [ordersData, customersData, medsData] = await Promise.all([
                getOrdersByCustomer(user.id),
                getCustomers(),
                getAvailableInventory(),
            ]);
            setOrders(ordersData);
            setProfile(customersData.find((c: any) => c.id === user.id));
            setMeds(medsData.slice(0, 4));
        } catch (err) { console.log('Customer dashboard error:', err); }
    };

    return (
        <ScrollView style={S.screen} contentContainerStyle={S.scrollContent}>
            {/* Header */}
            <Text style={S.pageTitle}>Welcome, {user.name} 👋</Text>
            <Text style={S.pageSubtitle}>Your pharmacy dashboard</Text>

            {/* Stats */}
            <View style={S.wrap}>
                <StatCard icon={ClipboardList} label="My Orders" value={orders.length} />
                <StatCard icon={ShoppingCart} label="Cart" value={itemCount}
                    sub={itemCount > 0 ? `₹${total.toFixed(2)}` : undefined} color="#dbeafe" />
                <StatCard icon={Star} label="Loyalty Points" value={profile?.loyalty_points ?? 0} color="#fef3c7" />
                <StatCard icon={Pill} label="Available Meds" value={meds.length} color="#fce7f3" />
            </View>

            {/* Featured Medicines */}
            <View style={S.card}>
                <Text style={S.sectionTitle}>Featured Medicines</Text>
                <View style={styles.medGrid}>
                    {meds.map(item => (
                        <View key={item.inventory_id} style={styles.medCard}>
                            <View style={S.rowBetween}>
                                <Text style={[S.name, { flex: 1, fontSize: 13 }]} numberOfLines={2}>
                                    {item.name}
                                </Text>
                                {item.pre_required && (
                                    <View style={styles.rxBadge}>
                                        <Text style={styles.rxText}>RX</Text>
                                    </View>
                                )}
                            </View>
                            <Text style={[S.tiny, { marginTop: 4 }]}>{item.category}</Text>
                            <Text style={[S.small, { marginTop: 4 }]}>Stock: {item.quantity}</Text>
                            <Text style={styles.price}>₹{Number(item.retail).toFixed(2)}</Text>
                        </View>
                    ))}
                </View>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    medGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    medCard: {
        backgroundColor: C.gray50,
        borderRadius: 12,
        padding: 12,
        width: '48%',
    },
    rxBadge: { backgroundColor: C.yellowLight, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
    rxText: { fontSize: 10, fontWeight: '700', color: C.yellow },
    price: { fontSize: 16, fontWeight: '700', color: C.green, marginTop: 6 },
});
