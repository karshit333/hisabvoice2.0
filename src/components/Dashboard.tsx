'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { ArrowDownLeft, ArrowUpRight, Wallet, History, Loader2, Trash2, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

interface Transaction {
    id: string;
    amount: number;
    type: 'credit' | 'debit';
    created_at: string;
    customers: {
        id: string;
        name: string;
    } | null;
    raw_transcript?: string;
}

interface DashboardProps {
    refreshTrigger: number;
}

export default function Dashboard({ refreshTrigger }: DashboardProps) {
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        totalStart: 0, // This would be opening balance if we had it
        totalCredit: 0,
        totalDebit: 0,
    });

    const fetchTransactions = async () => {
        setLoading(true);
        try {
            // Fetch recent transactions with customer details
            const { data, error } = await supabase
                .from('transactions')
                .select(`
          id,
          amount,
          type,
          created_at,
          raw_transcript,
          raw_transcript,
          customers ( id, name )
        `)
                .order('created_at', { ascending: false })
                .limit(20);

            if (error) throw error;

            // Calculate totals (This should ideally be done via DB aggregation or Edge Function for scale)
            // For MVP, client-side calc on recent items + maybe a separate fetch for totals is okay.
            // But actually, for "Total Receivable/Payable", we need the sum of ALL transactions, not just recent 20.

            // Let's do a separate simplified query for totals or just iterate locally if dataset is small.
            // For now, let's fetch all (careful with scale) or use RPC.
            // Let's assume we just calculate from the *viewable* list for this prototype, 
            // OR better: fetch all for stats, but only renders recent. 
            // Actually, let's use a quick simple iteration for now assuming MVP scale.

            const { data: allData, error: allError } = await supabase
                .from('transactions')
                .select('amount, type');

            if (allError) throw allError;

            const newStats = allData.reduce((acc, curr) => {
                if (curr.type === 'credit') acc.totalCredit += Number(curr.amount);
                if (curr.type === 'debit') acc.totalDebit += Number(curr.amount);
                return acc;
            }, { totalStart: 0, totalCredit: 0, totalDebit: 0 });

            setStats(newStats);
            setTransactions(data as any);

        } catch (err) {
            console.error('Error fetching dashboard:', err);
        } finally {
            setLoading(false);
        }
    };



    const handleSettle = async (tx: Transaction) => {
        if (!tx.customers?.id) {
            alert("Cannot settle transaction: Customer not linked.");
            return;
        }

        const isDebit = tx.type === 'debit';
        const action = isDebit ? "Received repayment" : "Made repayment";

        if (!window.confirm(`Mark this ${isDebit ? 'debt' : 'credit'} as settled? This will create a new transaction of ₹${tx.amount} to balance it.`)) return;

        try {
            const { error } = await supabase
                .from('transactions')
                .insert({
                    customer_id: tx.customers.id,
                    amount: tx.amount,
                    type: isDebit ? 'credit' : 'debit',
                    raw_transcript: `Settlement: ${action} for transaction on ${format(new Date(tx.created_at), 'MMM d')}`
                });

            if (error) throw error;
            fetchTransactions();
        } catch (err) {
            console.error('Error settling transaction:', err);
            alert('Failed to settle transaction.');
        }
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this transaction?')) return;

        try {
            const { error } = await supabase
                .from('transactions')
                .delete()
                .eq('id', id);

            if (error) throw error;

            // Refresh the data
            fetchTransactions();
        } catch (err) {
            console.error('Error deleting transaction:', err);
            alert('Failed to delete transaction. Please try again.');
        }
    };

    useEffect(() => {
        fetchTransactions();
    }, [refreshTrigger]);

    const netBalance = stats.totalCredit - stats.totalDebit;

    return (
        <div className="w-full space-y-6 animate-in slide-in-from-bottom-4 duration-500">

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-5 bg-gradient-to-br from-neutral-800 to-neutral-900 rounded-2xl text-white shadow-lg shadow-neutral-500/10">
                    <div className="flex items-center space-x-3 mb-2 opacity-90">
                        <Wallet className="w-5 h-5" />
                        <span className="font-medium text-sm text-neutral-300">Net Balance</span>
                    </div>
                    <div className="text-3xl font-bold">
                        ₹{Math.abs(netBalance).toLocaleString()}
                        <span className="text-sm font-normal text-neutral-400 ml-1">
                            {netBalance >= 0 ? '(You Have)' : '(You Owe)'}
                        </span>
                    </div>
                </div>

                <div className="p-5 bg-green-600 dark:bg-green-700 rounded-2xl shadow-sm transition-colors text-white">
                    <div className="flex items-center space-x-2 mb-2 text-green-100">
                        <ArrowDownLeft className="w-5 h-5" />
                        <span className="font-medium text-sm">Total Received</span>
                    </div>
                    <div className="text-2xl font-bold text-white">
                        ₹{stats.totalCredit.toLocaleString()}
                    </div>
                </div>

                <div className="p-5 bg-red-600 dark:bg-red-700 rounded-2xl shadow-sm transition-colors text-white">
                    <div className="flex items-center space-x-2 mb-2 text-red-100">
                        <ArrowUpRight className="w-5 h-5" />
                        <span className="font-medium text-sm">Total Given</span>
                    </div>
                    <div className="text-2xl font-bold text-white">
                        ₹{stats.totalDebit.toLocaleString()}
                    </div>
                </div>
            </div>

            {/* Recent Transactions */}
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-slate-100 dark:border-neutral-800 shadow-sm overflow-hidden transition-colors">
                <div className="p-4 border-b border-slate-50 dark:border-neutral-800 bg-slate-50/50 dark:bg-neutral-900/50 flex items-center justify-between">
                    <div className="flex items-center space-x-2 text-slate-700 dark:text-neutral-300">
                        <History className="w-4 h-4" />
                        <h3 className="font-semibold text-sm">Recent Transactions</h3>
                    </div>
                    {loading && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
                </div>

                <div className="divide-y divide-slate-50 dark:divide-neutral-800">
                    {transactions.length === 0 && !loading ? (
                        <div className="p-8 text-center text-slate-400 dark:text-neutral-500 text-sm">
                            No transactions yet. Record your first one!
                        </div>
                    ) : (
                        transactions.map((tx) => (
                            <div key={tx.id} className="p-4 hover:bg-slate-50 dark:hover:bg-neutral-800/50 transition-colors flex items-center justify-between group">
                                <div className="flex items-start space-x-3">
                                    <div className={cn(
                                        "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                                        tx.type === 'credit' ? "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400" : "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400"
                                    )}>
                                        {tx.type === 'credit' ? <ArrowDownLeft className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                                    </div>
                                    <div>
                                        <p className="font-semibold text-slate-900 dark:text-neutral-100 line-clamp-1">{tx.customers?.name || 'Unknown'}</p>
                                        <p className="text-xs text-slate-500 dark:text-neutral-400">{format(new Date(tx.created_at), 'MMM d, h:mm a')}</p>
                                        {tx.raw_transcript && (
                                            <p className="text-xs text-slate-400 dark:text-neutral-500 mt-1 italic hidden group-hover:block transition-all">
                                                "{tx.raw_transcript}"
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <div className={cn(
                                        "font-bold text-right",
                                        tx.type === 'credit' ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
                                    )}>
                                        {tx.type === 'credit' ? '+' : '-'}₹{tx.amount.toLocaleString()}
                                    </div>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleSettle(tx);
                                        }}
                                        className="p-2 text-slate-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-full transition-all opacity-0 group-hover:opacity-100 focus:opacity-100"
                                        title="Mark as Received / Settle"
                                    >
                                        <Check className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleDelete(tx.id);
                                        }}
                                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full transition-all opacity-0 group-hover:opacity-100 focus:opacity-100"
                                        title="Delete transaction"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
