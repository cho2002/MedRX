import React, { createContext, useContext, useState, ReactNode } from 'react';

/* ── Types ── */
export interface Prescription {
    id: number;
    customer_id: number;
    order_id?: number;          // optional — only set when linked to a checkout order
    file_name: string;
    image_url: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    created_at: string;
    reviewed_at?: string;
    remarks?: string;
    doctor_id?: number;
}

interface PrescriptionContextType {
    prescriptions: Prescription[];
    // Add a standalone prescription (from MyPrescriptions page — no order yet)
    addPrescription: (
        customerId: number,
        fileOrOrderId: any,
        file?: { name: string; uri: string; type: string }
    ) => Prescription;
    // Doctor reviews
    reviewPrescription: (
        id: number,
        doctorId: number,
        status: 'APPROVED' | 'REJECTED',
        remarks: string
    ) => void;
    getPrescriptionsByCustomer: (customerId: number) => Prescription[];
    getPrescriptionByOrderId: (orderId: number) => Prescription | undefined;
    getAllPending: () => Prescription[];
}

const PrescriptionContext = createContext<PrescriptionContextType | null>(null);

export function PrescriptionProvider({ children }: { children: ReactNode }) {
    const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
    const [nextId, setNextId] = useState(1);

    // Supports both call signatures:
    //   addPrescription(customerId, orderId, file)  — from checkout
    //   addPrescription(customerId, file)            — standalone (MyPrescriptions)
    const addPrescription = (
        customerId: number,
        fileOrOrderId: any,
        file?: { name: string; uri: string; type: string }
    ): Prescription => {
        let orderId: number | undefined;
        let actualFile: { name: string; uri: string; type: string };

        if (file) {
            // Called as addPrescription(customerId, orderId, file)
            orderId = typeof fileOrOrderId === 'number' ? fileOrOrderId : undefined;
            actualFile = file;
        } else {
            // Called as addPrescription(customerId, file)
            orderId = undefined;
            actualFile = fileOrOrderId;
        }

        const newRx: Prescription = {
            id: nextId,
            customer_id: customerId,
            order_id: orderId,
            file_name: actualFile.name,
            image_url: actualFile.uri,
            status: 'PENDING',
            created_at: new Date().toISOString(),
        };
        setPrescriptions(prev => [newRx, ...prev]);
        setNextId(prev => prev + 1);
        return newRx;
    };

    const reviewPrescription = (
        id: number,
        doctorId: number,
        status: 'APPROVED' | 'REJECTED',
        remarks: string
    ) => {
        setPrescriptions(prev =>
            prev.map(rx =>
                rx.id === id
                    ? { ...rx, status, remarks, doctor_id: doctorId, reviewed_at: new Date().toISOString() }
                    : rx
            )
        );
    };

    const getPrescriptionsByCustomer = (customerId: number) =>
        prescriptions.filter(rx => rx.customer_id === customerId);

    const getPrescriptionByOrderId = (orderId: number) =>
        prescriptions.find(rx => rx.order_id === orderId);

    const getAllPending = () =>
        prescriptions.filter(rx => rx.status === 'PENDING');

    return (
        <PrescriptionContext.Provider value={{
            prescriptions,
            addPrescription,
            reviewPrescription,
            getPrescriptionsByCustomer,
            getPrescriptionByOrderId,
            getAllPending,
        }}>
            {children}
        </PrescriptionContext.Provider>
    );
}

export function usePrescriptions(): PrescriptionContextType {
    const ctx = useContext(PrescriptionContext);
    if (!ctx) throw new Error('usePrescriptions must be used within PrescriptionProvider');
    return ctx;
}
