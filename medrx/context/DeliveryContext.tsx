import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
    getDeliveries,
    assignDelivery,
    updateDeliveryStatus as apiUpdateDeliveryStatus,
} from '@/service/api';

interface DeliveryContextType {
    assignments: any[];
    refresh: () => Promise<void>;
    updateDeliveryStatus: (orderId: number, status: string, attempts: number, agentId: number) => Promise<void>;
    getAssignmentForOrder: (orderId: number) => any;
    getAgentAssignments: (agentName: string) => any[];
    getAgentActiveCount: (agentName: string) => number;
    assign: (orderId: number, agentId: number) => Promise<void>;
}

const DeliveryContext = createContext<DeliveryContextType | null>(null);

export function DeliveryProvider({ children }: { children: React.ReactNode }) {
    const [assignments, setAssignments] = useState<any[]>([]);

    /* ================= FETCH ================= */

    useEffect(() => {
        refresh();
    }, []);

    const refresh = async () => {
        try {
            const data = await getDeliveries();
            setAssignments(data);
        } catch (err) {
            console.log('Delivery load error:', err);
        }
    };

    /* ================= UPDATE STATUS ================= */

    const updateDeliveryStatus = useCallback(async (
        orderId: number,
        status: string,
        attempts: number,
        agentId: number,
    ) => {
        try {
            await apiUpdateDeliveryStatus(orderId, status, attempts, agentId);
            await refresh();
        } catch (err) {
            console.log('Update delivery error:', err);
        }
    },[refresh]
    );

    const assign = async (orderId: number, agentId: number) => {
        try {
            await assignDelivery(orderId, agentId);
            await refresh();
        } catch (err) {
            console.log('Assign delivery error:', err);
        }
    };

    /* ================= HELPERS ================= */

    const getAssignmentForOrder = (orderId: number) => {
        return assignments.find(a => a.order_id === orderId);
    };

    const getAgentAssignments = (agentName: string) => {
        return assignments.filter(a => a.agent_name === agentName);
    };

    const getAgentActiveCount = (agentName: string) => {
        return assignments.filter(
            a =>
                a.agent_name === agentName &&
                (a.delivery_status === 'ASSIGNED' || a.delivery_status === 'OUT_FOR_DELIVERY')
        ).length;
    };

    return (
        <DeliveryContext.Provider
            value={{
                assignments,
                refresh,
                updateDeliveryStatus,
                assign,
                getAssignmentForOrder,
                getAgentAssignments,
                getAgentActiveCount,
            }}
        >
            {children}
        </DeliveryContext.Provider>
    );
}

/* ================= HOOK ================= */

export function useDelivery() {
    const ctx = useContext(DeliveryContext);
    if (!ctx) throw new Error('useDelivery must be used within DeliveryProvider');
    return ctx;
}