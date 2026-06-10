'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { UserCheck, UserMinus, User, Loader2, ShieldCheck, ShieldAlert, Shield } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Customer {
    id: string;
    name: string;
    trust_status: 'reliable' | 'neutral' | 'risky';
    total_balance?: number; // Optional if we calculate it
}

export default function CustomerList() {
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchCustomers = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('customers')
                .select('*')
                .order('name');

            if (error) throw error;
            setCustomers(data as any);
        } catch (err) {
            console.error('Error fetching customers:', err);
        } finally {
            setLoading(false);
        }
    };

    const toggleTrustStatus = async (customer: Customer) => {
        const nextStatus = {
            'neutral': 'reliable',
            'reliable': 'risky',
            'risky': 'neutral'
        }[customer.trust_status || 'neutral'];

        try {
            // Optimistic update
            setCustomers(prev => prev.map(c =>
                c.id === customer.id ? { ...c, trust_status: nextStatus as any } : c
            ));

            const { error } = await supabase
                .from('customers')
                .update({ trust_status: nextStatus })
                .eq('id', customer.id);

            if (error) throw error;
        } catch (err) {
            console.error('Error updating status:', err);
            // Revert on error
            fetchCustomers();
        }
    };

    useEffect(() => {
        fetchCustomers();
    }, []);

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'reliable': return <ShieldCheck className="w-5 h-5 text-green-600 dark:text-green-400" />;
            case 'risky': return <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400" />;
            default: return <Shield className="w-5 h-5 text-slate-400 dark:text-neutral-500" />; // Neutral
        }
    };

    const getStatusLabel = (status: string) => {
        switch (status) {
            case 'reliable': return 'Good Customer';
            case 'risky': return 'High Risk';
            default: return 'Neutral';
        }
    };

    return (
        <div className="w-full space-y-6 animate-in slide-in-from-bottom-4 duration-500">
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-slate-100 dark:border-neutral-800 shadow-sm overflow-hidden transition-colors">
                <div className="p-4 border-b border-slate-50 dark:border-neutral-800 bg-slate-50/50 dark:bg-neutral-900/50 flex items-center justify-between">
                    <div className="flex items-center space-x-2 text-slate-700 dark:text-neutral-300">
                        <User className="w-4 h-4" />
                        <h3 className="font-semibold text-sm">Customer Record Book</h3>
                    </div>
                    {loading && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
                </div>

                <div className="divide-y divide-slate-50 dark:divide-neutral-800">
                    {customers.length === 0 && !loading ? (
                        <div className="p-8 text-center text-slate-400 dark:text-neutral-500 text-sm">
                            No customers found.
                        </div>
                    ) : (
                        customers.map((customer) => (
                            <div key={customer.id} className="p-4 hover:bg-slate-50 dark:hover:bg-neutral-800/50 transition-colors flex items-center justify-between">
                                <div className="flex items-center space-x-3">
                                    <div className="w-10 h-10 bg-slate-100 dark:bg-neutral-800 rounded-full flex items-center justify-center text-slate-500 dark:text-neutral-400">
                                        <span className="font-bold text-sm">{customer.name.charAt(0).toUpperCase()}</span>
                                    </div>
                                    <div>
                                        <p className="font-semibold text-slate-900 dark:text-neutral-100">{customer.name}</p>
                                        <p className="text-xs text-slate-500 dark:text-neutral-500">
                                            Status: {getStatusLabel(customer.trust_status || 'neutral')}
                                        </p>
                                    </div>
                                </div>

                                <button
                                    onClick={() => toggleTrustStatus(customer)}
                                    className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-slate-50 dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 transition-colors border border-slate-200 dark:border-neutral-700"
                                    title="Click to toggle status"
                                >
                                    {getStatusIcon(customer.trust_status || 'neutral')}
                                    <span className="text-xs font-medium text-slate-600 dark:text-neutral-400 hidden sm:block">
                                        {getStatusLabel(customer.trust_status || 'neutral')}
                                    </span>
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
