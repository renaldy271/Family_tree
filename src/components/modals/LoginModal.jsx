import React, { useState } from 'react';
import { X, ShieldCheck, Users, KeyRound } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';

export function LoginModal({ open, onClose, onSuccess }) {
  const { login, t, tr } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(identifier, password);
      onClose();
      if (onSuccess) onSuccess(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-2xl overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-br from-[#1B3B2B] to-[#1A2B42] text-[#FAF7F2] flex items-start justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#D4AE60] font-semibold">{tr('Portal Autentikasi', 'Authentication Portal')}</p>
            <h2 className="text-2xl font-bold mt-1">{t.auth.loginTitle}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-[#52615A] dark:text-[#A3B3AC] leading-relaxed">{t.auth.loginDesc}</p>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.auth.identifier}</label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={tr('admin atau keluarga', 'admin or keluarga')}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830] focus:outline-none focus:ring-2 focus:ring-[#1B3B2B]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.auth.password}</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830] focus:outline-none focus:ring-2 focus:ring-[#1B3B2B]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl text-sm font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2] shadow-md transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
          >
            <KeyRound className="w-4 h-4" />
            {loading ? tr('Memverifikasi...', 'Verifying...') : t.auth.login}
          </button>

          <div className="pt-3 border-t border-[#E4DDD0] dark:border-[#263830]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52615A] dark:text-[#A3B3AC] mb-2">
              {t.auth.demoAccounts}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIdentifier('admin');
                  setPassword('admin123');
                }}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-[#F1ECE1] dark:bg-[#1A2923] hover:bg-[#E4DDD0] dark:hover:bg-[#23372F] transition-colors text-left"
              >
                <ShieldCheck className="w-4 h-4 text-[#1B3B2B] dark:text-[#D4AE60] shrink-0" />
                <div>
                  <div className="font-bold">Admin</div>
                  <div className="text-[10px] opacity-75">admin / admin123</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIdentifier('keluarga');
                  setPassword('keluarga123');
                }}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-[#F1ECE1] dark:bg-[#1A2923] hover:bg-[#E4DDD0] dark:hover:bg-[#23372F] transition-colors text-left"
              >
                <Users className="w-4 h-4 text-[#1A2B42] dark:text-sky-300 shrink-0" />
                <div>
                  <div className="font-bold">Viewer</div>
                  <div className="text-[10px] opacity-75">keluarga / keluarga123</div>
                </div>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
