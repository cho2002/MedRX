import { View, Text, FlatList, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Clock, CheckCircle, XCircle, ArrowRight } from 'lucide-react-native';
import { getPrescriptionPendingOrders } from '@/service/api';
import { C, S } from '@/constants/styles';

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

export default function DoctorDashboard() {
    const router = useRouter();
    const [pending, setPending] = useState<any[]>([]);

    useEffect(() => { loadData(); }, []);

    const loadData = async () => {
        try {
            const data = await getPrescriptionPendingOrders();
            setPending(data);
        } catch (err) { console.log('Doctor dashboard error:', err); }
    };

    return (
        <ScrollView style={S.screen} contentContainerStyle={S.scrollContent}>
            <Text style={S.pageTitle}>Prescription Queue</Text>
            <Text style={S.pageSubtitle}>Review and verify prescriptions</Text>

            <View style={S.wrap}>
                <StatCard icon={Clock} value={pending.length} label="Pending" color="#fef3c7" />
                <StatCard icon={CheckCircle} value={0} label="Approved" color="#dcfce7" />
                <StatCard icon={XCircle} value={0} label="Rejected" color="#fee2e2" />
            </View>

            {pending.length > 0 && (
                <View style={styles.alertCard}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.alertTitle}>
                            {pending.length} Prescription{pending.length !== 1 ? 's' : ''} Awaiting Review
                        </Text>
                        <Text style={styles.alertSub}>Patients are waiting for your verification.</Text>
                    </View>
                    <Pressable
                        style={styles.reviewBtn}
                        onPress={() => router.push('/DoctorPrescriptionReview')}
                    >
                        <Text style={styles.reviewBtnText}>Review</Text>
                        <ArrowRight size={14} color={C.green} />
                    </Pressable>
                </View>
            )}

            <View style={S.card}>
                <View style={[S.rowBetween, { marginBottom: 12 }]}>
                    <Text style={S.sectionTitle}>Pending Prescriptions</Text>
                    <Pressable onPress={() => router.push('/DoctorPrescriptionReview')}>
                        <Text style={{ color: C.green, fontSize: 13, fontWeight: '600' }}>View All →</Text>
                    </Pressable>
                </View>
                {pending.length === 0 ? (
                    <View style={{ padding: 24, alignItems: 'center' }}>
                        <Text style={S.body}>No pending prescriptions. All caught up!</Text>
                    </View>
                ) : (
                    pending.slice(0, 5).map(item => (
                        <View key={item.order_id} style={[S.rowBetween, styles.row]}>
                            <View>
                                <Text style={S.bold}>{item.customer_name}</Text>
                                <Text style={S.small}>Order #{item.order_id}</Text>
                            </View>
                            <Text style={S.tiny}>{new Date(item.created_at).toLocaleDateString()}</Text>
                        </View>
                    ))
                )}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    alertCard: {
        backgroundColor: C.green,
        borderRadius: 14,
        padding: 16,
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    alertTitle: { color: C.white, fontWeight: '700', fontSize: 14 },
    alertSub: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
    reviewBtn: {
        backgroundColor: C.white,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    reviewBtnText: { fontSize: 13, fontWeight: '600', color: C.green },
    row: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.gray100 },
});
