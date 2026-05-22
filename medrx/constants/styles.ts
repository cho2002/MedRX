import { StyleSheet } from 'react-native';

export const C = {
    green: '#16a34a',
    greenLight: '#dcfce7',
    greenDark: '#15803d',
    bg: '#f0fdf4',
    white: '#ffffff',
    gray50: '#f9fafb',
    gray100: '#f3f4f6',
    gray200: '#e5e7eb',
    gray400: '#9ca3af',
    gray500: '#6b7280',
    gray600: '#4b5563',
    gray800: '#1f2937',
    black: '#111827',
    red: '#ef4444',
    redLight: '#fee2e2',
    yellow: '#d97706',
    yellowLight: '#fef3c7',
    blue: '#2563eb',
    blueLight: '#dbeafe',
    orange: '#ea580c',
};

export const S = StyleSheet.create({
    // Layout
    screen: { flex: 1, backgroundColor: C.bg },
    content: { flex: 1, padding: 16 },
    scrollContent: { padding: 16, paddingBottom: 40 },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: C.bg },
    row: { flexDirection: 'row', alignItems: 'center' },
    rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },

    // Cards
    card: {
        backgroundColor: C.white,
        borderRadius: 14,
        padding: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
    },
    cardGray: {
        backgroundColor: C.gray100,
        borderRadius: 14,
        padding: 16,
        marginBottom: 12,
    },
    statCard: {
        backgroundColor: C.white,
        borderRadius: 14,
        padding: 16,
        flex: 1,
        minWidth: '45%' as any,
        shadowColor: '#000',
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 1,
    },

    // Typography
    pageTitle: { fontSize: 24, fontWeight: '700', color: C.black, marginBottom: 4 },
    pageSubtitle: { fontSize: 13, color: C.gray500, marginBottom: 20 },
    sectionTitle: { fontSize: 16, fontWeight: '700', color: C.black, marginBottom: 12 },
    label: { fontSize: 11, color: C.gray500, textTransform: 'uppercase', letterSpacing: 0.5 },
    value: { fontSize: 22, fontWeight: '700', color: C.black, marginTop: 2 },
    body: { fontSize: 14, color: C.gray600 },
    small: { fontSize: 12, color: C.gray500 },
    tiny: { fontSize: 11, color: C.gray400 },
    bold: { fontWeight: '600', color: C.black },
    name: { fontSize: 15, fontWeight: '600', color: C.black },

    // Buttons
    btnPrimary: {
        backgroundColor: C.green,
        paddingVertical: 13,
        paddingHorizontal: 20,
        borderRadius: 10,
        alignItems: 'center' as const,
    },
    btnPrimaryText: { color: C.white, fontWeight: '700', fontSize: 15 },
    btnDark: {
        backgroundColor: C.black,
        paddingVertical: 11,
        paddingHorizontal: 16,
        borderRadius: 10,
        alignItems: 'center' as const,
    },
    btnDarkText: { color: C.white, fontWeight: '600', fontSize: 13 },
    btnOutline: {
        borderWidth: 1.5,
        borderColor: C.green,
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 10,
        alignItems: 'center' as const,
    },
    btnOutlineText: { color: C.green, fontWeight: '600', fontSize: 13 },
    btnGhost: {
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 8,
        alignItems: 'center' as const,
    },

    // Inputs
    input: {
        backgroundColor: C.white,
        borderWidth: 1.5,
        borderColor: C.gray200,
        borderRadius: 10,
        padding: 13,
        fontSize: 15,
        color: C.black,
        marginBottom: 12,
    },
    inputFocused: { borderColor: C.green },

    // Badges
    badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
    badgeText: { fontSize: 11, fontWeight: '600' },

    // List items
    listItem: {
        backgroundColor: C.white,
        borderRadius: 12,
        padding: 14,
        marginBottom: 10,
        shadowColor: '#000',
        shadowOpacity: 0.03,
        shadowRadius: 4,
        elevation: 1,
    },
    divider: { height: 1, backgroundColor: C.gray200, marginVertical: 8 },

    // Icon box
    iconBox: {
        width: 40,
        height: 40,
        borderRadius: 10,
        backgroundColor: C.greenLight,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
    },
});

// Status badge colors
export function statusBadgeStyle(status: string) {
    const map: any = {
        PENDING: { bg: '#fef3c7', text: '#92400e' },
        APPROVED: { bg: '#dbeafe', text: '#1e40af' },
        DELIVERED: { bg: '#dcfce7', text: '#166534' },
        CANCELLED: { bg: '#fee2e2', text: '#991b1b' },
        RETURNED: { bg: '#fce7f3', text: '#9d174d' },
        ASSIGNED: { bg: '#dbeafe', text: '#1e40af' },
        OUT_FOR_DELIVERY: { bg: '#fef3c7', text: '#92400e' },
        FAILED: { bg: '#fee2e2', text: '#991b1b' },
        REJECTED: { bg: '#fee2e2', text: '#991b1b' },
        COMPLETED: { bg: '#dcfce7', text: '#166534' },
        DRAFT: { bg: '#f3f4f6', text: '#4b5563' },
    };
    return map[status] || { bg: '#f3f4f6', text: '#4b5563' };
}
