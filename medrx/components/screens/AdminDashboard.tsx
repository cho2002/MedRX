import { View, Text, FlatList, ScrollView, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { getDashboardStats, getOrders, getDeliveries, getPendingResolutions } from '@/service/api';
import { Package, ClipboardList, Users, AlertCircle, Truck, TrendingUp } from 'lucide-react-native';
import { C, S, statusBadgeStyle } from '@/constants/styles';

/* ── Components ── */

function StatCard({ icon: Icon, label, value, sub, color = C.greenLight }: any) {
    return (
        <View style={[S.statCard, { margin: 4 }]}>
            <View style={styles.statTop}>
                <View style={[S.iconBox, { backgroundColor: color }]}>
                    <Icon size={18} color={C.green} />
                </View>
            </View>

            <Text style={S.label}>{label}</Text>
            <Text style={S.value}>{value}</Text>

            {sub && (
                <Text style={[S.tiny, { marginTop: 2 }]}>
                    {sub}
                </Text>
            )}
        </View>
    );
}

export function OrderStatusBadge({ status }: { status: string }) {
    const { bg, text } = statusBadgeStyle(status);

    return (
        <View style={[S.badge, { backgroundColor: bg }]}>
            <Text style={[S.badgeText, { color: text }]}>
                {status}
            </Text>
        </View>
    );
}

/* ── Main Screen ── */

export default function AdminDashboard() {
    const [stats, setStats] = useState<any>(null);
    const [orders, setOrders] = useState<any[]>([]);
    const [deliveries, setDeliveries] = useState<any[]>([]);
    const [complaints, setComplaints] = useState<any[]>([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [s, o, d, c] = await Promise.all([
                getDashboardStats(),
                getOrders(),
                getDeliveries(),
                getPendingResolutions(),
            ]);

            setStats(s);
            setOrders(o);
            setDeliveries(d);
            setComplaints(c);

        } catch (err) {
            console.log('Admin dashboard error:', err);
        }
    };

    /* ── Loading State ── */

    if (!stats) {
        return (
            <View style={S.center}>
                <Text style={S.body}>Loading...</Text>
            </View>
        );
    }

    /* ── Derived Data ── */

    const deliveredCount =
        stats.orders.find((o: any) => o.status === 'DELIVERED')?.count || 0;

    const pendingCount =
        stats.orders.find((o: any) => o.status === 'PENDING')?.count || 0;

    const approvedCount =
        stats.orders.find((o: any) => o.status === 'APPROVED')?.count || 0;

    const totalRevenue = stats.total_revenue || 0;
    const totalMedicines = stats.inventory?.total || 0;
    const lowStock = stats.inventory?.low_stock || 0;

    // ✅ FIXED (same logic, corrected statuses only)
    const activeDeliveries = deliveries.filter((d: any) =>
        d.delivery_status === 'ASSIGNED' ||
        d.delivery_status === 'IN_TRANSIT'
    ).length;

    /* ── UI ── */

    return (
        <ScrollView style={S.screen} contentContainerStyle={S.scrollContent}>

            {/* Header */}
            <Text style={S.pageTitle}>Admin Dashboard</Text>
            <Text style={S.pageSubtitle}>System overview and key metrics</Text>

            {/* Stats Grid */}
            <View style={S.wrap}>
                <StatCard
                    icon={TrendingUp}
                    label="Revenue"
                    value={`₹${totalRevenue}`}
                    sub={`${deliveredCount} delivered`}
                />

                <StatCard
                    icon={ClipboardList}
                    label="Pending Orders"
                    value={pendingCount}
                    sub={`${approvedCount} approved`}
                    color="#dbeafe"
                />

                <StatCard
                    icon={Package}
                    label="Medicines"
                    value={totalMedicines}
                    sub={`${lowStock} low stock`}
                    color="#fef3c7"
                />

                <StatCard
                    icon={Users}
                    label="Total Users"
                    value="24"
                    color="#fce7f3"
                />
            </View>

            {/* Recent Orders */}
            <View style={[S.card, { marginTop: 8 }]}>
                <Text style={S.sectionTitle}>Recent Orders</Text>

                {orders.slice(0, 5).map((item: any) => (
                    <View
                        key={item.order_id}
                        style={[S.rowBetween, styles.orderRow]}
                    >
                        <View>
                            <Text style={S.bold}>#{item.order_id}</Text>
                            <Text style={S.small}>{item.customer_name}</Text>
                        </View>

                        <View style={{ alignItems: 'flex-end' }}>
                            <Text style={[S.bold, { color: C.green }]}>
                                ₹{item.total_amt}
                            </Text>
                            <OrderStatusBadge status={item.status} />
                        </View>
                    </View>
                ))}
            </View>

            {/* Bottom Cards */}
            <View style={[S.row, { gap: 12 }]}>

                {/* Active Deliveries */}
                <View style={[S.card, { flex: 1, margin: 0 }]}>
                    <View style={S.row}>
                        <View style={[S.iconBox, { marginRight: 12 }]}>
                            <Truck size={20} color={C.green} />
                        </View>
                        <View>
                            <Text style={S.value}>{activeDeliveries}</Text>
                            <Text style={S.small}>Active Deliveries</Text>
                        </View>
                    </View>
                </View>

                {/* Complaints */}
                <View style={[S.card, { flex: 1, margin: 0 }]}>
                    <View style={S.row}>
                        <View style={[S.iconBox, { marginRight: 12, backgroundColor: C.redLight }]}>
                            <AlertCircle size={20} color={C.red} />
                        </View>
                        <View>
                            <Text style={S.value}>{complaints.length}</Text>
                            <Text style={S.small}>Complaints</Text>
                        </View>
                    </View>
                </View>

            </View>
        </ScrollView>
    );
}

/* ── Styles ── */

const styles = StyleSheet.create({
    statTop: {
        marginBottom: 10,
    },
    orderRow: {
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: C.gray100,
    },
});

export { OrderStatusBadge as Badge };
