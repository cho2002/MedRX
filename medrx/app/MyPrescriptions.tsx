import { View, Text, FlatList, Image, StyleSheet, ActivityIndicator, Pressable } from 'react-native';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getPrescriptionsByCustomer } from '@/service/api';
import { CheckCircle, Clock, XCircle, FileText, ShoppingBag } from 'lucide-react-native';
import { C, S } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';
import { useRouter } from 'expo-router';

const statusConfig: Record<string, { icon: any; color: string; bg: string; label: string }> = {
    PENDING:   { icon: Clock,        color: C.yellow, bg: C.yellowLight, label: 'Pending Review' },
    APPROVED:  { icon: CheckCircle,  color: C.green,  bg: C.greenLight,  label: 'Approved' },
    REJECTED:  { icon: XCircle,      color: C.red,    bg: '#fee2e2',     label: 'Rejected' },
    CANCELLED: { icon: XCircle,      color: C.red,    bg: '#fee2e2',     label: 'Rejected' },
};

function InnerPrescriptionScreen() {
    const { user } = useAuth();
    const router = useRouter();
    const [prescriptions, setPrescriptions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (user) fetchPrescriptions();
    }, [user]);

    const fetchPrescriptions = async () => {
        setLoading(true);
        try {
            const data = await getPrescriptionsByCustomer(user!.id);
            setPrescriptions(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    if (!user) return null;

    // Map DB status to display status
    const getDisplayStatus = (item: any): 'PENDING' | 'APPROVED' | 'REJECTED' => {
        const orderStatus = (item.order_status || '').toUpperCase();
        const prescStatus = (item.prescription_status || '').toUpperCase();
        if (orderStatus === 'CANCELLED') return 'REJECTED';
        if (prescStatus === 'APPROVED') return 'APPROVED';
        if (prescStatus === 'CANCELLED' || prescStatus === 'REJECTED') return 'REJECTED';
        return 'PENDING';
    };

    return (
        <View style={S.screen}>
            <View style={styles.header}>
                <Text style={S.pageTitle}>My Prescriptions</Text>
                <Text style={S.pageSubtitle}>Track your prescription review status</Text>
            </View>

            {/* Info banner */}
            <View style={styles.infoBanner}>
                <FileText size={16} color={C.blue} />
                <Text style={[S.small, { flex: 1, color: C.blue }]}>
                    Upload prescriptions at checkout when ordering Rx medicines. Doctors review them here.
                </Text>
            </View>

            {loading ? (
                <ActivityIndicator color={C.green} style={{ marginTop: 40 }} />
            ) : (
                <FlatList
                    data={prescriptions}
                    keyExtractor={(item, idx) => `${item.order_id}-${idx}`}
                    contentContainerStyle={{ padding: 16 }}
                    refreshing={loading}
                    onRefresh={fetchPrescriptions}
                    renderItem={({ item }) => {
                        const displayStatus = getDisplayStatus(item);
                        const cfg = statusConfig[displayStatus];
                        const Icon = cfg.icon;
                        const hasImage = !!item.prescription_url;

                        return (
                            <View style={S.card}>
                                <View style={S.rowBetween}>
                                    {/* Prescription thumbnail or placeholder */}
                                    {hasImage ? (
                                        <Image
                                            source={{ uri: item.prescription_url }}
                                            style={styles.thumb}
                                            resizeMode="cover"
                                        />
                                    ) : (
                                        <View style={[styles.thumb, styles.thumbPlaceholder]}>
                                            <FileText size={20} color={C.gray400} />
                                        </View>
                                    )}

                                    <View style={{ flex: 1, marginLeft: 12 }}>
                                        <Text style={S.bold}>Order #{item.order_id}</Text>
                                        <Text style={S.tiny}>
                                            {new Date(item.created_at).toLocaleDateString()}
                                        </Text>
                                        {!hasImage && (
                                            <Text style={[S.tiny, { color: C.yellow, marginTop: 3, fontWeight: '600' }]}>
                                                No prescription uploaded
                                            </Text>
                                        )}
                                    </View>

                                    {/* Status badge */}
                                    <View style={[styles.statusBadge, { backgroundColor: cfg.bg }]}>
                                        <Icon size={13} color={cfg.color} />
                                        <Text style={[styles.statusText, { color: cfg.color }]}>
                                            {cfg.label}
                                        </Text>
                                    </View>
                                </View>

                                {/* Order status row */}
                                <View style={[S.rowBetween, { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.gray100 }]}>
                                    <Text style={S.tiny}>Order Status</Text>
                                    <Text style={[S.tiny, {
                                        fontWeight: '700',
                                        color: item.order_status === 'CANCELLED' ? C.red
                                            : item.order_status === 'APPROVED'  ? C.green
                                                : item.order_status === 'DELIVERED' ? C.green
                                                    : item.order_status === 'RETURNED'  ? C.red
                                                        : C.yellow  // PENDING
                                    }]}>
                                        {item.order_status || 'PENDING'}
                                    </Text>
                                </View>
                            </View>
                        );
                    }}
                    ListEmptyComponent={
                        <View style={styles.emptyBox}>
                            <FileText size={48} color={C.gray400} />
                            <Text style={[S.bold, { marginTop: 16, fontSize: 16 }]}>
                                No prescriptions yet
                            </Text>
                            <Text style={[S.small, { marginTop: 6, textAlign: 'center', color: C.gray500 }]}>
                                When you order medicines that require a prescription, they'll appear here.
                            </Text>
                            <Pressable
                                style={[S.btnPrimary, { marginTop: 20 }]}
                                onPress={() => router.push('/MedicineCatalog' as any)}
                            >
                                <ShoppingBag size={16} color={C.white} />
                                <Text style={S.btnPrimaryText}>Browse Medicines</Text>
                            </Pressable>
                        </View>
                    }
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        backgroundColor: C.white, padding: 16,
        borderBottomWidth: 1, borderBottomColor: C.gray100,
    },
    infoBanner: {
        flexDirection: 'row', alignItems: 'flex-start', gap: 10,
        margin: 16, padding: 12,
        backgroundColor: C.blueLight, borderRadius: 12,
    },
    thumb: {
        width: 56, height: 56, borderRadius: 10,
    },
    thumbPlaceholder: {
        backgroundColor: C.gray100,
        alignItems: 'center', justifyContent: 'center',
    },
    statusBadge: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        paddingHorizontal: 8, paddingVertical: 5,
        borderRadius: 10,
    },
    statusText: { fontSize: 11, fontWeight: '700' },
    emptyBox: {
        padding: 48, alignItems: 'center',
        backgroundColor: C.white, borderRadius: 16, marginTop: 8,
    },
});

export default function PrescriptionScreenPage() {
    return (
        <SidebarLayout>
            <InnerPrescriptionScreen />
        </SidebarLayout>
    );
}
