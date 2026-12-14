import React, { useEffect, useState } from 'react';
import { Calendar, MapPin, Plus, Edit3, Trash2, BookOpen } from 'lucide-react';
import { apiRequest, uploadWithProgress } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { Avatar } from '../components/ui/Avatar.jsx';
import { ConfirmModal } from '../components/ui/ConfirmModal.jsx';

const EVENT_TYPE_LABELS = {
  birth: 'Kelahiran',
  marriage: 'Pernikahan',
  death: 'Wafat',
  reunion: 'Pertemuan Keluarga',
  migration: 'Perpindahan Domisili',
  milestone: 'Peristiwa Penting',
  history: 'Dokumentasi Sejarah',
};

export function FamilyHistoryPage({ branches = [], members = [], onSelectMember, refreshTrigger = 0 }) {
  const { isAdmin, addToast } = useApp();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    title: '',
    event_type: 'milestone',
    event_date: '',
    event_year: '',
    location: '',
    description: '',
    branch_id: '',
    cover_photo_url: '',
    member_ids: [],
  });

  const loadEvents = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter) params.set('event_type', typeFilter);
      const data = await apiRequest(`/api/events?${params.toString()}`);
      setEvents(data.events || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter, refreshTrigger]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      event_type: 'milestone',
      event_date: '',
      event_year: '',
      location: '',
      description: '',
      branch_id: '',
      cover_photo_url: '',
      member_ids: [],
    });
    setFormOpen(true);
  };

  const openEdit = (ev) => {
    setEditing(ev);
    setForm({
      title: ev.title,
      event_type: ev.event_type,
      event_date: ev.event_date || '',
      event_year: ev.event_year || '',
      location: ev.location || '',
      description: ev.description || '',
      branch_id: ev.branch_id || '',
      cover_photo_url: ev.cover_photo_url || '',
      member_ids: (ev.members || []).map((m) => m.id),
    });
    setFormOpen(true);
  };

  const handleUploadCover = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('files', file);
    fd.append('title', form.title || 'Dokumentasi Sejarah');
    fd.append('visibility', 'public');
    try {
      const res = await uploadWithProgress('/api/photos/upload', fd);
      const url = res.photos?.[0]?.optimized_url || '';
      setForm((prev) => ({ ...prev, cover_photo_url: url }));
      addToast('Foto peristiwa diunggah.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        branch_id: form.branch_id ? Number(form.branch_id) : null,
      };
      if (editing) {
        await apiRequest(`/api/events/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        addToast('Peristiwa sejarah diperbarui.', 'success');
      } else {
        await apiRequest('/api/events', { method: 'POST', body: JSON.stringify(payload) });
        addToast('Peristiwa sejarah ditambahkan.', 'success');
      }
      setFormOpen(false);
      loadEvents();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/events/${deleteTarget.id}`, { method: 'DELETE' });
      addToast('Peristiwa sejarah dihapus.', 'success');
      setDeleteTarget(null);
      loadEvents();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const toggleMember = (id) => {
    setForm((prev) => {
      const exists = prev.member_ids.includes(id);
      return {
        ...prev,
        member_ids: exists ? prev.member_ids.filter((x) => x !== id) : [...prev.member_ids, id],
      };
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Sejarah & Linimasa Keluarga</h1>
          <p className="text-sm text-[#52615A] dark:text-[#A3B3AC]">
            Kronologi peristiwa penting keluarga lintas zaman dari generasi pendiri hingga masa kini.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830]"
          >
            <option value="">Semua Jenis Peristiwa</option>
            {Object.entries(EVENT_TYPE_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>{lbl}</option>
            ))}
          </select>

          {isAdmin && (
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2]"
            >
              <Plus className="w-4 h-4" /> Tambah Peristiwa
            </button>
          )}
        </div>
      </div>

      {formOpen && isAdmin && (
        <form onSubmit={handleSave} className="p-5 rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-sm space-y-4">
          <h3 className="text-xl font-bold">{editing ? 'Edit Peristiwa Sejarah' : 'Tambah Peristiwa Sejarah Baru'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Judul Peristiwa *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Jenis Peristiwa</label>
              <select
                value={form.event_type}
                onChange={(e) => setForm({ ...form, event_type: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              >
                {Object.entries(EVENT_TYPE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>{lbl}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Tanggal</label>
              <input
                type="date"
                value={form.event_date}
                onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Tahun (jika tanggal tidak pasti)</label>
              <input
                type="number"
                placeholder="Misal: 1945"
                value={form.event_year}
                onChange={(e) => setForm({ ...form, event_year: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Lokasi</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Cabang Terkait</label>
              <select
                value={form.branch_id}
                onChange={(e) => setForm({ ...form, branch_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              >
                <option value="">Semua Cabang</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Foto Dokumentasi</label>
              <div className="flex items-center gap-3">
                <label className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#F1ECE1] dark:bg-[#1A2923] cursor-pointer">
                  Unggah Foto Peristiwa
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleUploadCover} className="hidden" />
                </label>
                {form.cover_photo_url && <span className="text-xs text-emerald-700 font-semibold">Foto terpasang ✓</span>}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Deskripsi Sejarah</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Anggota Keluarga Terkait</label>
            <div className="max-h-32 overflow-y-auto flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]">
              {members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleMember(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    form.member_ids.includes(m.id)
                      ? 'bg-[#1B3B2B] text-white'
                      : 'bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830]'
                  }`}
                >
                  {m.full_name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-xl text-xs border border-[#E4DDD0]">
              Batal
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1B3B2B] text-white">
              Simpan Peristiwa
            </button>
          </div>
        </form>
      )}

      {/* Chronological Timeline */}
      {loading ? (
        <div className="p-10 text-center text-sm text-[#52615A]">Memuat linimasa sejarah...</div>
      ) : events.length === 0 ? (
        <div className="p-10 text-center rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] text-sm text-[#52615A]">
          <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-40" />
          Belum ada catatan peristiwa sejarah.
        </div>
      ) : (
        <div className="relative pl-6 sm:pl-10 space-y-6 before:content-[''] before:absolute before:left-2.5 sm:before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#B0893E]/40">
          {events.map((ev) => (
            <div key={ev.id} className="relative">
              <div className="absolute -left-[22px] sm:-left-[30px] top-5 w-4 h-4 rounded-full bg-[#1B3B2B] border-2 border-[#D4AE60] shadow" />

              <div className="rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs overflow-hidden flex flex-col md:flex-row">
                {ev.cover_photo_url && (
                  <img
                    src={ev.cover_photo_url}
                    alt={ev.title}
                    className="w-full md:w-64 h-48 md:h-auto object-cover shrink-0"
                  />
                )}
                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#1B3B2B] text-[#FAF7F2]">
                          {ev.event_year || ev.event_date?.slice(0, 4) || 'Arsip'}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F1ECE1] dark:bg-[#1A2923] text-[#8C6A2B] dark:text-[#D4AE60]">
                          {EVENT_TYPE_LABELS[ev.event_type] || ev.event_type}
                        </span>
                        {ev.branch_name && (
                          <span className="text-xs text-[#52615A] dark:text-[#A3B3AC]">• {ev.branch_name}</span>
                        )}
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-1">
                          <button onClick={() => openEdit(ev)} className="p-1.5 rounded-lg hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923]">
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button onClick={() => setDeleteTarget(ev)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-700">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    <h3 className="text-2xl font-bold mt-2">{ev.title}</h3>
                    <div className="mt-1 flex flex-wrap gap-4 text-xs text-[#52615A] dark:text-[#A3B3AC]">
                      {ev.event_date && (
                        <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {ev.event_date}</span>
                      )}
                      {ev.location && (
                        <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {ev.location}</span>
                      )}
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[#14221C]/90 dark:text-[#F3EFE6]/90">{ev.description}</p>
                  </div>

                  {ev.members?.length > 0 && (
                    <div className="pt-3 border-t border-[#F1ECE1] dark:border-[#263830] flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold text-[#52615A]">Tokoh terkait:</span>
                      {ev.members.map((m) => (
                        <button
                          key={m.id}
                          onClick={() => onSelectMember(m.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830] hover:border-[#1B3B2B]"
                        >
                          <Avatar src={m.profile_thumb_url} name={m.full_name} size="xs" />
                          {m.full_name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Peristiwa Sejarah?"
        message={`Peristiwa "${deleteTarget?.title}" akan dihapus dari linimasa keluarga.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
