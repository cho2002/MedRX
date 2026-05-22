import { View, Text, FlatList, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getDeliveries, updateDeliveryStatus } from '@/service/api';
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

function InnerDeliveriesScreen() {
    const { user } = useAuth();
    const [assignments, setAssignments] = useState<any[]>([]);
    const [loading, setLoading] = useState<number | null>(null);

    useEffect(() => {
        fetchDeliveries();
    }, []);

    const fetchDeliveries = async () => {
        try {
            const data = await getDeliveries();
            setAssignments(
                user?.role === 'deli_agent'
                    ? data.filter((d: any) => d.agent_id === user.id)
                    : data
            );
        } catch (err) {
            console.error(err);
        }
    };

    const handleStatusUpdate = async (
        orderId: number,
        action: 'DELIVERED' | 'FAILED',
        currentAttempts: number
    ) => {
        let newAttempts = currentAttempts;

        type DeliveryStatus =
            | 'ASSIGNED'
            | 'OUT_FOR_DELIVERY'
            | 'DELIVERED'
            | 'FAILED';

        let finalStatus: DeliveryStatus = action;

        if (action === 'FAILED') {
            newAttempts = currentAttempts + 1;
            finalStatus = 'FAILED';
        }

        setLoading(orderId);

        try {
            setAssignments(prev =>
                prev.map(item => {
                    if (item.order_id !== orderId) return item;

                    let uiStatus = item.delivery_status;

                    if (action === 'DELIVERED') {
                        uiStatus = 'DELIVERED';
                    } else {
                        uiStatus =
                            newAttempts >= 3
                                ? 'FAILED'
                                : 'OUT_FOR_DELIVERY';
                    }

                    return {
                        ...item,
                        status: uiStatus,
                        delivery_status: uiStatus,
                        attempts: newAttempts,
                    };
                })
            );

            // API call
            await updateDeliveryStatus(orderId, finalStatus, newAttempts, user!.id);

            await fetchDeliveries();

        } catch (err) {
            console.error(err);
            await fetchDeliveries();
        } finally {
            setLoading(null);
        }
    };
    if (!user) return null;

    const isAgent = user.role === 'deli_agent';

    return (
        <View style={S.screen}>
            <View style={styles.header}>
                <Text style={S.pageTitle}>
                    {isAgent ? 'My Deliveries' : 'Delivery Management'}
                </Text>
                <Text style={S.pageSubtitle}>
                    {assignments.length} assignments
                </Text>
            </View>

            <FlatList
                data={assignments}
                keyExtractor={item => item.order_id.toString()}
                contentContainerStyle={{ padding: 16 }}
                renderItem={({ item }) => {
                    const deliveryStatus = item.delivery_status || item.status;
                    const attempts = item.attempts ?? 0;

                    const isActive =
                        deliveryStatus === 'ASSIGNED' ||
                        deliveryStatus === 'OUT_FOR_DELIVERY';

                    const isLoadingThis = loading === item.order_id;
                    const isFinalAttempt = attempts >= 2;

                    return (
                        <View style={S.card}>
                            <View style={styles.rowBetween}>
                                <Text style={S.name}>Order #{item.order_id}</Text>
                                <StatusBadge status={deliveryStatus} />
                            </View>

                            {!isAgent && (
                                <Text style={S.small}>
                                    Agent: {item.agent_name || 'Unassigned'}
                                </Text>
                            )}

                            <Text style={[S.small, { marginTop: 2 }]}>
                                Customer: {item.customer_name || 'N/A'}
                            </Text>

                            <View style={styles.rowBetween}>
                                <Text style={S.tiny}>
                                    Attempts: {attempts}
                                    {isAgent && isActive && isFinalAttempt
                                        ? ' — next fail returns order'
                                        : ''}
                                </Text>

                                <Text style={{ fontWeight: '700', color: C.green }}>
                                    ₹{item.earning}
                                </Text>
                            </View>

                            {/* ✅ ACTION BUTTONS */}
                            {isAgent && isActive && (
                                <View style={styles.btnRow}>
                                    <Pressable
                                        style={[
                                            styles.actionBtn,
                                            { backgroundColor: C.green },
                                            isLoadingThis && { opacity: 0.6 },
                                        ]}
                                        disabled={isLoadingThis}
                                        onPress={() =>
                                            handleStatusUpdate(
                                                item.order_id,
                                                'DELIVERED',
                                                attempts
                                            )
                                        }
                                    >
                                        {isLoadingThis ? (
                                            <ActivityIndicator color={C.white} />
                                        ) : (
                                            <Text style={styles.actionBtnText}>
                                                ✓ Delivered
                                            </Text>
                                        )}
                                    </Pressable>

                                    <Pressable
                                        style={[
                                            styles.actionBtn,
                                            {
                                                backgroundColor: isFinalAttempt
                                                    ? '#b91c1c'
                                                    : C.red,
                                            },
                                            isLoadingThis && { opacity: 0.6 },
                                        ]}
                                        disabled={isLoadingThis}
                                        onPress={() =>
                                            handleStatusUpdate(
                                                item.order_id,
                                                'FAILED',
                                                attempts
                                            )
                                        }
                                    >
                                        {isLoadingThis ? (
                                            <ActivityIndicator color={C.white} />
                                        ) : (
                                            <Text style={styles.actionBtnText}>
                                                {isFinalAttempt
                                                    ? '✗ Final Fail'
                                                    : '✗ Failed'}
                                            </Text>
                                        )}
                                    </Pressable>
                                </View>
                            )}

                            {/* ✅ FINAL STATUS MESSAGE */}
                            {isAgent && !isActive && (
                                <Text
                                    style={[
                                        S.tiny,
                                        {
                                            marginTop: 10,
                                            fontStyle: 'italic',
                                            color: C.gray500,
                                        },
                                    ]}
                                >
                                    {deliveryStatus === 'DELIVERED'
                                        ? '✓ Successfully delivered'
                                        : deliveryStatus === 'FAILED'
                                            ? 'Returned after max attempts'
                                            : ''}
                                </Text>
                            )}
                        </View>
                    );
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        backgroundColor: C.white,
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: C.gray100,
    },
    rowBetween: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 8,
    },
    btnRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 14,
    },
    actionBtn: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 10,
    },
    actionBtnText: {
        color: C.white,
        fontWeight: '700',
        fontSize: 15,
    },
});

export default function DeliveriesScreenPage() {
    return (
        <SidebarLayout>
            <InnerDeliveriesScreen />
        </SidebarLayout>
    );
}