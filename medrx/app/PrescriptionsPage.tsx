import { View, Text, FlatList, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { getOrdersWithRx } from '@/service/api';
import { C, S, statusBadgeStyle } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';


function StatusBadge({ status }: { status: string }) {
    const { bg, text } = statusBadgeStyle(status);
    return (
        <View style={[S.badge, { backgroundColor: bg }]}>
            <Text style={[S.badgeText, { color: text }]}>{status}</Text>
        </View>
    );
}

function InnerPrescriptionVerificationScreen() {
    const [orders, setOrders] = useState<any[]>([]);

    useEffect(() => {
        getOrdersWithRx().then(setOrders).catch(console.error);
    }, []);

    return (
        <View style={S.screen}>
            <View style={styles.header}>
                <Text style={S.pageTitle}>Prescription Verification</Text>
                <Text style={S.pageSubtitle}>Orders requiring prescription review</Text>
            </View>
            <FlatList
                data={orders}
                keyExtractor={item => item.order_id.toString()}
                contentContainerStyle={{ padding: 16 }}
                renderItem={({ item }) => (
                    <View style={S.card}>
                        <View style={S.rowBetween}>
                            <Text style={S.name}>Order #{item.order_id}</Text>
                            <StatusBadge status={item.status} />
                        </View>
                        <Text style={[S.small, { marginTop: 4 }]}>{item.customer_name}</Text>
                        <View style={[styles.rxRow, { marginTop: 8 }]}>
                            <View style={styles.rxBadge}>
                                <Text style={styles.rxText}>RX</Text>
                            </View>
                            <Text style={S.small}>Prescription Required</Text>
                        </View>
                        <Text style={[S.tiny, { marginTop: 6 }]}>
                            {new Date(item.created_at).toLocaleDateString()}
                        </Text>
                    </View>
                )}
                ListEmptyComponent={
                    <View style={{ padding: 40, alignItems: 'center' }}>
                        <Text style={S.body}>No prescription-required orders</Text>
                    </View>
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    header: { backgroundColor: C.white, padding: 16, borderBottomWidth: 1, borderBottomColor: C.gray100 },
    rxRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    rxBadge: { backgroundColor: C.yellowLight, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
    rxText: { fontSize: 10, fontWeight: '700', color: C.yellow },
});


export default function PrescriptionVerificationScreenPage() {
    return (
        <SidebarLayout>
            <InnerPrescriptionVerificationScreen />
        </SidebarLayout>
    );
}
