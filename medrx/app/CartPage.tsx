// CartPage.tsx
import { View, Text, FlatList, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useCart } from '@/context/CartContext';
import { Minus, Plus, Trash2, ShoppingBag } from 'lucide-react-native';
import { C, S } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';


function InnerCartScreen() {
    const router = useRouter();
    const { items, removeItem, updateQuantity, clearCart, total, itemCount } = useCart();

    if (items.length === 0) {
        return (
            <View style={S.center}>
                <ShoppingBag size={48} color={C.gray400} />
                <Text style={[S.body, { marginTop: 12 }]}>Your cart is empty</Text>
            </View>
        );
    }

    return (
        <View style={S.screen}>
            <View style={styles.topBar}>
                <View>
                    <Text style={S.pageTitle}>Shopping Cart</Text>
                    <Text style={S.pageSubtitle}>{itemCount} items</Text>
                </View>
                <Pressable onPress={clearCart}>
                    <Text style={{ color: C.red, fontWeight: '600' }}>Clear All</Text>
                </Pressable>
            </View>

            <FlatList
                data={items}
                keyExtractor={item => item.inventory_id.toString()}
                contentContainerStyle={{ padding: 16, paddingBottom: 160 }}
                renderItem={({ item: ci }) => (
                    <View style={S.card}>
                        <View style={S.rowBetween}>
                            <View style={{ flex: 1 }}>
                                <Text style={S.name}>{ci.item.name}</Text>
                                {ci.item.pre_required && (
                                    <Text style={{ color: C.yellow, fontSize: 11, fontWeight: '700', marginTop: 2 }}>Rx Required</Text>
                                )}
                            </View>
                            <Pressable onPress={() => removeItem(ci.inventory_id)}>
                                <Trash2 size={18} color={C.red} />
                            </Pressable>
                        </View>

                        <Text style={[S.small, { marginTop: 4 }]}>₹{ci.item.retail.toFixed(2)} each</Text>

                        <View style={[S.rowBetween, { marginTop: 12 }]}>
                            <View style={styles.qtyRow}>
                                <Pressable
                                    style={styles.qtyBtn}
                                    onPress={() => updateQuantity(ci.inventory_id, ci.quantity - 1)}
                                >
                                    <Minus size={14} color={C.black} />
                                </Pressable>
                                <Text style={styles.qtyText}>{ci.quantity}</Text>
                                <Pressable
                                    style={styles.qtyBtn}
                                    onPress={() => updateQuantity(ci.inventory_id, ci.quantity + 1)}
                                >
                                    <Plus size={14} color={C.black} />
                                </Pressable>
                            </View>
                            <Text style={{ fontWeight: '700', fontSize: 16, color: C.green }}>
                                ₹{(ci.item.retail * ci.quantity).toFixed(2)}
                            </Text>
                        </View>
                    </View>
                )}
            />

            <View style={styles.summary}>
                <View style={[S.rowBetween, { marginBottom: 8 }]}>
                    <Text style={S.body}>Subtotal ({itemCount} items)</Text>
                    <Text style={S.body}>₹{total.toFixed(2)}</Text>
                </View>
                <View style={[S.rowBetween, { marginBottom: 12 }]}>
                    <Text style={S.body}>Delivery</Text>
                    <Text style={{ color: C.green, fontWeight: '600' }}>Free</Text>
                </View>
                <View style={[S.rowBetween, { marginBottom: 16 }]}>
                    <Text style={{ fontWeight: '700', fontSize: 16 }}>Total</Text>
                    <Text style={{ fontWeight: '700', fontSize: 20, color: C.green }}>₹{total.toFixed(2)}</Text>
                </View>
                {items.some(i => i.item.pre_required) && (
                    <View style={styles.rxWarning}>
                        <Text style={{ color: C.yellow, fontSize: 13 }}>⚠ Prescription required for some items</Text>
                    </View>
                )}
                <Pressable style={S.btnPrimary} onPress={() => router.push('/CheckoutPage')}>
                    <Text style={S.btnPrimaryText}>Proceed to Checkout</Text>
                </Pressable>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.gray100 },
    qtyRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.gray100, borderRadius: 8, padding: 4 },
    qtyBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: C.white, borderRadius: 6 },
    qtyText: { paddingHorizontal: 16, fontWeight: '700', fontSize: 15 },
    summary: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: C.white, padding: 16, borderTopWidth: 1, borderTopColor: C.gray200, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 10 },
    rxWarning: { backgroundColor: C.yellowLight, padding: 10, borderRadius: 8, marginBottom: 12 },
});


export default function CartScreenPage() {
    return (
        <SidebarLayout>
            <InnerCartScreen />
        </SidebarLayout>
    );
}
