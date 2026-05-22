// @ts-ignore
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getDeliveries } from '@/service/api';
import { Truck, CheckCircle, AlertTriangle, Wallet } from 'lucide-react-native';
import { C, S, statusBadgeStyle } from '@/constants/styles';

function StatCard({ icon: Icon, value, label, color = C.greenLight }: any) {
    return (
        <View style={[S.statCard, { margin: 4 }]}>
            <View style={[S.iconBox, { backgroundColor: color, marginBottom: 10 }]}>
                <Icon size={18} color={C.green} />
            </View>
            <Text style={S.label}>{label}</Text>
            <Text style={S.value}>{value}</Text>
        </View>
    );
}

function StatusBadge({ status }: { status: string }) {
    const { bg, text } = statusBadgeStyle(status);
    return (
        <View style={[S.badge, { backgroundColor: bg }]}>
            <Text style={[S.badgeText, { color: text }]}>{status}</Text>
        </View>
    );
}

export default function AgentDashboard() {
    const { user } = useAuth();
    const [deliveries, setDeliveries] = useState<any[]>([]);

    if (!user) return null;

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const data = await getDeliveries();
            setDeliveries(data.filter((d: any) => d.agent_name === user.name));
        } catch (err) {
            console.log('Agent dashboard error:', err);
        }
    };

    const delivered = deliveries.filter(d => d.delivery_status === 'DELIVERED').length;
    const pending = deliveries.filter(d =>
        d.delivery_status === 'ASSIGNED' || d.delivery_status === 'OUT_FOR_DELIVERY'
    ).length;
    const totalEarnings = user?.wallet_bal || 0;

    return (
        <ScrollView style={S.screen} contentContainerStyle={S.scrollContent}>
            <Text style={S.pageTitle}>Delivery Dashboard</Text>
            <Text style={S.pageSubtitle}>Your assignments and earnings</Text>

            <View style={S.wrap}>
                <StatCard icon={Truck} value={deliveries.length} label="Total Assigned" />
                <StatCard icon={CheckCircle} value={delivered} label="Delivered" color="#dcfce7" />
                <StatCard icon={AlertTriangle} value={pending} label="Pending" color="#fef3c7" />
                <StatCard icon={Wallet} value={`₹${Number(totalEarnings ?? 0).toFixed(2)}`} label="Earnings" color="#fce7f3"
                />
            </View>

            <View style={S.card}>
                <Text style={S.sectionTitle}>My Deliveries</Text>
                <Text style={[S.tiny, { color: C.gray400, marginBottom: 12, fontStyle: 'italic' }]}>
                    Use "My Deliveries" from the sidebar to update delivery status.
                </Text>

                {deliveries.length === 0 ? (
                    <Text style={[S.body, { textAlign: 'center', padding: 20 }]}>
                        No deliveries yet
                    </Text>
                ) : (
                    deliveries.map(item => (
                        <View key={item.order_id} style={[S.rowBetween, styles.row]}>
                            <View style={{ flex: 1 }}>
                                <Text style={S.bold}>Order #{item.order_id}</Text>
                                <Text style={S.small}>{item.customer_name}</Text>
                                <Text style={S.tiny}>
                                    Attempts: {item.attempts} · ₹{item.earning}/delivery
                                </Text>
                            </View>
                            {/* Show-only status badge — no action buttons */}
                            <View style={{ alignItems: 'flex-end' }}>
                                <StatusBadge status={item.delivery_status} />
                            </View>
                        </View>
                    ))
                )}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    row: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.gray100 },
});
