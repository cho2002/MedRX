import { View, Text, FlatList, Pressable, StyleSheet, Alert } from 'react-native';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getResolutions, updateResolutionStatus } from '@/service/api';
import { C, S, statusBadgeStyle } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';
import { CheckCircle, XCircle, ChevronDown, ChevronUp } from 'lucide-react-native';

function StatusBadge({ status }: { status: string }) {
    const { bg, text } = statusBadgeStyle(status);
    return (
        <View style={[S.badge, { backgroundColor: bg }]}>
            <Text style={[S.badgeText, { color: text }]}>{status}</Text>
        </View>
    );
}

function InnerComplaintsScreen() {
    const { user } = useAuth();
    const [resolutions, setResolutions] = useState<any[]>([]);
    const [expanded, setExpanded] = useState<string | null>(null);
    const [loading, setLoading] = useState<string | null>(null);

    useEffect(() => { fetchComplaints(); }, []);

    const fetchComplaints = async () => {
        try {
            const data = await getResolutions();
            setResolutions(
                user?.role === 'customer'
                    ? data.filter((r: any) => r.customer_id === user.id)
                    : data
            );
        } catch (err) { console.error(err); }
    };

    if (!user) return null;

    const isAdmin = user.role === 'admin';

    const handleAction = async (
        orderId: number,
        resolutionNo: number,
        status: string
    ) => {
        const key = `${orderId}-${resolutionNo}`;
        setLoading(key);
        try {
            setResolutions(prev =>
                prev.map(item =>
                    item.order_id === orderId && item.resolution_no === resolutionNo
                        ? { ...item, status }
                        : item
                )
            );
            await updateResolutionStatus(orderId, resolutionNo, status);
            await fetchComplaints();
            Alert.alert('Success', `Complaint ${status.toLowerCase()}`);
            setExpanded(null);
        } catch (err) {
            Alert.alert('Error', 'Failed to update complaint status');
        } finally {
            setLoading(null);
        }
    };

    // Stats
    const pending = resolutions.filter(r => r.status === 'PENDING').length;
    const approved = resolutions.filter(r => r.status === 'APPROVED').length;
    const rejected = resolutions.filter(r => r.status === 'REJECTED').length;

    return (
        <View style={S.screen}>
            <View style={styles.header}>
                <Text style={S.pageTitle}>
                    {isAdmin ? 'Complaint Management' : 'My Complaints'}
                </Text>
                <Text style={S.pageSubtitle}>{resolutions.length} complaints</Text>
            </View>

            {/* Stats for admin */}
            {isAdmin && (
                <View style={[S.wrap, { padding: 16, paddingBottom: 0 }]}>
                    <View style={[S.statCard, { margin: 4 }]}>
                        <Text style={S.label}>Pending</Text>
                        <Text style={[S.value, { color: C.yellow }]}>{pending}</Text>
                    </View>
                    <View style={[S.statCard, { margin: 4 }]}>
                        <Text style={S.label}>Approved</Text>
                        <Text style={[S.value, { color: C.green }]}>{approved}</Text>
                    </View>
                    <View style={[S.statCard, { margin: 4 }]}>
                        <Text style={S.label}>Rejected</Text>
                        <Text style={[S.value, { color: C.red }]}>{rejected}</Text>
                    </View>
                </View>
            )}

            <FlatList
                data={resolutions}
                keyExtractor={item => `${item.order_id}-${item.resolution_no}`}
                contentContainerStyle={{ padding: 16 }}
                renderItem={({ item }) => {
                    const key = `${item.order_id}-${item.resolution_no}`;
                    const isExpanded = expanded === key;
                    const isPending = item.status === 'PENDING';

                    return (
                        <View style={S.card}>
                            {/* Header */}
                            <Pressable
                                onPress={() => isAdmin && isPending
                                    ? setExpanded(isExpanded ? null : key)
                                    : null
                                }
                                style={S.rowBetween}
                            >
                                <View style={{ flex: 1 }}>
                                    <Text style={S.name}>Order #{item.order_id}</Text>
                                    {isAdmin && item.customer_name && (
                                        <Text style={S.small}>{item.customer_name}</Text>
                                    )}
                                </View>
                                <View style={[S.row, { gap: 8 }]}>
                                    <StatusBadge status={item.status} />
                                    {isAdmin && isPending && (
                                        isExpanded
                                            ? <ChevronUp size={16} color={C.gray500} />
                                            : <ChevronDown size={16} color={C.gray500} />
                                    )}
                                </View>
                            </Pressable>

                            {/* Type badge */}
                            <View style={styles.typeBadge}>
                                <Text style={styles.typeText}>{item.resolution_type}</Text>
                            </View>

                            <Text style={[S.body, { marginTop: 8 }]}>
                                {item.description}
                            </Text>

                            <Text style={[S.tiny, { marginTop: 6 }]}>
                                {new Date(item.created_at).toLocaleDateString()}
                            </Text>

                            {/* Admin Actions */}
                            {isAdmin && isExpanded && isPending && (
                                <View style={styles.actionBox}>
                                    <Text style={[S.small, { fontWeight: '700', marginBottom: 10 }]}>
                                        Take Action:
                                    </Text>
                                    <View style={[S.row, { gap: 10 }]}>
                                        <Pressable
                                            style={[styles.actionBtn, { backgroundColor: C.green }]}
                                            disabled={loading === key}
                                            onPress={() => handleAction(
                                                item.order_id,
                                                item.resolution_no,
                                                'APPROVED'
                                            )}
                                        >
                                            <CheckCircle size={14} color={C.white} />
                                            <Text style={styles.actionBtnText}>
                                                {loading === key ? 'Processing...' : 'Approve'}
                                            </Text>
                                        </Pressable>

                                        <Pressable
                                            style={[styles.actionBtn, { backgroundColor: C.red }]}
                                            disabled={loading === key}
                                            onPress={() => handleAction(
                                                item.order_id,
                                                item.resolution_no,
                                                'REJECTED'
                                            )}
                                        >
                                            <XCircle size={14} color={C.white} />
                                            <Text style={styles.actionBtnText}>Reject</Text>
                                        </Pressable>

                                        <Pressable
                                            style={[styles.actionBtn, { backgroundColor: C.blue }]}
                                            disabled={loading === key}
                                            onPress={() => handleAction(
                                                item.order_id,
                                                item.resolution_no,
                                                'COMPLETED'
                                            )}
                                        >
                                            <CheckCircle size={14} color={C.white} />
                                            <Text style={styles.actionBtnText}>Complete</Text>
                                        </Pressable>
                                    </View>
                                </View>
                            )}
                        </View>
                    );
                }}
                ListEmptyComponent={
                    <View style={{ padding: 40, alignItems: 'center' }}>
                        <Text style={S.body}>No complaints found</Text>
                    </View>
                }
            />
        </View>
    );
}

export default function ComplaintsPage() {
    return (
        <SidebarLayout>
            <InnerComplaintsScreen />
        </SidebarLayout>
    );
}

const styles = StyleSheet.create({
    header: {
        backgroundColor: C.white, padding: 16,
        borderBottomWidth: 1, borderBottomColor: C.gray100,
    },
    typeBadge: {
        backgroundColor: C.blueLight,
        alignSelf: 'flex-start',
        paddingHorizontal: 8, paddingVertical: 3,
        borderRadius: 6, marginTop: 6,
    },
    typeText: { fontSize: 11, fontWeight: '700', color: C.blue },
    actionBox: {
        marginTop: 14, paddingTop: 14,
        borderTopWidth: 1, borderTopColor: C.gray100,
    },
    actionBtn: {
        flex: 1, flexDirection: 'row',
        alignItems: 'center', justifyContent: 'center',
        gap: 6, paddingVertical: 10,
        borderRadius: 8,
    },
    actionBtnText: { color: C.white, fontWeight: '700', fontSize: 13 },
});
