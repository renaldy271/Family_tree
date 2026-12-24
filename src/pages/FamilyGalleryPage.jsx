import React, { useEffect, useState } from 'react';
import { ImagePlus, Search, Edit3, Trash2, Star, Eye } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { LightboxModal } from '../components/ui/LightboxModal.jsx';
import { ConfirmModal } from '../components/ui/ConfirmModal.jsx';

export function FamilyGalleryPage({
  categories = [],
  branches = [],
  generations = [],
  onOpenUpload,
  refreshTrigger = 0,
}) {
  const { isAdmin, addToast, tr, lang } = useApp();
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryId, setCategoryId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [genId, setGenId] = useState('');
  const [q, setQ] = useState('');

  const [lightboxIdx, setLightboxIdx] = useState(null);
  const [editingPhoto, setEditingPhoto] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadPhotos = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (categoryId) params.set('category_id', categoryId);
      if (branchId) params.set('branch_id', branchId);
      if (genId) params.set('generation_id', genId);
      if (q.trim()) params.set('q', q.trim());
      const data = await apiRequest(`/api/photos?${params.toString()}`);
      setPhotos(data.photos || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPhotos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId, branchId, genId, refreshTrigger]);

  const handleSaveMeta = async (e) => {
    e.preventDefault();
    if (!editingPhoto) return;
    try {
      await apiRequest(`/api/photos/${editingPhoto.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editingPhoto.title,
          description: editingPhoto.description,
          photo_date: editingPhoto.photo_date,
          category_id: editingPhoto.category_id,
          visibility: editingPhoto.visibility,
          is_primary: editingPhoto.is_primary,
        }),
      });
      addToast(tr('Metadata foto diperbarui.', 'Photo metadata updated.'), 'success');
      setEditingPhoto(null);
      loadPhotos();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/photos/${deleteTarget.id}`, { method: 'DELETE' });
      addToast(tr('Foto berhasil dihapus.', 'Photo deleted successfully.'), 'success');
      setDeleteTarget(null);
      loadPhotos();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{tr('Galeri Keluarga & Arsip Foto', 'Family Gallery & Photo Archive')}</h1>
          <p className="text-sm text-[#52615A] dark:text-[#A3B3AC]">
            {tr(
              'Dokumentasi foto keluarga besar, generasi, cabang daerah, acara keluarga, dan arsip sejarah.',
              'Extended family photos, generations, regional branches, family events, and historical archives.'
            )}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={onOpenUpload}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2]"
          >
            <ImagePlus className="w-4 h-4" /> {tr('Unggah Foto Baru', 'Upload New Photo')}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs flex flex-wrap gap-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadPhotos();
          }}
          className="relative flex-1 min-w-[200px]"
        >
          <Search className="w-4 h-4 text-[#52615A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tr('Cari judul foto atau nama anggota...', 'Search photo title or member name...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
          />
        </form>

        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
        >
          <option value="">{tr('Semua Kategori', 'All Categories')}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{lang === 'en' ? c.name_en : c.name_id}</option>
          ))}
        </select>

        <select
          value={branchId}
          onChange={(e) => setBranchId(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
        >
          <option value="">{tr('Semua Cabang', 'All Branches')}</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>

        <select
          value={genId}
          onChange={(e) => setGenId(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
        >
          <option value="">{tr('Semua Generasi', 'All Generations')}</option>
          {generations.map((g) => (
            <option key={g.id} value={g.id}>Gen {g.level_number}: {lang === 'en' ? g.name_en : g.name_id}</option>
          ))}
        </select>
      </div>

      {/* Edit Metadata Inline Modal */}
      {editingPhoto && isAdmin && (
        <form onSubmit={handleSaveMeta} className="p-5 rounded-2xl bg-white dark:bg-[#14201B] border-2 border-[#B0893E] shadow-lg space-y-3">
          <h3 className="text-lg font-bold">{tr('Edit Metadata Foto', 'Edit Photo Metadata')}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={editingPhoto.title}
              onChange={(e) => setEditingPhoto({ ...editingPhoto, title: e.target.value })}
              className="px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
            />
            <select
              value={editingPhoto.category_id || ''}
              onChange={(e) => setEditingPhoto({ ...editingPhoto, category_id: e.target.value })}
              className="px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
            >
              <option value="">{tr('Kategori', 'Category')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{lang === 'en' ? c.name_en : c.name_id}</option>
              ))}
            </select>
            <select
              value={editingPhoto.visibility}
              onChange={(e) => setEditingPhoto({ ...editingPhoto, visibility: e.target.value })}
              className="px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
            >
              <option value="public">{tr('Publik', 'Public')}</option>
              <option value="family_only">{tr('Khusus Keluarga', 'Family Only')}</option>
              <option value="admin_only">{tr('Hanya Admin', 'Admin Only')}</option>
            </select>
          </div>
          <textarea
            rows={2}
            value={editingPhoto.description || ''}
            onChange={(e) => setEditingPhoto({ ...editingPhoto, description: e.target.value })}
            placeholder={tr('Deskripsi foto...', 'Photo description...')}
            className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditingPhoto(null)} className="px-3.5 py-1.5 rounded-xl text-xs border border-[#E4DDD0]">
              {tr('Batal', 'Cancel')}
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#1B3B2B] text-white">
              {tr('Simpan Metadata', 'Save Metadata')}
            </button>
          </div>
        </form>
      )}

      {/* Gallery Grid */}
      {loading ? (
        <div className="p-10 text-center text-sm text-[#52615A]">{tr('Memuat galeri foto...', 'Loading photo gallery...')}</div>
      ) : photos.length === 0 ? (
        <div className="p-10 text-center rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] text-sm text-[#52615A]">
          {tr('Belum ada foto pada filter ini.', 'No photos match this filter.')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {photos.map((p, idx) => (
            <div key={p.id} className="group relative rounded-2xl overflow-hidden bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs hover:shadow-md transition-all">
              <div className="relative h-52 overflow-hidden bg-[#FAF7F2] dark:bg-[#0D1512]">
                <img
                  src={p.thumbnail_url || p.optimized_url}
                  alt={p.title}
                  loading="lazy"
                  onClick={() => setLightboxIdx(idx)}
                  className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-300"
                />
                {(p.category_name || p.category_name_en) && (
                  <span className="absolute bottom-2 left-2 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-black/65 text-white backdrop-blur-xs">
                    {(lang === 'en' ? p.category_name_en : p.category_name) || p.category_name}
                  </span>
                )}
                {isAdmin && (
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/90 text-[#14221C] inline-flex items-center gap-1">
                    <Eye className="w-3 h-3" /> {p.visibility}
                  </span>
                )}
                {isAdmin && (
                  <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => setEditingPhoto(p)}
                      className="p-1.5 rounded-full bg-black/70 text-white hover:bg-[#1A2B42]"
                      title="Edit Metadata"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {p.member_id && (
                      <button
                        onClick={async () => {
                          await apiRequest(`/api/photos/${p.id}`, {
                            method: 'PUT',
                            body: JSON.stringify({ is_primary: true }),
                          });
                          addToast('Foto utama profil anggota diatur.', 'success');
                          loadPhotos();
                        }}
                        className="p-1.5 rounded-full bg-black/70 text-white hover:bg-[#B0893E]"
                        title="Jadikan Foto Utama"
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => setDeleteTarget(p)}
                      className="p-1.5 rounded-full bg-black/70 text-white hover:bg-red-600"
                      title="Hapus Foto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="p-3.5">
                <h4 className="font-bold text-sm truncate">{p.title}</h4>
                <p className="text-xs text-[#52615A] dark:text-[#A3B3AC] mt-0.5 line-clamp-2">
                  {p.description || p.member_name || tr('Arsip dokumentasi keluarga', 'Family documentation archive')}
                </p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#52615A] dark:text-[#A3B3AC]">
                  <span>{p.photo_date || '—'}</span>
                  <span>{p.branch_name || (p.generation_level ? `Gen ${p.generation_level}` : '')}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {lightboxIdx !== null && (
        <LightboxModal
          photos={photos}
          index={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
          onChangeIndex={setLightboxIdx}
        />
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={tr('Hapus Foto dari Galeri?', 'Delete Photo from Gallery?')}
        message={tr(`Anda yakin ingin menghapus foto "${deleteTarget?.title}"?`, `Are you sure you want to delete photo "${deleteTarget?.title}"?`)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
