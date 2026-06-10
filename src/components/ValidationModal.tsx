'use client';

import { useState, useEffect } from 'react';
import { X, Check, Loader2 } from 'lucide-react';

interface TransactionData {
    entity: string;
    amount: number;
    type: 'credit' | 'debit';
    transcript?: string;
}

interface ValidationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (data: TransactionData) => Promise<void>;
    initialData: TransactionData | null;
}

export default function ValidationModal({ isOpen, onClose, onConfirm, initialData }: ValidationModalProps) {
    const [formData, setFormData] = useState<TransactionData>({
        entity: '',
        amount: 0,
        type: 'debit',
    });
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (initialData) {
            console.log("ValidationModal received:", initialData);
            setFormData(initialData);
        }
    }, [initialData]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            await onConfirm(formData);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl animate-in fade-in zoom-in duration-200">
                <div className="flex items-center justify-between p-4 border-b border-slate-100">
                    <h3 className="text-lg font-semibold text-slate-900">Confirm Transaction</h3>
                    <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-700">Person (Party)</label>
                        <input
                            type="text"
                            required
                            value={formData.entity}
                            onChange={(e) => setFormData({ ...formData, entity: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all text-slate-900 font-medium placeholder-slate-400"
                            placeholder="e.g. Ramesh Bhai"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-700">Amount (₹)</label>
                        <input
                            type="number"
                            required
                            min="1"
                            value={formData.amount}
                            onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all text-xl font-bold text-slate-900 placeholder-slate-400"
                            placeholder="0"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-700">Type</label>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => setFormData({ ...formData, type: 'credit' })} // Lidha (Received)
                                className={`p-3 rounded-lg border text-sm font-medium transition-all ${formData.type === 'credit'
                                    ? 'bg-green-50 border-green-500 text-green-700 ring-1 ring-green-500'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                    }`}
                            >
                                Received (+)
                                <span className="block text-xs font-normal opacity-75">Lidha</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setFormData({ ...formData, type: 'debit' })} // Aapya (Given)
                                className={`p-3 rounded-lg border text-sm font-medium transition-all ${formData.type === 'debit'
                                    ? 'bg-red-50 border-red-500 text-red-700 ring-1 ring-red-500'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                    }`}
                            >
                                Given (-)
                                <span className="block text-xs font-normal opacity-75">Aapya</span>
                            </button>
                        </div>
                    </div>

                    {formData.transcript && (
                        <div className="p-3 bg-slate-50 rounded-lg text-xs text-slate-500 italic">
                            "{formData.transcript}"
                        </div>
                    )}

                    <div className="pt-2">
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="w-full flex items-center justify-center py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold shadow-lg shadow-blue-500/30 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            {isSaving ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <Check className="w-5 h-5 mr-2" />
                                    Save Transaction
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
