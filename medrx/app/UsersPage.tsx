import { View, Text, FlatList, Pressable, TextInput, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { getUsers } from '@/service/api';
import { C, S } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';
import { ChevronDown, ChevronUp, Search } from 'lucide-react-native';

const roleStyle: any = {
    admin:      { bg: C.gray800, text: C.white },
    customer:   { bg: C.blueLight, text: C.blue },
    doctor:     { bg: C.yellowLight, text: C.yellow },
    supplier:   { bg: C.gray100, text: C.black },
    deli_agent: { bg: C.greenLight, text: C.greenDark },
};

function InnerUsersScreen() {
    const [users, setUsers] = useState<any[]>([]);
    const [search, setSearch] = useState('');
    const [expanded, setExpanded] = useState<number | null>(null);
    const [filterRole, setFilterRole] = useState<string | null>(null);

    useEffect(() => {
        getUsers().then(setUsers).catch(console.error);
    }, []);

    const roles = ['admin', 'customer', 'doctor', 'supplier', 'deli_agent'];

    const filtered = users.filter(u => {
        const matchSearch = u.name.toLowerCase().includes(search.toLowerCase()) ||
            u.email.toLowerCase().includes(search.toLowerCase());
        const matchRole = !filterRole || u.role === filterRole;
        return matchSearch && matchRole;
    });

    // Stats
    const roleCounts: any = {};
    roles.forEach(r => { roleCounts[r] = users.filter(u => u.role === r).length; });

    return (
        <View style={S.screen}>
            <View style={styles.header}>
                <Text style={S.pageTitle}>User Management</Text>
                <Text style={S.pageSubtitle}>{users.length} total users</Text>
            </View>

            {/* Role filter chips */}
            <View style={styles.filterRow}>
                <Pressable
                    style={[styles.chip, !filterRole && styles.chipActive]}
                    onPress={() => setFilterRole(null)}
                >
                    <Text style={[styles.chipText, !filterRole && styles.chipTextActive]}>
                        All ({users.length})
                    </Text>
                </Pressable>
                {roles.map(role => (
                    <Pressable
                        key={role}
                        style={[styles.chip, filterRole === role && styles.chipActive]}
                        onPress={() => setFilterRole(filterRole === role ? null : role)}
                    >
                        <Text style={[styles.chipText, filterRole === role && styles.chipTextActive]}>
                            {role.replace('_', ' ')} ({roleCounts[role]})
                        </Text>
                    </Pressable>
                ))}
            </View>

            {/* Search */}
            <View style={styles.searchRow}>
                <Search size={16} color={C.gray400} />
                <TextInput
                    placeholder="Search by name or email..."
                    value={search}
                    onChangeText={setSearch}
                    style={styles.searchInput}
                    placeholderTextColor={C.gray400}
                />
            </View>

            <FlatList
                data={filtered}
                keyExtractor={item => item.id.toString()}
                contentContainerStyle={{ padding: 16 }}
                renderItem={({ item }) => {
                    const rs = roleStyle[item.role] || { bg: C.gray100, text: C.gray600 };
                    const isExpanded = expanded === item.id;

                    return (
                        <View style={S.card}>
                            <Pressable
                                onPress={() => setExpanded(isExpanded ? null : item.id)}
                                style={S.rowBetween}
                            >
                                <View style={S.row}>
                                    {/* Avatar */}
                                    <View style={[styles.avatar, { backgroundColor: rs.bg }]}>
                                        <Text style={[styles.avatarText, { color: rs.text }]}>
                                            {item.name.charAt(0).toUpperCase()}
                                        </Text>
                                    </View>
                                    <View style={{ marginLeft: 12 }}>
                                        <Text style={S.name}>{item.name}</Text>
                                        <Text style={S.small}>{item.email}</Text>
                                    </View>
                                </View>
                                <View style={[S.row, { gap: 8 }]}>
                                    <View style={[S.badge, { backgroundColor: rs.bg }]}>
                                        <Text style={[S.badgeText, { color: rs.text }]}>
                                            {item.role.replace('_', ' ')}
                                        </Text>
                                    </View>
                                    {isExpanded
                                        ? <ChevronUp size={16} color={C.gray500} />
                                        : <ChevronDown size={16} color={C.gray500} />
                                    }
                                </View>
                            </Pressable>

                            {/* Expanded Details */}
                            {isExpanded && (
                                <View style={styles.detailBox}>
                                    <View style={styles.detailGrid}>
                                        <DetailRow label="ID" value={`#${item.id}`} />
                                        <DetailRow label="Phone" value={item.phone} />
                                        <DetailRow label="Address" value={item.address || 'N/A'} />
                                        <DetailRow label="Gender" value={item.gender || 'N/A'} />
                                        <DetailRow
                                            label="Date of Birth"
                                            value={item.dob
                                                ? new Date(item.dob).toLocaleDateString()
                                                : 'N/A'}
                                        />
                                        <DetailRow
                                            label="Wallet Balance"
                                            value={`₹${Number(item.wallet_bal || 0).toFixed(2)}`}
                                            highlight
                                        />
                                        <DetailRow
                                            label="Joined"
                                            value={item.created_at
                                                ? new Date(item.created_at).toLocaleDateString()
                                                : 'N/A'}
                                        />
                                    </View>
                                </View>
                            )}
                        </View>
                    );
                }}
                ListEmptyComponent={
                    <View style={{ padding: 40, alignItems: 'center' }}>
                        <Text style={S.body}>No users found</Text>
                    </View>
                }
            />
        </View>
    );
}

function DetailRow({ label, value, highlight }: any) {
    return (
        <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{label}</Text>
            <Text style={[styles.detailValue, highlight && { color: C.green, fontWeight: '700' }]}>
                {value}
            </Text>
        </View>
    );
}

export default function UsersPage() {
    return (
        <SidebarLayout>
            <InnerUsersScreen />
        </SidebarLayout>
    );
}

const styles = StyleSheet.create({
    header: {
        backgroundColor: C.white, padding: 16,
        borderBottomWidth: 1, borderBottomColor: C.gray100,
    },
    filterRow: {
        flexDirection: 'row', flexWrap: 'wrap',
        gap: 8, padding: 16, paddingBottom: 8,
        backgroundColor: C.white,
        borderBottomWidth: 1, borderBottomColor: C.gray100,
    },
    chip: {
        paddingHorizontal: 12, paddingVertical: 6,
        borderRadius: 20, backgroundColor: C.gray100,
    },
    chipActive: { backgroundColor: C.green },
    chipText: { fontSize: 12, color: C.gray600, fontWeight: '500' },
    chipTextActive: { color: C.white, fontWeight: '700' },
    searchRow: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: C.white, paddingHorizontal: 16,
        paddingVertical: 10, gap: 10,
        borderBottomWidth: 1, borderBottomColor: C.gray100,
    },
    searchInput: { flex: 1, fontSize: 14, color: C.black },
    avatar: {
        width: 42, height: 42, borderRadius: 21,
        alignItems: 'center', justifyContent: 'center',
    },
    avatarText: { fontSize: 16, fontWeight: '800' },
    detailBox: {
        marginTop: 14, paddingTop: 14,
        borderTopWidth: 1, borderTopColor: C.gray100,
    },
    detailGrid: { gap: 8 },
    detailRow: {
        flexDirection: 'row', justifyContent: 'space-between',
        paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.gray50,
    },
    detailLabel: { fontSize: 13, color: C.gray500 },
    detailValue: { fontSize: 13, color: C.black, fontWeight: '500' },
});
