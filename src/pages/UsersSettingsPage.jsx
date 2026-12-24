import React, { useEffect, useState } from 'react';
import { UserPlus, Shield, Eye, Trash2, Download, Upload, Save, Database, Lock, Cloud } from 'lucide-react';
import { apiRequest, getStoredToken } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { ConfirmModal } from '../components/ui/ConfirmModal.jsx';

export function UsersManagementPage() {
  const { user: currentUser, addToast, tr } = useApp();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    username: '',
    email: '',
    full_name: '',
    password: '',
    role: 'viewer',
    is_active: true,
    can_view_private_info: false,
    can_view_hidden_photos: false,
    can_export_data: true,
    notes: '',
  });

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/users');
      setUsers(data.users || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      username: '',
      email: '',
      full_name: '',
      password: '',
      role: 'viewer',
      is_active: true,
      can_view_private_info: false,
      can_view_hidden_photos: false,
      can_export_data: true,
      notes: '',
    });
    setFormOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({
      username: u.username,
      email: u.email,
      full_name: u.full_name,
      password: '',
      role: u.role,
      is_active: Boolean(u.is_active),
      can_view_private_info: Boolean(u.can_view_private_info),
      can_view_hidden_photos: Boolean(u.can_view_hidden_photos),
      can_export_data: Boolean(u.can_export_data),
      notes: u.notes || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiRequest(`/api/users/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        addToast(tr('Akun pengguna diperbarui.', 'User account updated.'), 'success');
      } else {
        await apiRequest('/api/users', { method: 'POST', body: JSON.stringify(form) });
        addToast(tr('Akun pengguna baru dibuat.', 'New user account created.'), 'success');
      }
      setFormOpen(false);
      loadUsers();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/users/${deleteTarget.id}`, { method: 'DELETE' });
      addToast(tr('Akun pengguna dihapus.', 'User account deleted.'), 'success');
      setDeleteTarget(null);
      loadUsers();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{tr('Manajemen Akun & Hak Akses', 'User & Permission Management')}</h1>
          <p className="text-sm text-[#52615A] dark:text-[#A3B3AC]">
            {tr('Kelola akun Administrator dan Non-Admin (Family Viewer) beserta izin privasi datanya.', 'Manage Administrator and Non-Admin (Family Viewer) accounts and their privacy permissions.')}
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2]"
        >
          <UserPlus className="w-4 h-4" /> {tr('Tambah Akun', 'Add Account')}
        </button>
      </div>

      {formOpen && (
        <form onSubmit={handleSave} className="p-5 rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-sm space-y-4">
          <h3 className="text-xl font-bold">{editing ? `${tr('Edit Akun:', 'Edit Account:')} ${editing.username}` : tr('Buat Akun Pengguna Baru', 'Create New User Account')}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {!editing && (
              <div>
                <label className="block text-xs font-semibold mb-1">Username *</label>
                <input
                  type="text"
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Nama Lengkap *', 'Full Name *')}</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{editing ? tr('Password Baru (opsional)', 'New Password (optional)') : 'Password *'}</label>
              <input
                type="password"
                required={!editing}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Peran (Role)', 'Role')}</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              >
                <option value="viewer">Non-Admin (Family Viewer)</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                />
                {tr('Akun Aktif', 'Active Account')}
              </label>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830] flex flex-wrap gap-5 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.can_view_private_info}
                onChange={(e) => setForm({ ...form, can_view_private_info: e.target.checked })}
              />
              {tr('Boleh lihat alamat & telepon privat', 'Can view private address & phone')}
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.can_view_hidden_photos}
                onChange={(e) => setForm({ ...form, can_view_hidden_photos: e.target.checked })}
              />
              {tr('Boleh lihat foto tersembunyi (admin-only)', 'Can view hidden photos (admin-only)')}
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.can_export_data}
                onChange={(e) => setForm({ ...form, can_export_data: e.target.checked })}
              />
              {tr('Boleh ekspor Excel anggota', 'Can export member Excel')}
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-xl text-xs font-medium border border-[#E4DDD0]">
              {tr('Batal', 'Cancel')}
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1B3B2B] text-white">
              {tr('Simpan Akun', 'Save Account')}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="p-8 text-center text-sm text-[#52615A]">{tr('Memuat pengguna...', 'Loading users...')}</div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] overflow-x-auto shadow-xs">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF7F2] dark:bg-[#0D1512] border-b border-[#E4DDD0] dark:border-[#263830] text-xs uppercase text-[#52615A]">
              <tr>
                <th className="px-4 py-3">{tr('Pengguna', 'User')}</th>
                <th className="px-4 py-3">{tr('Peran', 'Role')}</th>
                <th className="px-4 py-3">{tr('Izin Privasi', 'Privacy Permissions')}</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">{tr('Aksi', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1ECE1] dark:divide-[#263830]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <div className="font-bold">{u.full_name}</div>
                    <div className="text-xs text-[#52615A] dark:text-[#A3B3AC]">@{u.username} • {u.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      u.role === 'admin' ? 'bg-[#1B3B2B] text-[#FAF7F2]' : 'bg-[#F1ECE1] dark:bg-[#1A2923] text-[#1A2B42] dark:text-sky-300'
                    }`}>
                      {u.role === 'admin' ? <Shield className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      {u.role === 'admin' ? 'Admin' : 'Viewer'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#52615A] dark:text-[#A3B3AC]">
                    {u.role === 'admin'
                      ? tr('Akses Penuh', 'Full Access')
                      : [
                          u.can_view_private_info ? tr('Kontak Privat', 'Private Contacts') : null,
                          u.can_export_data ? tr('Ekspor Excel', 'Excel Export') : null,
                        ].filter(Boolean).join(', ') || tr('Lihat Silsilah Publik', 'Public Lineage View')}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                      {u.is_active ? tr('Aktif', 'Active') : tr('Nonaktif', 'Inactive')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button onClick={() => openEdit(u)} className="text-xs font-semibold text-[#1A2B42] dark:text-[#D4AE60] hover:underline">
                      Edit
                    </button>
                    {u.id !== currentUser?.id && (
                      <button onClick={() => setDeleteTarget(u)} className="text-xs font-semibold text-red-700 hover:underline">
                        {tr('Hapus', 'Delete')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={tr('Hapus Akun Pengguna?', 'Delete User Account?')}
        message={tr(`Akun "${deleteTarget?.username}" akan dihapus permanen.`, `Account "${deleteTarget?.username}" will be permanently deleted.`)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

export function SettingsPage({ onDataChanged }) {
  const { settings, refreshSettings, addToast, tr } = useApp();
  const [form, setForm] = useState({
    family_name: settings.family_name || '',
    family_motto: settings.family_motto || '',
    family_history_intro: settings.family_history_intro || '',
    privacy_hide_addresses_non_admin: settings.privacy_hide_addresses_non_admin || 'true',
    privacy_hide_contacts_non_admin: settings.privacy_hide_contacts_non_admin || 'true',
    storage_mode: settings.storage_mode || 'object-bucket',
    s3_bucket: settings.s3_bucket || '',
    s3_region: settings.s3_region || 'ap-southeast-1',
    s3_endpoint: settings.s3_endpoint || '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      family_name: settings.family_name || '',
      family_motto: settings.family_motto || '',
      family_history_intro: settings.family_history_intro || '',
      privacy_hide_addresses_non_admin: settings.privacy_hide_addresses_non_admin || 'true',
      privacy_hide_contacts_non_admin: settings.privacy_hide_contacts_non_admin || 'true',
      storage_mode: settings.storage_mode || 'object-bucket',
      s3_bucket: settings.s3_bucket || '',
      s3_region: settings.s3_region || 'ap-southeast-1',
      s3_endpoint: settings.s3_endpoint || '',
    });
  }, [settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/settings', { method: 'PUT', body: JSON.stringify(form) });
      await refreshSettings();
      addToast(tr('Pengaturan keluarga berhasil disimpan.', 'Family settings saved successfully.'), 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const token = getStoredToken();
      const res = await fetch('/api/backup/export', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Gagal mengunduh backup');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `family-tree-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      addToast(tr('Backup JSON database berhasil diunduh.', 'Database JSON backup downloaded.'), 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleRestoreBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await apiRequest('/api/backup/restore', {
        method: 'POST',
        body: JSON.stringify(json),
      });
      addToast(tr(`Database dipulihkan (${res.restoredMembers} anggota).`, `Database restored (${res.restoredMembers} members).`), 'success');
      refreshSettings();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      addToast(`Gagal restore backup: ${err.message}`, 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold">{tr('Pengaturan Silsilah, Privasi & Cadangan', 'Lineage, Privacy & Backup Settings')}</h1>
        <p className="text-sm text-[#52615A] dark:text-[#A3B3AC]">
          {tr(
            'Konfigurasi identitas keluarga besar, pembatasan privasi Non-Admin, penyimpanan media, serta backup & restore database.',
            'Configure family identity, Non-Admin privacy restrictions, media storage, and database backup & restore.'
          )}
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] space-y-3.5">
          <h3 className="text-xl font-bold">{tr('Identitas Keluarga Besar', 'Extended Family Identity')}</h3>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Nama Keluarga Besar', 'Family Name')}</label>
            <input
              type="text"
              value={form.family_name}
              onChange={(e) => setForm({ ...form, family_name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Semboyan / Motto Keluarga', 'Family Motto')}</label>
            <input
              type="text"
              value={form.family_motto}
              onChange={(e) => setForm({ ...form, family_motto: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Deskripsi Sejarah Singkat (Halaman Beranda)', 'Short History Intro (Home Page)')}</label>
            <textarea
              rows={3}
              value={form.family_history_intro}
              onChange={(e) => setForm({ ...form, family_history_intro: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
            />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] space-y-3">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#B0893E]" />
            <h3 className="text-xl font-bold">{tr('Pengaturan Privasi Informasi', 'Information Privacy Settings')}</h3>
          </div>
          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={form.privacy_hide_addresses_non_admin === 'true'}
              onChange={(e) => setForm({ ...form, privacy_hide_addresses_non_admin: e.target.checked ? 'true' : 'false' })}
            />
            {tr('Sembunyikan alamat lengkap anggota dari pengunjung & akun Non-Admin', 'Hide member full addresses from visitors & Non-Admin accounts')}
          </label>
          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={form.privacy_hide_contacts_non_admin === 'true'}
              onChange={(e) => setForm({ ...form, privacy_hide_contacts_non_admin: e.target.checked ? 'true' : 'false' })}
            />
            {tr('Sembunyikan nomor telepon & email pribadi dari pengunjung & akun Non-Admin', 'Hide private phone numbers & emails from visitors & Non-Admin accounts')}
          </label>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] space-y-3">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-[#1B3B2B] dark:text-emerald-400" />
            <h3 className="text-xl font-bold">{tr('Penyimpanan Media & Optimasi Foto', 'Media Storage & Photo Optimization')}</h3>
          </div>
          <p className="text-xs text-[#52615A] dark:text-[#A3B3AC]">
            {tr(
              'Foto disimpan secara persisten di Object Bucket backend dengan konversi otomatis ke WebP dan pembuatan thumbnail 280×280 untuk mempercepat pemuatan Pohon Keluarga.',
              'Photos are stored persistently in the backend Object Bucket with automatic WebP conversion and 280×280 thumbnail generation for fast Family Tree loading.'
            )}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Provider Storage', 'Storage Provider')}</label>
              <select
                value={form.storage_mode}
                onChange={(e) => setForm({ ...form, storage_mode: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              >
                <option value="object-bucket">{tr('Persistent Object Bucket (Aktif)', 'Persistent Object Bucket (Active)')}</option>
                <option value="s3-compatible">S3-Compatible Cloud Storage</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('S3 Bucket (Opsional)', 'S3 Bucket (Optional)')}</label>
              <input
                type="text"
                placeholder="wirakusuma-media"
                value={form.s3_bucket}
                onChange={(e) => setForm({ ...form, s3_bucket: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Region</label>
              <input
                type="text"
                value={form.s3_region}
                onChange={(e) => setForm({ ...form, s3_region: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2] shadow-sm"
        >
          <Save className="w-4 h-4" />
          {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan Pengaturan', 'Save Settings')}
        </button>
      </form>

      {/* Backup & Restore */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] space-y-3">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[#1A2B42] dark:text-[#D4AE60]" />
          <h3 className="text-xl font-bold">{tr('Backup & Restore Database', 'Database Backup & Restore')}</h3>
        </div>
        <p className="text-xs text-[#52615A] dark:text-[#A3B3AC]">
          {tr(
            'Unduh salinan lengkap seluruh tabel relasional (anggota, relasi, pernikahan, generasi, cabang, peristiwa, metadata galeri) atau pulihkan dari file JSON backup.',
            'Download a complete snapshot of all relational tables (members, relationships, marriages, generations, branches, events, gallery metadata) or restore from a JSON backup file.'
          )}
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1A2B42] hover:bg-[#132033] text-white"
          >
            <Download className="w-4 h-4" /> {tr('Unduh Backup Database (.json)', 'Download Database Backup (.json)')}
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923] cursor-pointer">
            <Upload className="w-4 h-4" /> {tr('Pulihkan dari Backup (.json)', 'Restore from Backup (.json)')}
            <input type="file" accept=".json,application/json" onChange={handleRestoreBackup} className="hidden" />
          </label>
        </div>
      </div>
    </div>
  );
}
