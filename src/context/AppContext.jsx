import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../lib/api.js';
import { translations } from '../i18n/translations.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [lang, setLang] = useState(() => localStorage.getItem('ftms_lang') || 'id');
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('ftms_dark') === 'true');
  const [settings, setSettings] = useState({});
  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const t = translations[lang] || translations.id;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('ftms_dark', String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem('ftms_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const tr = useCallback((idText, enText) => (lang === 'en' ? enText : idText), [lang]);

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const fetchSettings = useCallback(async () => {
    try {
      const data = await apiRequest('/api/settings');
      setSettings(data.settings || {});
    } catch {
      // ignore
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    if (!getStoredToken()) {
      setNotifications([]);
      return;
    }
    try {
      const data = await apiRequest('/api/notifications');
      setNotifications(data.notifications || []);
    } catch {
      // ignore
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setAuthReady(true);
      return;
    }
    try {
      const data = await apiRequest('/api/auth/me');
      setUser(data.user);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
    fetchSettings();
  }, [refreshAuth, fetchSettings]);

  useEffect(() => {
    if (user) fetchNotifications();
  }, [user, fetchNotifications]);

  const login = async (identifier, password) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    addToast(lang === 'en' ? `Welcome, ${data.user.full_name}!` : `Selamat datang, ${data.user.full_name}!`, 'success');
    fetchNotifications();
    return data.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setNotifications([]);
    addToast(lang === 'id' ? 'Anda telah keluar dari akun.' : 'Signed out successfully.', 'info');
  };

  const markNotificationRead = async (id) => {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'POST' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {
      // ignore
    }
  };

  return (
    <AppContext.Provider
      value={{
        user,
        isAdmin: user?.role === 'admin',
        authReady,
        lang,
        setLang,
        tr,
        darkMode,
        setDarkMode,
        t,
        settings,
        refreshSettings: fetchSettings,
        login,
        logout,
        addToast,
        notifications,
        refreshNotifications: fetchNotifications,
        markNotificationRead,
      }}
    >
      {children}
      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((item) => (
          <div
            key={item.id}
            className={`pointer-events-auto rounded-xl px-4 py-3 text-sm font-medium shadow-xl border backdrop-blur-md transition-all ${
              item.type === 'error'
                ? 'bg-red-950/90 text-red-50 border-red-700/60'
                : item.type === 'success'
                ? 'bg-emerald-950/95 text-emerald-50 border-emerald-700/60'
                : 'bg-[#1A2B42]/95 text-[#FAF7F2] border-[#B0893E]/50'
            }`}
          >
            {item.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
