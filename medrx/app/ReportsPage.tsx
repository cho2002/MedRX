import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { getReports } from '@/service/api';
import { C, S } from '@/constants/styles';
import SidebarLayout from '@/components/SidebarLayout';


function Row({ label, value }: any) {
    return (
        <View style={[S.rowBetween, { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.gray100 }]}>
            <Text style={S.body}>{label}</Text>
            <Text style={S.bold}>{value}</Text>
        </View>
    );
}

function InnerReportsScreen() {
    const [data, setData] = useState<any>({
        monthly_revenue: [],
        best_selling: [],
        supplier_earnings: [],
    });

    useEffect(() => {
        getReports().then(setData).catch(console.error);
    }, []);

    const totalRevenue = data.monthly_revenue.reduce((s: number, r: any) => s + Number(r.total_revenue || 0), 0);
    const totalOrders = data.monthly_revenue.reduce((s: number, r: any) => s + Number(r.total_orders || 0), 0);

    return (
        <ScrollView style={S.screen} contentContainerStyle={S.scrollContent}>
            <Text style={S.pageTitle}>Reports</Text>
            <Text style={S.pageSubtitle}>Sales and inventory analytics</Text>

            {/* Summary Cards */}
            <View style={S.wrap}>
                <View style={[S.statCard, { margin: 4 }]}>
                    <Text style={S.label}>Total Revenue</Text>
                    <Text style={[S.value, { color: C.green }]}>₹{totalRevenue.toFixed(0)}</Text>
                </View>
                <View style={[S.statCard, { margin: 4 }]}>
                    <Text style={S.label}>Total Orders</Text>
                    <Text style={S.value}>{totalOrders}</Text>
                </View>
            </View>

            {/* Monthly Revenue */}
            <View style={[S.card, { marginTop: 8 }]}>
                <Text style={S.sectionTitle}>Monthly Revenue</Text>
                {data.monthly_revenue.length === 0 ? (
                    <Text style={S.body}>No data</Text>
                ) : (
                    data.monthly_revenue.map((r: any, i: number) => (
                        <Row
                            key={i}
                            label={new Date(r.sales_month).toLocaleDateString('en', { month: 'long', year: 'numeric' })}
                            value={`₹${Number(r.total_revenue).toFixed(0)} (${r.total_orders} orders)`}
                        />
                    ))
                )}
            </View>

            {/* Best Selling */}
            <View style={S.card}>
                <Text style={S.sectionTitle}>Top Selling Medicines</Text>
                {data.best_selling.length === 0 ? (
                    <Text style={S.body}>No data</Text>
                ) : (
                    data.best_selling.map((item: any, i: number) => (
                        <View key={i} style={[S.rowBetween, { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.gray100 }]}>
                            <Text style={S.body}>#{i + 1} {item.name}</Text>
                            <View style={[S.badge, { backgroundColor: C.greenLight }]}>
                                <Text style={[S.badgeText, { color: C.greenDark }]}>{item.total_sold} sold</Text>
                            </View>
                        </View>
                    ))
                )}
            </View>

            {/* Supplier Earnings */}
            <View style={S.card}>
                <Text style={S.sectionTitle}>Supplier Earnings</Text>
                {data.supplier_earnings.length === 0 ? (
                    <Text style={S.body}>No data</Text>
                ) : (
                    data.supplier_earnings.map((item: any, i: number) => (
                        <Row key={i} label={item.company_name} value={`₹${Number(item.earning).toFixed(2)}`} />
                    ))
                )}
            </View>
        </ScrollView>
    );
}


export default function ReportsScreenPage() {
    return (
        <SidebarLayout>
            <InnerReportsScreen />
        </SidebarLayout>
    );
}
