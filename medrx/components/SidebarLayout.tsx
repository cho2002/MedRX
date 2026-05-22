import { View, Text, Pressable, StyleSheet, ScrollView, Platform } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { C, S } from '@/constants/styles';
import {
    LayoutDashboard, Pill, ShoppingCart, ClipboardList,
    FileText, Wallet, AlertCircle, Truck, Users,
    Package, TrendingUp, BarChart2, LogOut, Settings,
} from 'lucide-react-native';

export interface NavItem {
    label: string;
    path: string;
    icon: any;
}

// Nav items per role
export const NAV_ITEMS: Record<string, NavItem[]> = {
    customer: [
        { label: 'Dashboard',    path: '/(tabs)/customer',   icon: LayoutDashboard },
        { label: 'Medicines',    path: '/MedicineCatalog',   icon: Pill },
        { label: 'Cart',         path: '/CartPage',          icon: ShoppingCart },
        { label: 'My Orders',    path: '/OrdersPage',        icon: ClipboardList },
        { label: 'Prescriptions',path: '/MyPrescriptions',   icon: FileText },
        { label: 'Wallet',       path: '/WalletsPage',       icon: Wallet },
        { label: 'Complaints',   path: '/ComplaintsPage',    icon: AlertCircle },
    ],
    admin: [
        { label: 'Dashboard',    path: '/(tabs)/admin',      icon: LayoutDashboard },
        { label: 'Users',        path: '/UsersPage',         icon: Users },
        { label: 'Inventory',    path: '/InventoryPage',     icon: Package },
        { label: 'Orders',       path: '/OrdersPage',        icon: ClipboardList },
        { label: 'Prescriptions',path: '/PrescriptionsPage', icon: FileText },
        { label: 'Deliveries',   path: '/DeliveryAssignment',icon: Truck },
        { label: 'Complaints',   path: '/ComplaintsPage',    icon: AlertCircle },
        { label: 'Reports',      path: '/ReportsPage',       icon: BarChart2 },
    ],
    doctor: [
        { label: 'Dashboard',    path: '/(tabs)/doctor',     icon: LayoutDashboard },
        { label: 'Prescriptions',path: '/DoctorPrescriptionReview', icon: FileText },
    ],
    supplier: [
        { label: 'Dashboard',    path: '/(tabs)/supplier',   icon: LayoutDashboard },
        { label: 'Inventory',    path: '/InventoryPage',     icon: Package },
        { label: 'Settlements',  path: '/SettlementsPage',   icon: TrendingUp },
    ],
    deli_agent: [
        { label: 'Dashboard',    path: '/(tabs)/agent',      icon: LayoutDashboard },
        { label: 'My Deliveries',path: '/DeliveriesPage',    icon: Truck },
        { label: 'Earnings',     path: '/EarningsPage',      icon: Wallet },
    ],
};

interface Props {
    children: React.ReactNode;
}

function SidebarLayout({children}: Props) {
    const {user, logout} = useAuth();
    const router = useRouter();
    const pathname = usePathname();

    if (!user) return <>{children}</>;

    const navItems = NAV_ITEMS[user.role] || [];

    const handleLogout = () => {
        logout();
        router.replace('/(tabs)/' as any);
    };

    if (Platform.OS !== 'web') {
        return <>{children}</>;
    }

    return (
        <View style={styles.container}>
            {/* SIDEBAR */}
            <View style={styles.sidebar}>
                {/* Logo */}
                <View style={styles.logoRow}>
                    <View style={styles.logoIcon}>
                        <Text style={{fontSize: 18}}>💊</Text>
                    </View>
                    <Text style={styles.logoText}>MedRx</Text>
                </View>

                {/* User Info */}
                <View style={styles.userBox}>
                    <Text style={styles.userName}>{user.name}</Text>
                    <Text style={styles.userRole}>{user.role.replace('_', ' ')}</Text>
                </View>

                {/* Wallet */}
                <View style={styles.walletRow}>
                    <Text style={styles.walletLabel}>Wallet:</Text>
                    <Text style={styles.walletAmount}>₹{Number(user.wallet_bal || 0).toFixed(2)}</Text>
                </View>

                {/* Nav Items */}
                <ScrollView style={{flex: 1}} showsVerticalScrollIndicator={false}>
                    {navItems.map(item => {
                        const Icon = item.icon;
                        const isActive = pathname === item.path ||
                            (item.path !== '/(tabs)/customer' &&
                                item.path !== '/(tabs)/admin' &&
                                item.path !== '/(tabs)/doctor' &&
                                item.path !== '/(tabs)/supplier' &&
                                item.path !== '/(tabs)/agent' &&
                                pathname.includes(item.path.replace('/', '')));

                        return (
                            <Pressable
                                key={item.path}
                                style={[styles.navItem, isActive && styles.navItemActive]}
                                onPress={() => router.push(item.path as any)}
                            >
                                <Icon size={18} color={isActive ? C.green : C.gray500}/>
                                <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
                                    {item.label}
                                </Text>
                                {isActive && <View style={styles.activeIndicator}/>}
                            </Pressable>
                        );
                    })}
                </ScrollView>

                {/* Sign Out */}
                <Pressable style={styles.signOutBtn} onPress={handleLogout}>
                    <LogOut size={18} color={C.gray500}/>
                    <Text style={styles.signOutText}>Sign Out</Text>
                </Pressable>
            </View>

            {/* MAIN CONTENT */}
            <View style={styles.main}>
                {/* Top Bar */}
                <View style={styles.topBar}>
                    <Text style={styles.topBarTitle}>
                        {navItems.find(n => pathname.includes(n.path.replace('/', '')))?.label
                            || 'Dashboard'}
                    </Text>
                    <View style={styles.walletChip}>
                        <Wallet size={14} color={C.green}/>
                        <Text style={styles.walletChipText}>₹{Number(user.wallet_bal).toFixed(2)}</Text>
                    </View>
                </View>

                {/* Page Content */}
                <View style={{flex: 1}}>
                    {children}
                </View>
            </View>
        </View>
    );
}

export default SidebarLayout

const styles = StyleSheet.create({
    container: { flex: 1, flexDirection: 'row', backgroundColor: C.bg },

    // Sidebar
    sidebar: {
        width: 240,
        backgroundColor: C.white,
        borderRightWidth: 1,
        borderRightColor: C.gray200,
        paddingTop: 20,
        paddingHorizontal: 16,
        paddingBottom: 16,
    },
    logoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 24, gap: 10 },
    logoIcon: {
        width: 36, height: 36, borderRadius: 10,
        backgroundColor: C.greenLight,
        alignItems: 'center', justifyContent: 'center',
    },
    logoText: { fontSize: 18, fontWeight: '800', color: C.black },

    userBox: {
        backgroundColor: C.gray50,
        borderRadius: 10,
        padding: 12,
        marginBottom: 8,
    },
    userName: { fontSize: 15, fontWeight: '700', color: C.black },
    userRole: { fontSize: 12, color: C.gray500, marginTop: 2, textTransform: 'capitalize' },

    walletRow: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 4, marginBottom: 16,
    },
    walletLabel: { fontSize: 12, color: C.gray500 },
    walletAmount: { fontSize: 13, fontWeight: '700', color: C.green },

    navItem: {
        flexDirection: 'row', alignItems: 'center',
        paddingVertical: 10, paddingHorizontal: 12,
        borderRadius: 10, marginBottom: 2, gap: 10,
        position: 'relative',
    },
    navItemActive: { backgroundColor: C.greenLight },
    navLabel: { fontSize: 14, color: C.gray600, fontWeight: '500', flex: 1 },
    navLabelActive: { color: C.green, fontWeight: '700' },
    activeIndicator: {
        width: 4, height: 4, borderRadius: 2,
        backgroundColor: C.green,
    },

    signOutBtn: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        paddingVertical: 12, paddingHorizontal: 12,
        borderTopWidth: 1, borderTopColor: C.gray100,
        marginTop: 8,
    },
    signOutText: { fontSize: 14, color: C.gray500, fontWeight: '500' },

    // Main
    main: { flex: 1, flexDirection: 'column' },
    topBar: {
        height: 56,
        backgroundColor: C.white,
        borderBottomWidth: 1,
        borderBottomColor: C.gray200,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 24,
    },
    topBarTitle: { fontSize: 16, fontWeight: '700', color: C.black },
    walletChip: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: C.greenLight,
        paddingHorizontal: 12, paddingVertical: 6,
        borderRadius: 20,
    },
    walletChipText: { fontSize: 13, fontWeight: '700', color: C.green },
});
