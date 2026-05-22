import { View, Text, FlatList, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { useCart } from '@/context/CartContext';
import { getInventory, getCategories } from '@/service/api';
import { ShoppingCart } from 'lucide-react-native';
import { C, S } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';


function InnerMedicineScreen() {
    const { addItem } = useCart();
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
    const [items, setItems] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);

    useEffect(() => { fetchData(); }, []);

    const fetchData = async () => {
        try {
            const [inv, cat] = await Promise.all([getInventory(), getCategories()]);
            setItems(inv);
            setCategories(cat);
        } catch (err) { console.error(err); }
    };

    const now = new Date();
    const filtered = items.filter(item => {
        const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
        const matchesCategory = !selectedCategory || item.c_id === selectedCategory;
        return matchesSearch && matchesCategory;
    });

    return (
        <View style={S.screen}>
            <View style={styles.header}>
                <Text style={S.pageTitle}>Medicines</Text>
                <Text style={S.pageSubtitle}>Browse and add to cart</Text>
                <TextInput
                    placeholder="Search medicines..."
                    value={search}
                    onChangeText={setSearch}
                    style={S.input}
                    placeholderTextColor={C.gray400}
                />
                {/* Category Filter */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {[{ c_id: null, c_name: 'All' }, ...categories].map((cat, i) => (
                        <Pressable
                            key={i}
                            onPress={() => setSelectedCategory(cat.c_id)}
                            style={[
                                styles.catChip,
                                selectedCategory === cat.c_id && styles.catChipActive
                            ]}
                        >
                            <Text style={[
                                styles.catChipText,
                                selectedCategory === cat.c_id && styles.catChipTextActive
                            ]}>
                                {cat.c_name}
                            </Text>
                        </Pressable>
                    ))}
                </ScrollView>
            </View>

            <FlatList
                data={filtered}
                keyExtractor={item => item.inventory_id.toString()}
                contentContainerStyle={{ padding: 16 }}
                numColumns={1}
                renderItem={({ item }) => {
                    const isExpired = new Date(item.expiry) < now;
                    const isOut = item.quantity === 0;
                    const disabled = isExpired || isOut;

                    return (
                        <View style={[S.card, disabled && { opacity: 0.5 }]}>
                            <View style={S.rowBetween}>
                                <View style={{ flex: 1 }}>
                                    <View style={[S.row, { gap: 8 }]}>
                                        <Text style={S.name}>{item.name}</Text>
                                        {item.pre_required && (
                                            <View style={styles.rxBadge}>
                                                <Text style={styles.rxText}>RX REQUIRED</Text>
                                            </View>
                                        )}
                                    </View>
                                    <Text style={[S.tiny, { marginTop: 2 }]}>{item.category_name}</Text>
                                </View>
                            </View>

                            <View style={[S.rowBetween, { marginTop: 10 }]}>
                                <View>
                                    <Text style={S.small}>
                                        Stock: <Text style={{ color: item.quantity < 50 ? C.red : C.gray600, fontWeight: '600' }}>
                                            {item.quantity} units
                                        </Text>
                                    </Text>
                                    <Text style={S.small}>
                                        Expiry: <Text style={{ color: isExpired ? C.red : C.gray600 }}>
                                            {item.expiry}
                                        </Text>
                                    </Text>
                                </View>
                                <View style={{ alignItems: 'flex-end' }}>
                                    <Text style={styles.price}>₹{Number(item.retail).toFixed(2)}</Text>
                                    <Pressable
                                        disabled={disabled}
                                        onPress={() => addItem(item.inventory_id, {
                                            name: item.name,
                                            retail: Number(item.retail),
                                            wholesale: Number(item.wholesale),
                                            pre_required: item.pre_required,
                                            category: item.category_name,
                                            quantity: item.quantity,
                                        })}
                                        style={[styles.addBtn, disabled && { backgroundColor: C.gray200 }]}
                                    >
                                        <ShoppingCart size={14} color={C.white} />
                                        <Text style={styles.addBtnText}>Add</Text>
                                    </Pressable>
                                </View>
                            </View>

                            {(isExpired || isOut) && (
                                <View style={styles.disabledBadge}>
                                    <Text style={styles.disabledText}>
                                        {isExpired ? 'Expired' : 'Out of Stock'}
                                    </Text>
                                </View>
                            )}
                        </View>
                    );
                }}
                ListEmptyComponent={
                    <View style={{ padding: 40, alignItems: 'center' }}>
                        <Text style={S.body}>No medicines found</Text>
                    </View>
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    header: { backgroundColor: C.white, padding: 16, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.gray100 },
    catChip: { backgroundColor: C.gray100, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, marginRight: 8, marginBottom: 8 },
    catChipActive: { backgroundColor: C.green },
    catChipText: { fontSize: 13, color: C.gray600, fontWeight: '500' },
    catChipTextActive: { color: C.white, fontWeight: '700' },
    price: { fontSize: 18, fontWeight: '700', color: C.green, marginBottom: 6 },
    addBtn: { backgroundColor: C.green, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
    addBtnText: { color: C.white, fontWeight: '600', fontSize: 13 },
    rxBadge: { backgroundColor: C.yellowLight, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
    rxText: { fontSize: 9, fontWeight: '700', color: C.yellow },
    disabledBadge: { marginTop: 8, backgroundColor: C.redLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: 'flex-start' },
    disabledText: { fontSize: 11, color: C.red, fontWeight: '600' },
});


export default function MedicineScreenPage() {
    return (
        <SidebarLayout>
            <InnerMedicineScreen />
        </SidebarLayout>
    );
}
