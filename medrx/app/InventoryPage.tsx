import { View, Text, FlatList, StyleSheet, Pressable, TextInput, Alert, ActivityIndicator, Modal } from 'react-native';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getInventory, restockInventory } from '@/service/api';
import { C, S } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';
import { Package, Plus } from 'lucide-react-native';

function InnerInventoryScreen() {
    const { user } = useAuth();
    const [items, setItems] = useState<any[]>([]);
    const [restockModal, setRestockModal] = useState<any | null>(null);
    const [restockQty, setRestockQty] = useState('');
    const [restocking, setRestocking] = useState(false);

    useEffect(() => { fetchInventory(); }, []);

    const fetchInventory = async () => {
        try {
            const data = await getInventory();
            setItems(user?.role === 'supplier'
                ? data.filter((i: any) => i.supplier_id === user.id)
                : data
            );
        } catch (err) { console.error(err); }
    };

    const handleRestock = async () => {
        const qty = parseInt(restockQty);
        if (!qty || qty <= 0) {
            Alert.alert('Invalid Quantity', 'Please enter a valid quantity greater than 0.');
            return;
        }
        if (!restockModal || !user) return;
        setRestocking(true);
        try {
            await restockInventory(restockModal.inventory_id, { quantity: qty, supplier_id: user.id });
            Alert.alert('Success', `Added ${qty} units of ${restockModal.name}.`);
            setRestockModal(null);
            setRestockQty('');
            fetchInventory();
        } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to restock item.');
        } finally {
            setRestocking(false);
        }
    };

    if (!user) return null;

    const now = new Date();

    return (
        <View style={S.screen}>
            <View style={styles.header}>
                <Text style={S.pageTitle}>{user.role === 'supplier' ? 'My Inventory' : 'Inventory'}</Text>
                <Text style={S.pageSubtitle}>{items.length} items</Text>
            </View>
            <FlatList
                data={items}
                keyExtractor={item => item.inventory_id.toString()}
                contentContainerStyle={{ padding: 16 }}
                renderItem={({ item }) => {
                    const isExpired = new Date(item.expiry) < now;
                    const isLow = item.quantity < 50;
                    return (
                        <View style={[S.card, isExpired && { opacity: 0.6 }]}>
                            <View style={S.rowBetween}>
                                <Text style={[S.name, { flex: 1 }]}>{item.name}</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                    <Text style={{ fontWeight: '700', color: isLow ? C.red : C.green, fontSize: 16 }}>
                                        {item.quantity}
                                    </Text>
                                    {user.role === 'supplier' && (
                                        <Pressable
                                            style={styles.restockBtn}
                                            onPress={() => { setRestockModal(item); setRestockQty(''); }}
                                        >
                                            <Plus size={14} color={C.white} />
                                            <Text style={styles.restockBtnText}>Restock</Text>
                                        </Pressable>
                                    )}
                                </View>
                            </View>
                            <Text style={[S.tiny, { marginTop: 2 }]}>
                                {item.category_name}
                                {user.role !== 'supplier' && ` · ${item.supplier_name}`}
                            </Text>
                            {isLow && !isExpired && (
                                <Text style={{ color: C.red, fontSize: 11, fontWeight: '700', marginTop: 4 }}>
                                    Low Stock
                                </Text>
                            )}
                            {item.pre_required && (
                                <Text style={{ color: C.yellow, fontSize: 11, fontWeight: '700', marginTop: 4 }}>Rx Required</Text>
                            )}
                            <View style={[S.rowBetween, { marginTop: 8 }]}>
                                <Text style={S.small}>Retail: {item.retail}</Text>
                                <Text style={S.small}>Wholesale: {item.wholesale}</Text>
                            </View>
                            <View style={[S.rowBetween, { marginTop: 4 }]}>
                                <Text style={S.tiny}>MFG: {item.mfg}</Text>
                                <Text style={[S.tiny, isExpired && { color: C.red, fontWeight: '700' }]}>
                                    Exp: {item.expiry} {isExpired ? '(EXPIRED)' : ''}
                                </Text>
                            </View>
                        </View>
                    );
                }}
            />

            {/* Restock Modal */}
            <Modal visible={!!restockModal} transparent animationType="fade">
                <Pressable style={styles.modalBg} onPress={() => !restocking && setRestockModal(null)}>
                    <Pressable style={styles.modalBox} onPress={() => {}}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                            <Package size={20} color={C.green} />
                            <Text style={[S.sectionTitle, { marginBottom: 0 }]}>Restock Item</Text>
                        </View>
                        <Text style={[S.small, { marginBottom: 16, color: C.gray500 }]}>
                            {restockModal?.name} — Current stock: {restockModal?.quantity}
                        </Text>
                        <Text style={[S.small, { marginBottom: 6, fontWeight: '600' }]}>Quantity to Add</Text>
                        <TextInput
                            style={S.input}
                            placeholder="e.g. 100"
                            keyboardType="numeric"
                            value={restockQty}
                            onChangeText={setRestockQty}
                            placeholderTextColor={C.gray400}
                            autoFocus
                        />
                        <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
                            <Pressable
                                style={[S.btnPrimary, { flex: 1, opacity: restocking ? 0.6 : 1 }]}
                                onPress={handleRestock}
                                disabled={restocking}
                            >
                                {restocking
                                    ? <ActivityIndicator color={C.white} size="small" />
                                    : <Text style={S.btnPrimaryText}>Confirm Restock</Text>
                                }
                            </Pressable>
                            <Pressable
                                style={[styles.cancelBtn, { flex: 1 }]}
                                onPress={() => setRestockModal(null)}
                                disabled={restocking}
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

const styles = StyleSheet.create({
    header: { backgroundColor: C.white, padding: 16, borderBottomWidth: 1, borderBottomColor: C.gray100 },
    restockBtn: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        backgroundColor: C.green, paddingHorizontal: 10, paddingVertical: 5,
        borderRadius: 8,
    },
    restockBtnText: { color: C.white, fontSize: 12, fontWeight: '700' },
    modalBg: {
        flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center', justifyContent: 'center',
    },
    modalBox: {
        backgroundColor: C.white, borderRadius: 20,
        padding: 24, width: '85%', maxWidth: 380,
    },
    cancelBtn: {
        backgroundColor: C.gray100, paddingVertical: 14,
        borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    },
    cancelBtnText: { color: C.gray500, fontWeight: '700', fontSize: 15 },
});

export default function InventoryScreenPage() {
    return (
        <SidebarLayout>
            <InnerInventoryScreen />
        </SidebarLayout>
    );
}
