import { View, Text, FlatList, Pressable, StyleSheet, Alert } from 'react-native';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getDeliveries, getAgents, assignDelivery, updateDeliveryStatus } from '@/service/api';
import { C, S, statusBadgeStyle } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';
import { ChevronDown, ChevronUp, Truck, UserCheck } from 'lucide-react-native';

function StatusBadge({ status }: { status: string }) {
    const { bg, text } = statusBadgeStyle(status);
    return (
        <View style={[S.badge, { backgroundColor: bg }]}>
            <Text style={[S.badgeText, { color: text }]}>{status}</Text>
        </View>
    );
}

function StatCard({ label, value }: any) {
    return (
        <View style={[S.statCard, { margin: 4 }]}>
            <Text style={S.label}>{label}</Text>
            <Text style={S.value}>{value}</Text>
        </View>
    );
}

function InnerDeliveryAssignmentScreen() {
    const { user } = useAuth();
    const [deliveries, setDeliveries] = useState<any[]>([]);
    const [agents, setAgents] = useState<any[]>([]);
    const [expanded, setExpanded] = useState<number | null>(null);
    const [loading, setLoading] = useState<number | null>(null);

    useEffect(() => { fetchData(); }, []);

    const fetchData = async () => {
        try {
            const [d, a] = await Promise.all([getDeliveries(), getAgents()]);
            setDeliveries(d);
            setAgents(a);
        } catch (err) { console.error(err); }
    };

    if (!user) return null;

    const awaiting = deliveries.filter(d => !d.delivery_status).length;
    const active = deliveries.filter(d =>
        d.delivery_status === 'ASSIGNED' || d.delivery_status === 'OUT_FOR_DELIVERY'
    ).length;
    const delivered = deliveries.filter(d => d.delivery_status === 'DELIVERED').length;
    const failed = deliveries.filter(d => d.delivery_status === 'FAILED').length;

    const handleAssign = async (orderId: number, agentId: number, agentName: string) => {
        setLoading(orderId);
        try {
            await assignDelivery(orderId, agentId);
            await fetchData();
            Alert.alert('Success', `Order #${orderId} assigned to ${agentName}`);
            setExpanded(null);
        } catch (err) {
            Alert.alert('Error', 'Failed to assign delivery agent');
        } finally {
            setLoading(null);
        }
    };

    const handleStatusUpdate = async (orderId: number, status: string, currentAttempts: number, agentId: number) => {
        const newAttempts = status === 'FAILED' ? currentAttempts + 1 : currentAttempts;
        setLoading(orderId);
        try {
            // FIX: added agentId as 4th argument — previously missing, so wallet/status updates failed silently
            await updateDeliveryStatus(orderId, status, newAttempts, agentId);
            await fetchData();
        } catch (err) {
            Alert.alert('Error', 'Failed to update delivery status');
        } finally {
            setLoading(null);
        }
    };

    return (
        <View style={S.screen}>
            <View style={styles.header}>
                <Text style={S.pageTitle}>Delivery Assignment</Text>
                <Text style={S.pageSubtitle}>Assign agents and manage deliveries</Text>
            </View>

            {/* Stats */}
            <View style={[S.wrap, { padding: 16, paddingBottom: 0 }]}>
                <StatCard label="Awaiting" value={awaiting} />
                <StatCard label="In Transit" value={active} />
                <StatCard label="Delivered" value={delivered} />
                <StatCard label="Failed" value={failed} />
            </View>

            <FlatList
                data={deliveries}
                keyExtractor={item => item.order_id.toString()}
                contentContainerStyle={{ padding: 16 }}
                renderItem={({ item }) => {
                    const isExpanded = expanded === item.order_id;

                    // FIX: 'ASSIGNED' added back to canAssign so admin can reassign an already-assigned order
                    const canAssign = !item.delivery_status ||
                        item.delivery_status === 'ASSIGNED' ||
                        item.delivery_status === 'FAILED';

                    // FIX: 'ASSIGNED' removed from isActive — admin's status override buttons
                    // (Delivered/Failed) should only show for OUT_FOR_DELIVERY, not ASSIGNED.
                    // Marking delivered/failed for ASSIGNED orders is the agent's responsibility.
                    const isActive = item.delivery_status === 'OUT_FOR_DELIVERY';

                    // FIX: also include the currently-assigned agent (who is BUSY) so admin can
                    // reassign the same agent to the same order if needed
                    const availableAgents = agents.filter(
                        a => a.current_status?.trim().toUpperCase() === 'AVAILABLE' || a.id === item.agent_id
                    );

                    return (
                        <View style={S.card}>
                            {/* Header */}
                            <Pressable
                                onPress={() => setExpanded(isExpanded ? null : item.order_id)}
                                style={S.rowBetween}
                            >
                                <View style={{ flex: 1 }}>
                                    <Text style={S.name}>Order #{item.order_id}</Text>
                                    <Text style={S.small}>{item.customer_name}</Text>
                                    {item.agent_name && (
                                        <Text style={[S.small, { color: C.green }]}>
                                            Agent: {item.agent_name}
                                        </Text>
                                    )}
                                </View>
                                <View style={[S.row, { gap: 8 }]}>
                                    <StatusBadge status={item.delivery_status || 'UNASSIGNED'} />
                                    {isExpanded
                                        ? <ChevronUp size={16} color={C.gray500} />
                                        : <ChevronDown size={16} color={C.gray500} />
                                    }
                                </View>
                            </Pressable>

                            <View style={[S.rowBetween, { marginTop: 8 }]}>
                                <Text style={S.tiny}>Attempts: {item.attempts}</Text>
                                <Text style={{ fontWeight: '700', color: C.green }}>
                                    ₹{item.earning}
                                </Text>
                            </View>

                            {/* Expanded Actions */}
                            {isExpanded && (
                                <View style={styles.actionBox}>

                                    {/* Assign / Reassign Agent */}
                                    {canAssign && (
                                        <View>
                                            <Text style={[S.small, { fontWeight: '700', marginBottom: 8 }]}>
                                                {item.delivery_status === 'ASSIGNED'
                                                    ? 'Reassign Agent:'
                                                    : 'Assign Available Agent:'}
                                            </Text>
                                            {availableAgents.length === 0 ? (
                                                <Text style={[S.small, { color: C.red }]}>
                                                    No available agents right now
                                                </Text>
                                            ) : (
                                                availableAgents.map(agent => (
                                                    <View key={agent.id} style={styles.agentRow}>
                                                        <View style={S.row}>
                                                            <View style={[S.iconBox, { marginRight: 10 }]}>
                                                                <UserCheck size={16} color={C.green} />
                                                            </View>
                                                            <View>
                                                                <Text style={S.bold}>{agent.name}</Text>
                                                                <Text style={S.tiny}>
                                                                    {agent.vehicle_plate_number}
                                                                </Text>
                                                            </View>
                                                        </View>
                                                        <Pressable
                                                            style={[styles.assignBtn,
                                                                loading === item.order_id && { opacity: 0.6 }]}
                                                            disabled={loading === item.order_id}
                                                            onPress={() => handleAssign(
                                                                item.order_id, agent.id, agent.name
                                                            )}
                                                        >
                                                            <Truck size={13} color={C.white} />
                                                            <Text style={styles.assignBtnText}>
                                                                {loading === item.order_id
                                                                    ? 'Assigning...' : 'Assign'}
                                                            </Text>
                                                        </Pressable>
                                                    </View>
                                                ))
                                            )}
                                        </View>
                                    )}

                                    {/* Update Status — admin override for OUT_FOR_DELIVERY only */}
                                    {isActive && (
                                        <View style={{ marginTop: canAssign ? 12 : 0 }}>
                                            <Text style={[S.small, { fontWeight: '700', marginBottom: 8 }]}>
                                                Update Status:
                                            </Text>
                                            <View style={[S.row, { gap: 10 }]}>
                                                <Pressable
                                                    style={[styles.statusBtn, { backgroundColor: C.green }]}
                                                    onPress={() => handleStatusUpdate(
                                                        item.order_id, 'DELIVERED', item.attempts, item.agent_id
                                                    )}
                                                >
                                                    <Text style={styles.statusBtnText}>✓ Delivered</Text>
                                                </Pressable>
                                                <Pressable
                                                    style={[styles.statusBtn, { backgroundColor: C.red }]}
                                                    onPress={() => handleStatusUpdate(
                                                        item.order_id, 'FAILED', item.attempts, item.agent_id
                                                    )}
                                                >
                                                    <Text style={styles.statusBtnText}>
                                                        {item.attempts >= 2 ? '✗ Final Fail' : '✗ Failed'}
                                                    </Text>
                                                </Pressable>
                                            </View>
                                            {item.attempts > 0 && (
                                                <Text style={[S.tiny, { marginTop: 6, color: C.gray500 }]}>
                                                    Attempt {item.attempts}/3
                                                    {item.attempts >= 2 ? ' — next fail returns order' : ''}
                                                </Text>
                                            )}
                                        </View>
                                    )}

                                </View>
                            )}
                        </View>
                    );
                }}
                ListEmptyComponent={
                    <View style={{ padding: 40, alignItems: 'center' }}>
                        <Text style={S.body}>No deliveries found</Text>
                    </View>
                }
            />
        </View>
    );
}

export default function DeliveryAssignmentPage() {
    return (
        <SidebarLayout>
            <InnerDeliveryAssignmentScreen />
        </SidebarLayout>
    );
}

const styles = StyleSheet.create({
    header: {
        backgroundColor: C.white, padding: 16,
        borderBottomWidth: 1, borderBottomColor: C.gray100,
    },
    actionBox: {
        marginTop: 14, paddingTop: 14,
        borderTopWidth: 1, borderTopColor: C.gray100,
    },
    agentRow: {
        flexDirection: 'row', alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: C.gray50,
        borderRadius: 10, padding: 12, marginBottom: 8,
    },
    assignBtn: {
        backgroundColor: C.green, flexDirection: 'row',
        alignItems: 'center', gap: 6,
        paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8,
    },
    assignBtnText: { color: C.white, fontWeight: '700', fontSize: 13 },
    statusBtn: {
        flex: 1, paddingVertical: 10,
        borderRadius: 8, alignItems: 'center',
    },
    statusBtnText: { color: C.white, fontWeight: '700' },
});