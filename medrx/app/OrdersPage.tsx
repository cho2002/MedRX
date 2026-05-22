import { View, Text, FlatList, Pressable, StyleSheet, Alert, Modal, TextInput, ActivityIndicator, ScrollView } from 'react-native';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getOrders, getOrderItems, updateOrderStatus, lodgeComplaint, getAgents, assignDelivery } from '@/service/api';
import { C, S, statusBadgeStyle } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';
import { CheckCircle, XCircle, ChevronDown, ChevronUp, MessageCircle, RefreshCw, RotateCcw, Truck, User } from 'lucide-react-native';

function StatusBadge({ status }: { status: string }) {
    const { bg, text } = statusBadgeStyle(status);
    return (
        <View style={[S.badge, { backgroundColor: bg }]}>
            <Text style={[S.badgeText, { color: text }]}>{status}</Text>
        </View>
    );
}

function InnerOrdersScreen() {
    const { user } = useAuth();
    const [orders, setOrders] = useState<any[]>([]);
    const [orderItems, setOrderItems] = useState<Record<number, any[]>>({});
    const [expanded, setExpanded] = useState<number | null>(null);
    const [loading, setLoading] = useState<number | null>(null);
    const [loadingItems, setLoadingItems] = useState<number | null>(null);

    // Complaint modal state
    const [complaintModal, setComplaintModal] = useState<any | null>(null);
    const [complaintType, setComplaintType] = useState<'COMPLAINT' | 'RETURN' | 'REFUND'>('COMPLAINT');
    const [complaintDesc, setComplaintDesc] = useState('');
    const [submittingComplaint, setSubmittingComplaint] = useState(false);

    // Agent assignment modal state
    const [assignModal, setAssignModal] = useState<any | null>(null); // order being assigned
    const [agents, setAgents] = useState<any[]>([]);
    const [selectedAgent, setSelectedAgent] = useState<number | null>(null);
    const [assigning, setAssigning] = useState(false);
    const [loadingAgents, setLoadingAgents] = useState(false);

    if (!user) return null;

    useEffect(() => { fetchOrders(); }, []);

    const fetchOrders = async () => {
        try {
            const data = await getOrders();
            setOrders(user.role === 'admin' ? data : data.filter((o: any) => o.customer_id === user.id));
        } catch (err) { console.error(err); }
    };

    const openAssignModal = async (order: any) => {
        setAssignModal(order);
        setSelectedAgent(null);
        setLoadingAgents(true);
        try {
            const data = await getAgents();
            setAgents(data.filter((a: any) => a.current_status === 'AVAILABLE'));
        } catch (err) { console.error(err); }
        finally { setLoadingAgents(false); }
    };

    const handleAssign = async () => {
        if (!selectedAgent || !assignModal) return;
        setAssigning(true);
        try {
            await assignDelivery(assignModal.order_id, selectedAgent);
            Alert.alert('Assigned', `Agent assigned to Order #${assignModal.order_id}`);
            setAssignModal(null);
            setSelectedAgent(null);
            await fetchOrders();
        } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to assign agent.');
        } finally { setAssigning(false); }
    };

    const handleExpand = async (orderId: number) => {
        if (expanded === orderId) { setExpanded(null); return; }
        setExpanded(orderId);
        if (!orderItems[orderId]) {
            setLoadingItems(orderId);
            try {
                const items = await getOrderItems(orderId);
                setOrderItems(prev => ({ ...prev, [orderId]: items }));
            } catch (err) { console.error(err); }
            finally { setLoadingItems(null); }
        }
    };

    const handleStatusUpdate = async (orderId: number, status: string) => {
        setLoading(orderId);
        try {
            await updateOrderStatus(orderId, status);
            await fetchOrders();
            Alert.alert('Success', `Order #${orderId} marked as ${status}`);
        } catch (err) {
            Alert.alert('Error', 'Failed to update order status');
        } finally { setLoading(null); setExpanded(null); }
    };

    const handleComplaintSubmit = async () => {
        if (!complaintDesc.trim()) {
            Alert.alert('Required', 'Please describe your issue.');
            return;
        }
        if (!complaintModal) return;
        setSubmittingComplaint(true);
        try {
            await lodgeComplaint({
                order_id: complaintModal.order_id,
                complaint_type: complaintType,
                description: complaintDesc.trim(),
            });
            Alert.alert('Submitted', 'Your complaint has been submitted. We will review it shortly.');
            setComplaintModal(null);
            setComplaintDesc('');
            setComplaintType('COMPLAINT');
        } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to submit complaint.');
        } finally { setSubmittingComplaint(false); }
    };

    const isAdmin = user.role === 'admin';

    const complaintTypeOptions: Array<{ type: 'COMPLAINT' | 'RETURN' | 'REFUND'; label: string; icon: any; color: string }> = [
        { type: 'COMPLAINT', label: 'Need Help', icon: MessageCircle, color: C.blue },
        { type: 'RETURN', label: 'Return', icon: RotateCcw, color: C.yellow },
        { type: 'REFUND', label: 'Refund', icon: RefreshCw, color: C.green },
    ];

    return (
        <View style={S.screen}>
            <View style={styles.header}>
                <Text style={S.pageTitle}>{isAdmin ? 'All Orders' : 'My Orders'}</Text>
                <Text style={S.pageSubtitle}>{orders.length} orders</Text>
            </View>

            <FlatList
                data={orders}
                keyExtractor={item => item.order_id.toString()}
                contentContainerStyle={{ padding: 16 }}
                renderItem={({ item }) => {
                    const isExpanded = expanded === item.order_id;
                    const isPending = item.status === 'PENDING';
                    const isApproved = item.status === 'APPROVED';
                    const isDelivered = item.status === 'DELIVERED';
                    const isLoadingThis = loading === item.order_id;
                    const oi = orderItems[item.order_id] || [];

                    return (
                        <View style={S.card}>
                            {/* Header row */}
                            <Pressable onPress={() => handleExpand(item.order_id)} style={S.rowBetween}>
                                <View style={{ flex: 1 }}>
                                    <Text style={S.name}>Order #{item.order_id}</Text>
                                    {isAdmin && <Text style={S.small}>{item.customer_name}</Text>}
                                    <Text style={[S.tiny, { marginTop: 2 }]}>
                                        {new Date(item.created_at).toLocaleDateString()}
                                    </Text>
                                </View>
                                <View style={[S.row, { gap: 8 }]}>
                                    <StatusBadge status={item.status} />
                                    {isExpanded
                                        ? <ChevronUp size={16} color={C.gray500} />
                                        : <ChevronDown size={16} color={C.gray500} />}
                                </View>
                            </Pressable>

                            {/* Payment + Total */}
                            <View style={[S.rowBetween, { marginTop: 10 }]}>
                                <View style={styles.payBadge}>
                                    <Text style={styles.payText}>{item.payment_mode}</Text>
                                </View>
                                <Text style={{ fontWeight: '700', fontSize: 16, color: C.green }}>
                                    ₹{Number(item.total_amt).toFixed(2)}
                                </Text>
                            </View>

                            {/* Expanded: Medicine Items */}
                            {isExpanded && (
                                <View style={styles.expandedBox}>
                                    {loadingItems === item.order_id ? (
                                        <ActivityIndicator color={C.green} style={{ marginVertical: 12 }} />
                                    ) : oi.length > 0 ? (
                                        <View style={{ marginBottom: 10 }}>
                                            <Text style={[S.small, { fontWeight: '700', marginBottom: 8 }]}>Items Ordered:</Text>
                                            {oi.map((med: any, idx: number) => (
                                                <View key={idx} style={[S.rowBetween, styles.medRow]}>
                                                    <View style={{ flex: 1 }}>
                                                        <Text style={[S.small, { fontWeight: '600' }]}>{med.name}</Text>
                                                        <Text style={S.tiny}>{med.category} {med.pre_required ? '· Rx' : ''}</Text>
                                                    </View>
                                                    <View style={{ alignItems: 'flex-end' }}>
                                                        <Text style={[S.small, { fontWeight: '700' }]}>×{med.quantity}</Text>
                                                        <Text style={[S.tiny, { color: C.green }]}>
                                                            ₹{(med.retail * med.quantity).toFixed(2)}
                                                        </Text>
                                                    </View>
                                                </View>
                                            ))}
                                            <View style={[S.rowBetween, { paddingTop: 8, borderTopWidth: 1, borderTopColor: C.gray100, marginTop: 4 }]}>
                                                <Text style={[S.small, { fontWeight: '700' }]}>Total Paid</Text>
                                                <Text style={[S.small, { fontWeight: '800', color: C.green }]}>₹{Number(item.total_amt).toFixed(2)}</Text>
                                            </View>
                                        </View>
                                    ) : (
                                        <Text style={[S.tiny, { color: C.gray500, marginBottom: 8 }]}>No item details available.</Text>
                                    )}

                                    {/* Customer: Complaint button (only for approved/delivered) */}
                                    {!isAdmin && (isApproved || isDelivered) && (
                                        <Pressable
                                            style={styles.complaintBtn}
                                            onPress={() => { setComplaintModal(item); setComplaintType('COMPLAINT'); setComplaintDesc(''); }}
                                        >
                                            <MessageCircle size={15} color={C.blue} />
                                            <Text style={styles.complaintBtnText}>Raise Complaint / Return / Refund</Text>
                                        </Pressable>
                                    )}

                                    {/* Admin Actions */}
                                    {isAdmin && (isPending || isApproved) && (
                                        <View style={styles.actionBox}>
                                            <Text style={[S.small, { marginBottom: 10, fontWeight: '600' }]}>Admin Actions</Text>
                                            <View style={[S.row, { gap: 10, flexWrap: 'wrap' }]}>
                                                {isPending && (
                                                    <Pressable
                                                        style={[styles.actionBtn, { backgroundColor: C.green }]}
                                                        disabled={isLoadingThis}
                                                        onPress={() => handleStatusUpdate(item.order_id, 'APPROVED')}
                                                    >
                                                        <CheckCircle size={14} color={C.white} />
                                                        <Text style={styles.actionBtnText}>{isLoadingThis ? '...' : 'Approve'}</Text>
                                                    </Pressable>
                                                )}
                                                {isPending && (
                                                    <Pressable
                                                        style={[styles.actionBtn, { backgroundColor: C.red }]}
                                                        disabled={isLoadingThis}
                                                        onPress={() => handleStatusUpdate(item.order_id, 'CANCELLED')}
                                                    >
                                                        <XCircle size={14} color={C.white} />
                                                        <Text style={styles.actionBtnText}>Cancel</Text>
                                                    </Pressable>
                                                )}
                                                {isApproved && (
                                                    <Pressable
                                                        style={[styles.actionBtn, { backgroundColor: C.blue }]}
                                                        disabled={isLoadingThis}
                                                        onPress={() => openAssignModal(item)}
                                                    >
                                                        <Truck size={14} color={C.white} />
                                                        <Text style={styles.actionBtnText}>Assign Agent</Text>
                                                    </Pressable>
                                                )}
                                            </View>
                                        </View>
                                    )}
                                </View>
                            )}
                        </View>
                    );
                }}
                ListEmptyComponent={
                    <View style={{ padding: 40, alignItems: 'center' }}>
                        <Text style={S.body}>No orders found</Text>
                    </View>
                }
            />

            {/* Assign Agent Modal */}
            <Modal visible={!!assignModal} transparent animationType="slide">
                <Pressable style={styles.modalBg} onPress={() => !assigning && setAssignModal(null)}>
                    <Pressable style={styles.modalBox} onPress={() => {}}>
                        <View style={[S.rowBetween, { marginBottom: 4 }]}>
                            <Text style={S.sectionTitle}>Assign Delivery Agent</Text>
                            <Truck size={20} color={C.blue} />
                        </View>
                        <Text style={[S.small, { color: C.gray500, marginBottom: 16 }]}>
                            Order #{assignModal?.order_id} · {assignModal?.customer_name}
                        </Text>

                        {loadingAgents ? (
                            <ActivityIndicator color={C.green} style={{ marginVertical: 24 }} />
                        ) : agents.length === 0 ? (
                            <View style={styles.noAgentBox}>
                                <User size={32} color={C.gray400} />
                                <Text style={[S.small, { color: C.gray500, marginTop: 8, textAlign: 'center' }]}>
                                    No available agents right now.{"\n"}Please try again later.
                                    </Text>
                                    </View>
                                    ) : (
                                    <>
                                    <Text style={[S.small, { fontWeight: '600', marginBottom: 10 }]}>
                                    Available Agents ({agents.length})
                                </Text>
                                <ScrollView style={{ maxHeight: 260 }} showsVerticalScrollIndicator={false}>
                                    {agents.map((agent: any) => {
                                        const isSelected = selectedAgent === agent.id;
                                        return (
                                            <Pressable
                                                key={agent.id}
                                                style={[styles.agentRow, isSelected && styles.agentRowSelected]}
                                                onPress={() => setSelectedAgent(agent.id)}
                                            >
                                                <View style={[styles.agentAvatar, isSelected && { backgroundColor: C.green }]}>
                                                    <User size={16} color={isSelected ? C.white : C.gray500} />
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={[S.small, { fontWeight: '700', color: isSelected ? C.green : C.gray800 }]}>
                                                        {agent.name}
                                                    </Text>
                                                    <Text style={S.tiny}>{agent.vehicle_plate_number}</Text>
                                                </View>
                                                <View style={[styles.agentStatus, { backgroundColor: C.greenLight }]}>
                                                    <Text style={[styles.agentStatusText, { color: C.green }]}>AVAILABLE</Text>
                                                </View>
                                            </Pressable>
                                        );
                                    })}
                                </ScrollView>

                                <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                                    <Pressable
                                        style={[S.btnPrimary, { flex: 1, opacity: (!selectedAgent || assigning) ? 0.5 : 1 }]}
                                        onPress={handleAssign}
                                        disabled={!selectedAgent || assigning}
                                    >
                                        {assigning
                                            ? <ActivityIndicator color={C.white} size="small" />
                                            : <Text style={S.btnPrimaryText}>Confirm Assignment</Text>
                                        }
                                    </Pressable>
                                    <Pressable
                                        style={[styles.cancelBtn, { flex: 1 }]}
                                        onPress={() => setAssignModal(null)}
                                        disabled={assigning}
                                    >
                                        <Text style={styles.cancelBtnText}>Cancel</Text>
                                    </Pressable>
                                </View>
                            </>
                            )}
                    </Pressable>
                </Pressable>
            </Modal>

            {/* Complaint Modal */}
            <Modal visible={!!complaintModal} transparent animationType="slide">
                <Pressable style={styles.modalBg} onPress={() => !submittingComplaint && setComplaintModal(null)}>
                    <Pressable style={styles.modalBox} onPress={() => {}}>
                        <Text style={[S.sectionTitle, { marginBottom: 4 }]}>Raise a Request</Text>
                        <Text style={[S.small, { color: C.gray500, marginBottom: 16 }]}>
                            Order #{complaintModal?.order_id}
                        </Text>

                        {/* Type selector */}
                        <Text style={[S.small, { fontWeight: '600', marginBottom: 8 }]}>Request Type</Text>
                        <View style={[S.row, { gap: 8, marginBottom: 16, flexWrap: 'wrap' }]}>
                            {complaintTypeOptions.map(opt => {
                                const Icon = opt.icon;
                                const active = complaintType === opt.type;
                                return (
                                    <Pressable
                                        key={opt.type}
                                        style={[styles.typeBtn, active && { backgroundColor: opt.color, borderColor: opt.color }]}
                                        onPress={() => setComplaintType(opt.type)}
                                    >
                                        <Icon size={14} color={active ? C.white : opt.color} />
                                        <Text style={[styles.typeBtnText, active && { color: C.white }]}>{opt.label}</Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <Text style={[S.small, { fontWeight: '600', marginBottom: 6 }]}>Describe your issue</Text>
                        <TextInput
                            style={[S.input, { minHeight: 80, textAlignVertical: 'top' }]}
                            placeholder="Please describe your issue in detail..."
                            value={complaintDesc}
                            onChangeText={setComplaintDesc}
                            multiline
                            numberOfLines={4}
                            placeholderTextColor={C.gray400}
                        />

                        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                            <Pressable
                                style={[S.btnPrimary, { flex: 1, opacity: submittingComplaint ? 0.6 : 1 }]}
                                onPress={handleComplaintSubmit}
                                disabled={submittingComplaint}
                            >
                                {submittingComplaint
                                    ? <ActivityIndicator color={C.white} size="small" />
                                    : <Text style={S.btnPrimaryText}>Submit</Text>
                                }
                            </Pressable>
                            <Pressable
                                style={[styles.cancelBtn, { flex: 1 }]}
                                onPress={() => setComplaintModal(null)}
                                disabled={submittingComplaint}
                            >
                                <Text style={styles.cancelBtnText}>Cancel</Text>
                            </Pressable>
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>
        </View>
);
}

export default function OrdersPage() {
    return (
        <SidebarLayout>
            <InnerOrdersScreen />
        </SidebarLayout>
    );
}

const styles = StyleSheet.create({
    header: { backgroundColor: C.white, padding: 16, borderBottomWidth: 1, borderBottomColor: C.gray100 },
    payBadge: { backgroundColor: C.gray100, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    payText: { fontSize: 12, color: C.gray600 as any, fontWeight: '600' },
    expandedBox: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.gray100 },
    medRow: {
        paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.gray50,
            alignItems: 'flex-start',
    },
    complaintBtn: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
            paddingVertical: 10, paddingHorizontal: 14,
            backgroundColor: C.blueLight, borderRadius: 10, marginTop: 8,
    },
    complaintBtnText: { color: C.blue, fontWeight: '700', fontSize: 13 },
    actionBox: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.gray100 },
    actionBtn: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
            paddingVertical: 9, paddingHorizontal: 16, borderRadius: 8,
    },
    actionBtnText: { color: C.white, fontWeight: '700', fontSize: 13 },
    modalBg: {
        flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
            alignItems: 'center', justifyContent: 'flex-end',
    },
    modalBox: {
        backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24,
            padding: 24, width: '100%',
    },
    typeBtn: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
            paddingVertical: 8, paddingHorizontal: 14,
            borderRadius: 20, borderWidth: 1.5, borderColor: C.gray200,
            backgroundColor: C.white,
    },
    typeBtnText: { fontSize: 13, fontWeight: '600', color: C.gray600 as any },
    cancelBtn: {
        backgroundColor: C.gray100, paddingVertical: 14,
            borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    },
    cancelBtnText: { color: C.gray500, fontWeight: '700', fontSize: 15 },
    noAgentBox: {
        alignItems: 'center', paddingVertical: 32,
            backgroundColor: C.gray50, borderRadius: 12,
    },
    agentRow: {
        flexDirection: 'row', alignItems: 'center', gap: 12,
            padding: 12, borderRadius: 12, marginBottom: 8,
            borderWidth: 1.5, borderColor: C.gray100, backgroundColor: C.white,
    },
    agentRowSelected: { borderColor: C.green, backgroundColor: C.greenLight },
    agentAvatar: {
        width: 36, height: 36, borderRadius: 18,
            backgroundColor: C.gray100, alignItems: 'center', justifyContent: 'center',
    },
    agentStatus: {
        paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6,
    },
    agentStatusText: { fontSize: 10, fontWeight: '700' },
});