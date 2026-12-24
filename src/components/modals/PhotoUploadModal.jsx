import React, { useState } from 'react';
import { X, UploadCloud, Trash2, CheckCircle2 } from 'lucide-react';
import { uploadWithProgress } from '../../lib/api.js';
import { useApp } from '../../context/AppContext.jsx';

export function PhotoUploadModal({
  open,
  categories = [],
  members = [],
  branches = [],
  generations = [],
  defaultMemberId = '',
  onClose,
  onUploaded,
}) {
  const { addToast, tr, lang } = useApp();
  const [files, setFiles] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoDate, setPhotoDate] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [memberId, setMemberId] = useState(defaultMemberId || '');
  const [branchId, setBranchId] = useState('');
  const [generationId, setGenerationId] = useState('');
  const [visibility, setVisibility] = useState('family_only');
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);

  if (!open) return null;

  const validateAndAddFiles = (fileList) => {
    setError('');
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const valid = [];
    for (const f of Array.from(fileList)) {
      if (!allowed.includes(f.type)) {
        setError(`File "${f.name}" ditolak. Gunakan JPG, JPEG, PNG, atau WEBP.`);
        continue;
      }
      if (f.size > 10 * 1024 * 1024) {
        setError(`File "${f.name}" melebihi batas 10 MB.`);
        continue;
      }
      valid.push({ file: f, preview: URL.createObjectURL(f) });
    }
    setFiles((prev) => [...prev, ...valid]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!files.length) {
      setError('Pilih minimal satu foto untuk diunggah.');
      return;
    }

    setUploading(true);
    setProgress(0);
    setError('');
    try {
      const fd = new FormData();
      for (const item of files) fd.append('files', item.file);
      if (title.trim()) fd.append('title', title.trim());
      if (description.trim()) fd.append('description', description.trim());
      if (photoDate) fd.append('photo_date', photoDate);
      if (categoryId) fd.append('category_id', String(categoryId));
      if (memberId) fd.append('member_id', String(memberId));
      if (branchId) fd.append('branch_id', String(branchId));
      if (generationId) fd.append('generation_id', String(generationId));
      fd.append('visibility', visibility);

      await uploadWithProgress('/api/photos/upload', fd, setProgress);
      addToast(
        tr(`${files.length} foto berhasil diunggah dan dioptimalkan!`, `${files.length} photo(s) uploaded and optimized!`),
        'success'
      );
      setFiles([]);
      setTitle('');
      setDescription('');
      onUploaded();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-3xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4DDD0] dark:border-[#263830] bg-[#FAF7F2] dark:bg-[#0D1512] flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">{tr('Unggah Foto Dokumentasi', 'Upload Documentation Photos')}</h2>
            <p className="text-xs text-[#52615A] dark:text-[#A3B3AC]">
              {tr('Mendukung multi-upload drag & drop, optimasi WebP otomatis, dan pembuatan thumbnail.', 'Supports drag & drop multi-upload, automatic WebP optimization, and thumbnail generation.')}
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              validateAndAddFiles(e.dataTransfer.files);
            }}
            className={`border-2 border-dashed rounded-2xl p-6 text-center transition-colors ${
              dragActive
                ? 'border-[#1B3B2B] bg-[#1B3B2B]/5'
                : 'border-[#E4DDD0] dark:border-[#263830] bg-[#FAF7F2]/60 dark:bg-[#0D1512]/50'
            }`}
          >
            <UploadCloud className="w-9 h-9 mx-auto text-[#1B3B2B] dark:text-[#D4AE60] mb-2" />
            <p className="text-sm font-semibold">{tr('Seret & lepaskan beberapa foto di sini', 'Drag & drop multiple photos here')}</p>
            <p className="text-xs text-[#52615A] dark:text-[#A3B3AC] mt-1 mb-3">JPG, JPEG, PNG, WEBP • {tr('Maksimal 10 MB per foto', 'Max 10 MB per photo')}</p>
            <label className="inline-block px-4 py-2 rounded-xl text-xs font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2] cursor-pointer">
              {tr('Pilih File Foto', 'Choose Photo Files')}
              <input
                type="file"
                multiple
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={(e) => validateAndAddFiles(e.target.files)}
                className="hidden"
              />
            </label>
          </div>

          {/* Previews */}
          {files.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {files.map((item, idx) => (
                <div key={idx} className="relative group rounded-xl overflow-hidden border border-[#E4DDD0] dark:border-[#263830] aspect-square">
                  <img src={item.preview} alt={item.file.name} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/65 text-white opacity-90 hover:bg-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Judul Foto', 'Photo Title')}</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={tr('Misal: Reuni Keluarga Yogyakarta', 'E.g.: Yogyakarta Family Reunion')}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Tanggal Foto', 'Photo Date')}</label>
              <input
                type="date"
                value={photoDate}
                onChange={(e) => setPhotoDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Kategori', 'Category')}</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              >
                <option value="">{tr('-- Pilih Kategori --', '-- Select Category --')}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{lang === 'en' ? c.name_en : c.name_id}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Visibilitas Foto', 'Photo Visibility')}</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              >
                <option value="public">{tr('Publik (Semua Pengunjung)', 'Public (All Visitors)')}</option>
                <option value="family_only">{tr('Khusus Keluarga (Login Viewer)', 'Family Only (Logged-In Viewers)')}</option>
                <option value="admin_only">{tr('Hanya Admin', 'Admin Only')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Tautkan ke Anggota (Opsional)', 'Link to Member (Optional)')}</label>
              <select
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              >
                <option value="">{tr('-- Galeri Umum Keluarga --', '-- General Family Gallery --')}</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.full_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Cabang / Generasi (Opsional)', 'Branch / Generation (Optional)')}</label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="px-2.5 py-2 rounded-xl text-xs bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                >
                  <option value="">{tr('Cabang', 'Branch')}</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                <select
                  value={generationId}
                  onChange={(e) => setGenerationId(e.target.value)}
                  className="px-2.5 py-2 rounded-xl text-xs bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                >
                  <option value="">{tr('Generasi', 'Generation')}</option>
                  {generations.map((g) => (
                    <option key={g.id} value={g.id}>Gen {g.level_number}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">{tr('Deskripsi / Keterangan Tambahan', 'Description / Additional Notes')}</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              />
            </div>
          </div>

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span>{tr('Mengunggah & mengoptimalkan gambar...', 'Uploading & optimizing images...')}</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#E4DDD0] dark:bg-[#263830] overflow-hidden">
                <div className="h-full bg-[#1B3B2B] transition-all duration-200" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}
        </form>

        <div className="px-6 py-4 border-t border-[#E4DDD0] dark:border-[#263830] bg-[#FAF7F2] dark:bg-[#0D1512] flex justify-end gap-2.5">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-medium border border-[#E4DDD0] dark:border-[#263830]">
            {tr('Batal', 'Cancel')}
          </button>
          <button
            type="button"
            disabled={uploading || !files.length}
            onClick={handleSubmit}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2] disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            {uploading ? tr('Mengunggah...', 'Uploading...') : tr(`Simpan ${files.length} Foto`, `Save ${files.length} Photo(s)`)}
          </button>
        </div>
      </div>
    </div>
  );
}
