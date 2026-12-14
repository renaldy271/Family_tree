import React, { useState } from 'react';
import { Plus, Edit3, Trash2, Layers, GitBranch, Users } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { ConfirmModal } from '../components/ui/ConfirmModal.jsx';

export function GenerationsPage({ generations = [], members = [], onRefresh, onSelectMember }) {
  const { isAdmin, addToast } = useApp();
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ level_number: '', name_id: '', name_en: '', description: '', color_hex: '#1B3B2B' });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const openCreate = () => {
    const nextLvl = generations.length ? Math.max(...generations.map((g) => g.level_number)) + 1 : 1;
    setEditing(null);
    setForm({ level_number: nextLvl, name_id: '', name_en: '', description: '', color_hex: '#1B3B2B' });
    setFormOpen(true);
  };

  const openEdit = (g) => {
    setEditing(g);
    setForm({
      level_number: g.level_number,
      name_id: g.name_id,
      name_en: g.name_en,
      description: g.description || '',
      color_hex: g.color_hex || '#1B3B2B',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiRequest(`/api/generations/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        addToast('Generasi diperbarui.', 'success');
      } else {
        await apiRequest('/api/generations', { method: 'POST', body: JSON.stringify(form) });
        addToast('Generasi baru ditambahkan.', 'success');
      }
      setFormOpen(false);
      onRefresh();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/generations/${deleteTarget.id}`, { method: 'DELETE' });
      addToast('Generasi dihapus.', 'success');
      setDeleteTarget(null);
      onRefresh();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Struktur Generasi Dinamis</h1>
          <p className="text-sm text-[#52615A] dark:text-[#A3B3AC]">
            Kelola tingkatan generasi dari leluhur hingga cicit tanpa batas jumlah generasi.
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2]"
          >
            <Plus className="w-4 h-4" /> Tambah Generasi
          </button>
        )}
      </div>

      {formOpen && isAdmin && (
        <form onSubmit={handleSave} className="p-5 rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-sm space-y-3">
          <h3 className="text-xl font-bold">{editing ? 'Edit Generasi' : 'Tambah Generasi Baru'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Tingkat Ke-*</label>
              <input
                type="number"
                min={1}
                required
                value={form.level_number}
                onChange={(e) => setForm({ ...form, level_number: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Label Indonesia *</label>
              <input
                type="text"
                required
                placeholder="Misal: Cicit"
                value={form.name_id}
                onChange={(e) => setForm({ ...form, name_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Label Inggris</label>
              <input
                type="text"
                placeholder="Misal: Great-Grandchildren"
                value={form.name_en}
                onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Warna Penanda</label>
              <input
                type="color"
                value={form.color_hex}
                onChange={(e) => setForm({ ...form, color_hex: e.target.value })}
                className="w-full h-10 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Deskripsi</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-3.5 py-2 rounded-xl text-xs font-medium border border-[#E4DDD0]">
              Batal
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1B3B2B] text-white">
              Simpan
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {generations.map((g) => {
          const genMembers = members.filter((m) => m.generation_id === g.id);
          return (
            <div
              key={g.id}
              className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-serif-display font-bold text-lg"
                    style={{ backgroundColor: g.color_hex || '#1B3B2B' }}
                  >
                    G{g.level_number}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">
                      Generasi {g.level_number}: {g.name_id}
                    </h3>
                    <p className="text-xs text-[#52615A] dark:text-[#A3B3AC]">{g.description || g.name_en}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#F1ECE1] dark:bg-[#1A2923]">
                    {genMembers.length} Anggota
                  </span>
                  {isAdmin && (
                    <>
                      <button onClick={() => openEdit(g)} className="p-1.5 rounded-lg hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923]">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button onClick={() => setDeleteTarget(g)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-700">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {genMembers.length > 0 && (
                <div className="mt-3 pt-3 border-t border-[#F1ECE1] dark:border-[#263830] flex flex-wrap gap-2">
                  {genMembers.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMember(m.id)}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#FAF7F2] dark:bg-[#0D1512] hover:bg-[#F1ECE1] border border-[#E4DDD0] dark:border-[#263830]"
                    >
                      {m.full_name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Generasi?"
        message={`Generasi "${deleteTarget?.name_id}" akan dihapus. Anggota di dalamnya tetap tersimpan namun label generasinya menjadi kosong.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

export function BranchesPage({ branches = [], members = [], onRefresh, onSelectMember, onOpenBranchTree, openCreateImmediately = false }) {
  const { isAdmin, addToast } = useApp();
  const [formOpen, setFormOpen] = useState(openCreateImmediately);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ code: '', name: '', description: '', root_member_id: '', color_hex: '#1A2B42' });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const openCreate = () => {
    setEditing(null);
    setForm({ code: '', name: '', description: '', root_member_id: '', color_hex: '#1A2B42' });
    setFormOpen(true);
  };

  const openEdit = (b) => {
    setEditing(b);
    setForm({
      code: b.code,
      name: b.name,
      description: b.description || '',
      root_member_id: b.root_member_id || '',
      color_hex: b.color_hex || '#1A2B42',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiRequest(`/api/branches/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        addToast('Cabang keluarga diperbarui.', 'success');
      } else {
        await apiRequest('/api/branches', { method: 'POST', body: JSON.stringify(form) });
        addToast('Cabang keluarga baru dibuat.', 'success');
      }
      setFormOpen(false);
      onRefresh();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/branches/${deleteTarget.id}`, { method: 'DELETE' });
      addToast('Cabang keluarga dihapus.', 'success');
      setDeleteTarget(null);
      onRefresh();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Cabang Keluarga</h1>
          <p className="text-sm text-[#52615A] dark:text-[#A3B3AC]">
            Kelola garis keturunan cabang keluarga besar beserta tokoh pendiri dan anggotanya.
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2]"
          >
            <Plus className="w-4 h-4" /> Buat Cabang Baru
          </button>
        )}
      </div>

      {formOpen && isAdmin && (
        <form onSubmit={handleSave} className="p-5 rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-sm space-y-3">
          <h3 className="text-xl font-bold">{editing ? 'Edit Cabang Keluarga' : 'Buat Cabang Keluarga Baru'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Kode Cabang *</label>
              <input
                type="text"
                required
                placeholder="Misal: SBY"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Nama Cabang *</label>
              <input
                type="text"
                required
                placeholder="Misal: Cabang Surabaya"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Warna</label>
              <input
                type="color"
                value={form.color_hex}
                onChange={(e) => setForm({ ...form, color_hex: e.target.value })}
                className="w-full h-10 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Tokoh Perintis Cabang</label>
              <select
                value={form.root_member_id}
                onChange={(e) => setForm({ ...form, root_member_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              >
                <option value="">-- Pilih Anggota --</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.full_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Deskripsi Cabang</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-3.5 py-2 rounded-xl text-xs font-medium border border-[#E4DDD0]">
              Batal
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1B3B2B] text-white">
              Simpan Cabang
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {branches.map((b) => {
          const bMembers = members.filter((m) => m.branch_id === b.id);
          return (
            <div key={b.id} className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-bold text-xs"
                      style={{ backgroundColor: b.color_hex || '#1A2B42' }}
                    >
                      {b.code}
                    </div>
                    <div>
                      <h3 className="text-xl font-bold">{b.name}</h3>
                      {b.root_member_name && (
                        <p className="text-xs text-[#52615A] dark:text-[#A3B3AC]">Perintis: {b.root_member_name}</p>
                      )}
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(b)} className="p-1.5 rounded-lg hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923]">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button onClick={() => setDeleteTarget(b)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-700">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
                <p className="mt-2.5 text-sm text-[#52615A] dark:text-[#A3B3AC]">{b.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {bMembers.slice(0, 8).map((m) => (
                    <button
                      key={m.id}
                      onClick={() => onSelectMember(m.id)}
                      className="px-2.5 py-1 rounded-lg text-xs bg-[#FAF7F2] dark:bg-[#0D1512] hover:bg-[#F1ECE1] border border-[#E4DDD0] dark:border-[#263830]"
                    >
                      {m.full_name}
                    </button>
                  ))}
                  {bMembers.length > 8 && (
                    <span className="px-2 py-1 text-xs text-[#52615A]">+{bMembers.length - 8} lainnya</span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#F1ECE1] dark:border-[#263830] flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Users className="w-4 h-4 text-[#B0893E]" /> {bMembers.length} Anggota
                </span>
                <button
                  type="button"
                  onClick={() => onOpenBranchTree && onOpenBranchTree(b.id)}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#1B3B2B] dark:text-[#D4AE60] hover:underline"
                >
                  <GitBranch className="w-3.5 h-3.5" /> Lihat Pohon Cabang
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Cabang Keluarga?"
        message={`Cabang "${deleteTarget?.name}" akan dihapus.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
