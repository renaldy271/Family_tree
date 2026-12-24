import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';

export function ConfirmModal({ open, title, message, confirmLabel, cancelLabel, onConfirm, onCancel, loading = false }) {
  const { tr } = useApp();
  if (!open) return null;
  const resolvedConfirm = confirmLabel || tr('Hapus', 'Delete');
  const resolvedCancel = cancelLabel || tr('Batal', 'Cancel');

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-2xl p-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-[#14221C] dark:text-[#F3EFE6]">{title}</h3>
            <p className="mt-1.5 text-sm text-[#52615A] dark:text-[#A3B3AC] leading-relaxed">{message}</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-sm font-medium border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923] transition-colors"
          >
            {resolvedCancel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-700 hover:bg-red-800 text-white shadow-sm transition-colors disabled:opacity-60"
          >
            {loading ? tr('Memproses...', 'Processing...') : resolvedConfirm}
          </button>
        </div>
      </div>
    </div>
  );
}
