const BASE_URL = "http://192.168.39.155:3001/api";

async function request(endpoint: string, options: RequestInit = {}) {
    try {
        const res = await fetch(`${BASE_URL}${endpoint}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...(options.headers || {}),
            },
        });

        const text = await res.text();
        const data = text ? JSON.parse(text) : {};

        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

        return data;
    } catch (err) {
        console.error(`API (${endpoint}):`, err);
        throw err;
    }
}

/* AUTH */
export const login = (email: string, password: string) =>
    request('/login', { method: 'POST', body: JSON.stringify({ email, password }) });

export const register = (data: { name: string; phone: string; email: string; password: string }) =>
    request('/register', { method: 'POST', body: JSON.stringify(data) });

/* USERS */
export const getUsers = () => request('/users');
export const getCustomers = () => request('/customers');
export const getSuppliers = () => request('/suppliers');
export const getAgents = () => request('/agents');
export const getDoctors = () => request('/doctors');

/* CATEGORIES */
export const getCategories = () => request('/categories');

/* INVENTORY */
export const getInventory = () => request('/inventory');
export const getAvailableInventory = () => request('/inventory/available');
export const getPrescriptionMeds = () => request('/inventory/prescription');
export const getLowStock = () => request('/inventory/reorder');
export const getPromoMeds = () => request('/inventory/promo');
export const restockInventory = (id: number, data: { quantity: number; supplier_id: number }) =>
    request(`/inventory/${id}/restock`, { method: 'PATCH', body: JSON.stringify(data) });

/* ORDERS */
export const getOrders = () => request('/orders');
export const getPendingOrders = () => request('/orders/pending');
export const getDeliveredOrders = () => request('/orders/delivered');
export const getPrescriptionPendingOrders = () => request('/orders/prescription-pending');
export const getOrdersWithRx = () => request('/orders/prescription');
export const getOrdersByCustomer = (id: number) => request(`/orders/by-customer/${id}`);
export const getOrderItems = (id: number) => request(`/orders/${id}/items`);
export const getOrderCounts = () => request('/orders/count-by-customer');

export const getCustomerLoyalty = (id: number) => request(`/customer/${id}/loyalty`);

export const createOrder = (data: {
    customer_id: number; payment_mode: string; total_amt: number;
    items: { inventory_id: number; quantity: number }[];
    prescription_url?: string;
    use_loyalty_points?: number;
    use_wallet?: number;
}) => request('/orders', { method: 'POST', body: JSON.stringify(data) });

export const approveOrder = (orderId: number, role = 'ADMIN') =>
    request(`/orders/${orderId}/approve`, { method: 'POST', headers: { 'x-user-role': role } });

export const refundOrder = (orderId: number, data: { refund_amount: number; reason?: string }) =>
    request(`/orders/${orderId}/refund`, {
        method: 'POST',
        headers: { 'x-user-role': 'ADMIN' },
        body: JSON.stringify(data),
    });

export const updateOrderStatus = (orderId: number, status: string) =>
    request(`/orders/${orderId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });

export const lodgeComplaint = (data: { order_id: number; complaint_type: string; description: string }) =>
    request('/complaints', { method: 'POST', body: JSON.stringify(data) });

/* DELIVERY */
export const getDeliveries = () => request('/deliveries');
export const getActiveDeliveries = () => request('/deliveries/active');
export const getFailedDeliveries = () => request('/deliveries/failed');

export const assignDelivery = (orderId: number, agentId: number) =>
    request('/deliveries/assign', { method: 'POST', body: JSON.stringify({ order_id: orderId, agent_id: agentId }) });

/* PRESCRIPTIONS */
export const getAllPrescriptions = () => request('/prescriptions');
export const getPrescriptionsByCustomer = (id: number) => request(`/prescriptions/customer/${id}`);
export const reviewPrescription = (orderId: number, doctor_id: number, status: 'APPROVED' | 'REJECTED', remarks: string) =>
    request(`/prescriptions/${orderId}/review`, { method: 'PATCH', body: JSON.stringify({ doctor_id, status, remarks }) });

/* RESOLUTIONS */
export const getResolutions = () => request('/resolutions');
export const getPendingResolutions = () => request('/resolutions/pending');
export const getRefunds = () => request('/resolutions/refunds');
export const createResolution = (data: { order_id: number; resolution_type: 'RETURN' | 'REFUND'; description: string }) =>
    request('/resolutions', { method: 'POST', body: JSON.stringify(data) });
export const updateResolutionStatus = (orderId: number, resolutionNo: number, status: string) =>
    request(`/resolutions/${orderId}/${resolutionNo}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });

/* ANALYTICS */
export const getSupplierEarnings = () => request('/analytics/supplier-earnings');
export const getBestSelling = () => request('/analytics/best-selling');
export const getMonthlyRevenue = () => request('/analytics/monthly-revenue');
export const getReports = () => request('/analytics/reports');
export const getSettlements = () => request('/analytics/settlements');

/* DASHBOARD */
export const getDashboardStats = () => request('/dashboard/stats');

/* WALLET */
export const topUpWallet = (data: { user_id: number; amount: number; method: 'UPI' | 'CARD'; reference?: string }) =>
    request('/wallet/topup', { method: 'POST', body: JSON.stringify(data) });

export const withdrawWallet = (data: { user_id: number; amount: number; method: 'UPI' | 'CARD'; reference?: string }) =>
    request('/wallet/withdraw', { method: 'POST', body: JSON.stringify(data) });

/* DOCTOR REVIEW (Transaction 4) */
export const doctorReviewOrder = (orderId: number, action: "APPROVED" | "REJECTED", doctor_id: number, remarks?: string) =>
    request(`/orders/${orderId}/doctor-review`, { method: 'PATCH', body: JSON.stringify({ action, doctor_id, remarks }) });

/*Update Resolution*/
export const updateResolution = (orderId: number, resolutionNo: number, data: { status: string; resolution_by?: string }) =>
    request(`/complaints/${orderId}/${resolutionNo}`, {
        method: 'PATCH',
        body: JSON.stringify(data)});

/*Update Delivery Status*/
export const updateDeliveryStatus = (orderId: number, status: string, attempts: number, agent_id: number) =>
    request(`/deliveries/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, attempts, agent_id }) // Matches server.js destructuring
    });

/* REFRESH USER WALLET */
export const getUserById = (id: number) => request(`/users/${id}`);