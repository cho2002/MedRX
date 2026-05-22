import {
    View, Text, FlatList, Pressable, TextInput,
    StyleSheet, Alert, ActivityIndicator, Image, Modal,
} from 'react-native';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { usePrescriptions } from '@/context/PrescriptionContext';
import { getPrescriptionPendingOrders, doctorReviewOrder, updateOrderStatus } from '@/service/api';
import { CheckCircle, XCircle, ChevronDown, ChevronUp, Eye } from 'lucide-react-native';
import { C, S } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';

function InnerDoctorPrescriptionReview() {
    const { user } = useAuth();
    const { getPrescriptionByOrderId, reviewPrescription, getAllPending } = usePrescriptions();

    const [dbOrders, setDbOrders] = useState<any[]>([]);
    const [reviewed, setReviewed] = useState<any[]>([]);
    const [expandedId, setExpandedId] = useState<number | null>(null);
    const [remarks, setRemarks] = useState<Record<number, string>>({});
    const [loading, setLoading] = useState<number | null>(null);
    const [imageModal, setImageModal] = useState<string | null>(null);

    if (!user) return null;

    useEffect(() => { fetchData(); }, []);

    const fetchData = async () => {
        try {
            const data = await getPrescriptionPendingOrders();
            setDbOrders(data);
        } catch (err) {
            console.error('Doctor review fetch error:', err);
        }
    };

    // Merge DB orders — prescription_url comes directly from the DB now
    const pendingOrders = dbOrders.map(order => ({
        ...order,
        prescription: order.prescription_url
            ? { image_url: order.prescription_url }
            : getPrescriptionByOrderId(order.order_id),
    }));

    // Also show any locally uploaded prescriptions not yet in DB
    // (orders placed in this session on the same device — rare but possible)
    const localPending = getAllPending().filter(
        rx => !dbOrders.find(o => o.order_id === rx.order_id)
    );

    const handleReview = async (
        orderId: number,
        action: 'APPROVED' | 'REJECTED',
        prescriptionId?: number
    ) => {
        const remark = remarks[orderId] || '';
        if (action === 'REJECTED' && !remark.trim()) {
            Alert.alert('Remarks Required', 'Please add a reason for rejection.');
            return;
        }

        setLoading(orderId);
        try {
            // Update order status in DB
            await doctorReviewOrder(orderId, action, user.id, remark);

            // Update prescription status in local context
            if (prescriptionId) {
                reviewPrescription(prescriptionId, user.id, action, remark);
            }

            // Move to reviewed list
            const order = pendingOrders.find(o => o.order_id === orderId);
            if (order) {
                setReviewed(prev => [
                    { ...order, reviewAction: action, reviewRemarks: remark },
                    ...prev,
                ]);
            }

            setDbOrders(prev => prev.filter(o => o.order_id !== orderId));
            setExpandedId(null);
            setRemarks(prev => ({ ...prev, [orderId]: '' }));
            setImageModal(null);

            Alert.alert(
                action === 'APPROVED' ? '✓ Approved' : '✗ Rejected',
                action === 'APPROVED'
                    ? `Order #${orderId} approved. Admin will now assign a delivery agent.`
                    : `Order #${orderId} rejected. Patient will be notified and inventory restored.`
            );
        } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to process review');
        } finally {
            setLoading(null);
        }
    };

    const approvedCount = reviewed.filter(r => r.reviewAction === 'APPROVED').length;
    const rejectedCount = reviewed.filter(r => r.reviewAction === 'REJECTED').length;

    return (
        <View style={S.screen}>
            <View style={styles.header}>
                <Text style={S.pageTitle}>Prescription Review</Text>
                <Text style={S.pageSubtitle}>Verify patient prescriptions</Text>
            </View>

            {/* Stats */}
            <View style={[S.wrap, { padding: 16, paddingBottom: 0 }]}>
                <View style={[S.statCard, { margin: 4 }]}>
                    <Text style={S.label}>Pending Review</Text>
                    <Text style={[S.value, { color: C.yellow }]}>{pendingOrders.length}</Text>
                </View>
                <View style={[S.statCard, { margin: 4 }]}>
                    <Text style={S.label}>Approved</Text>
                    <Text style={[S.value, { color: C.green }]}>{approvedCount}</Text>
                </View>
                <View style={[S.statCard, { margin: 4 }]}>
                    <Text style={S.label}>Rejected</Text>
                    <Text style={[S.value, { color: C.red }]}>{rejectedCount}</Text>
                </View>
            </View>

            <FlatList
                data={pendingOrders}
                keyExtractor={item => item.order_id.toString()}
                contentContainerStyle={{ padding: 16 }}
                ListHeaderComponent={
                    pendingOrders.length > 0
                        ? <Text style={[S.sectionTitle, { marginBottom: 8 }]}>
                            Pending ({pendingOrders.length})
                        </Text>
                        : null
                }
                ListEmptyComponent={
                    <View style={styles.emptyBox}>
                        <CheckCircle size={48} color={C.green} />
                        <Text style={[S.bold, { marginTop: 16, fontSize: 18 }]}>
                            All caught up!
                        </Text>
                        <Text style={[S.small, { marginTop: 6, textAlign: 'center' }]}>
                            No pending prescriptions to review.
                        </Text>
                    </View>
                }
                renderItem={({ item }) => {
                    const isExpanded = expandedId === item.order_id;
                    const isLoading = loading === item.order_id;
                    const prescription = item.prescription;

                    return (
                        <View style={S.card}>
                            {/* Header row */}
                            <Pressable
                                onPress={() => setExpandedId(isExpanded ? null : item.order_id)}
                                style={S.rowBetween}
                            >
                                <View style={{ flex: 1 }}>
                                    <Text style={S.name}>Order #{item.order_id}</Text>
                                    <Text style={S.small}>{item.customer_name}</Text>
                                    <Text style={S.tiny}>
                                        {new Date(item.created_at).toLocaleDateString()}
                                        {item.total_amt ? ` · ₹${item.total_amt}` : ''}
                                    </Text>
                                </View>
                                <View style={[S.row, { gap: 8 }]}>
                                    <View style={[S.badge, { backgroundColor: C.yellowLight }]}>
                                        <Text style={[S.badgeText, { color: C.yellow }]}>
                                            PENDING
                                        </Text>
                                    </View>
                                    {isExpanded
                                        ? <ChevronUp size={16} color={C.gray500} />
                                        : <ChevronDown size={16} color={C.gray500} />
                                    }
                                </View>
                            </Pressable>

                            {/* Expanded section */}
                            {isExpanded && (
                                <View style={styles.expandedBox}>

                                    {/* Prescription Image */}
                                    {prescription?.image_url ? (
                                        <View style={{ marginBottom: 14 }}>
                                            <Text style={[S.small, { fontWeight: '700', marginBottom: 8 }]}>
                                                Prescription Image:
                                            </Text>
                                            <Pressable
                                                onPress={() => setImageModal(prescription.image_url)}
                                            >
                                                <Image
                                                    source={{ uri: prescription.image_url }}
                                                    style={styles.prescriptionImg}
                                                    resizeMode="cover"
                                                />
                                                <View style={styles.viewFullBtn}>
                                                    <Eye size={14} color={C.white} />
                                                    <Text style={styles.viewFullText}>
                                                        Tap to view full size
                                                    </Text>
                                                </View>
                                            </Pressable>
                                        </View>
                                    ) : (
                                        <View style={styles.noPrescription}>
                                            <Text style={[S.small, { color: C.gray500, fontStyle: 'italic' }]}>
                                                No prescription image uploaded by patient.
                                            </Text>
                                        </View>
                                    )}

                                    {/* Order info */}
                                    <Text style={[S.small, { fontWeight: '700', marginBottom: 4 }]}>
                                        Order Details:
                                    </Text>
                                    <Text style={S.body}>
                                        Patient: {item.customer_name}
                                    </Text>
                                    <Text style={[S.small, { color: C.gray500, marginTop: 2 }]}>
                                        Payment: {item.payment_mode} · Total: ₹{item.total_amt || 'N/A'}
                                    </Text>

                                    {/* Remarks input */}
                                    <TextInput
                                        placeholder="Add remarks (required for rejection)..."
                                        value={remarks[item.order_id] || ''}
                                        onChangeText={text =>
                                            setRemarks(prev => ({
                                                ...prev,
                                                [item.order_id]: text,
                                            }))
                                        }
                                        style={[S.input, { marginTop: 14, minHeight: 80 }]}
                                        multiline
                                        numberOfLines={3}
                                        placeholderTextColor={C.gray400}
                                        textAlignVertical="top"
                                    />

                                    {/* Action Buttons */}
                                    <View style={[S.row, { gap: 12, marginTop: 4 }]}>
                                        <Pressable
                                            style={[
                                                styles.actionBtn,
                                                { backgroundColor: C.green },
                                                isLoading && { opacity: 0.6 },
                                            ]}
                                            disabled={isLoading}
                                            onPress={() => handleReview(
                                                item.order_id,
                                                'APPROVED',
                                                prescription?.id
                                            )}
                                        >
                                            {isLoading
                                                ? <ActivityIndicator color={C.white} size="small" />
                                                : <>
                                                    <CheckCircle size={18} color={C.white} />
                                                    <Text style={styles.actionBtnText}>Approve</Text>
                                                </>
                                            }
                                        </Pressable>

                                        <Pressable
                                            style={[
                                                styles.actionBtn,
                                                { backgroundColor: C.red },
                                                isLoading && { opacity: 0.6 },
                                            ]}
                                            disabled={isLoading}
                                            onPress={() => handleReview(
                                                item.order_id,
                                                'REJECTED',
                                                prescription?.id
                                            )}
                                        >
                                            {isLoading
                                                ? <ActivityIndicator color={C.white} size="small" />
                                                : <>
                                                    <XCircle size={18} color={C.white} />
                                                    <Text style={styles.actionBtnText}>Reject</Text>
                                                </>
                                            }
                                        </Pressable>
                                    </View>
                                </View>
                            )}
                        </View>
                    );
                }}
                ListFooterComponent={
                    reviewed.length > 0 ? (
                        <View style={{ marginTop: 8 }}>
                            <Text style={[S.sectionTitle, { marginBottom: 8 }]}>
                                Reviewed This Session
                            </Text>
                            {reviewed.map(item => (
                                <View key={item.order_id} style={[S.card, { marginBottom: 8 }]}>
                                    <View style={S.rowBetween}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={S.bold}>Order #{item.order_id}</Text>
                                            <Text style={S.small}>{item.customer_name}</Text>
                                            {item.reviewRemarks ? (
                                                <Text style={[S.tiny, { fontStyle: 'italic', marginTop: 4 }]}>
                                                    Remarks: "{item.reviewRemarks}"
                                                </Text>
                                            ) : null}
                                        </View>
                                        <View style={[S.badge, {
                                            backgroundColor: item.reviewAction === 'APPROVED'
                                                ? C.greenLight : '#fee2e2',
                                        }]}>
                                            <Text style={[S.badgeText, {
                                                color: item.reviewAction === 'APPROVED'
                                                    ? C.green : C.red,
                                            }]}>
                                                {item.reviewAction === 'APPROVED'
                                                    ? 'APPROVED' : 'REJECTED'}
                                            </Text>
                                        </View>
                                    </View>
                                </View>
                            ))}
                        </View>
                    ) : null
                }
            />

            {/* Full-screen image modal */}
            <Modal visible={!!imageModal} transparent animationType="fade">
                <Pressable
                    style={styles.modalBg}
                    onPress={() => setImageModal(null)}
                >
                    {imageModal && (
                        <Image
                            source={{ uri: imageModal }}
                            style={styles.modalImage}
                            resizeMode="contain"
                        />
                    )}
                    <Text style={styles.modalClose}>Tap anywhere to close</Text>
                </Pressable>
            </Modal>
        </View>
    );
}

export default function DoctorPrescriptionReviewPage() {
    return (
        <SidebarLayout>
            <InnerDoctorPrescriptionReview />
        </SidebarLayout>
    );
}

const styles = StyleSheet.create({
    header: {
        backgroundColor: C.white, padding: 16,
        borderBottomWidth: 1, borderBottomColor: C.gray100,
    },
    emptyBox: {
        padding: 56, alignItems: 'center',
        backgroundColor: C.white, borderRadius: 16, marginTop: 8,
    },
    expandedBox: {
        marginTop: 14, paddingTop: 14,
        borderTopWidth: 1, borderTopColor: C.gray100,
    },
    prescriptionImg: {
        width: '100%', height: 220,
        borderRadius: 10,
    },
    viewFullBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        gap: 6, backgroundColor: 'rgba(0,0,0,0.5)',
        paddingVertical: 6, borderBottomLeftRadius: 10, borderBottomRightRadius: 10,
        marginTop: -30,
    },
    viewFullText: { color: C.white, fontSize: 12, fontWeight: '600' },
    noPrescription: {
        backgroundColor: C.gray50,
        borderRadius: 10, padding: 16,
        alignItems: 'center', marginBottom: 14,
    },
    actionBtn: {
        flex: 1, flexDirection: 'row',
        alignItems: 'center', justifyContent: 'center',
        gap: 8, paddingVertical: 13, borderRadius: 10,
    },
    actionBtnText: { color: C.white, fontWeight: '700', fontSize: 15 },
    modalBg: {
        flex: 1, backgroundColor: 'rgba(0,0,0,0.92)',
        alignItems: 'center', justifyContent: 'center',
    },
    modalImage: { width: '95%', height: '80%' },
    modalClose: {
        color: 'rgba(255,255,255,0.5)',
        fontSize: 13, marginTop: 16,
    },
});