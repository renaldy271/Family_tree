import React, { useEffect, useState } from 'react';
import { X, Upload, Trash2 } from 'lucide-react';
import { apiRequest, uploadWithProgress } from '../../lib/api.js';
import { Avatar } from '../ui/Avatar.jsx';
import { ImageCropperModal } from '../ui/ImageCropperModal.jsx';
import { useApp } from '../../context/AppContext.jsx';

export function MemberFormModal({ open, member = null, generations = [], branches = [], allMembers = [], onClose, onSaved }) {
  const { addToast } = useApp();
  const isEdit = Boolean(member?.id);

  const [form, setForm] = useState({
    full_name: '',
    nickname: '',
    gender: 'M',
    birth_place: '',
    birth_date: '',
    death_date: '',
    is_alive: true,
    biography: '',
    occupation: '',
    education: '',
    domicile: '',
    address: '',
    phone: '',
    email: '',
    family_notes: '',
    generation_id: '',
    branch_id: '',
    is_private_contact: true,
    father_id: '',
    mother_id: '',
    spouse_id: '',
    marriage_date: '',
  });

  const [rawPhotoFile, setRawPhotoFile] = useState(null);
  const [croppedPhotoFile, setCroppedPhotoFile] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setRawPhotoFile(null);
    setCroppedPhotoFile(null);
    setRemoveExistingPhoto(false);
    if (member) {
      setForm({
        full_name: member.full_name || '',
        nickname: member.nickname || '',
        gender: member.gender || 'M',
        birth_place: member.birth_place || '',
        birth_date: member.birth_date || '',
        death_date: member.death_date || '',
        is_alive: member.is_alive !== 0,
        biography: member.biography || '',
        occupation: member.occupation || '',
        education: member.education || '',
        domicile: member.domicile || '',
        address: member.address || '',
        phone: member.phone || '',
        email: member.email || '',
        family_notes: member.family_notes || '',
        generation_id: member.generation_id || '',
        branch_id: member.branch_id || '',
        is_private_contact: member.is_private_contact !== 0,
        father_id: '',
        mother_id: '',
        spouse_id: '',
        marriage_date: '',
      });
      setPhotoPreviewUrl(member.profile_photo_url || member.profile_thumb_url || '');
    } else {
      setForm({
        full_name: '',
        nickname: '',
        gender: 'M',
        birth_place: '',
        birth_date: '',
        death_date: '',
        is_alive: true,
        biography: '',
        occupation: '',
        education: '',
        domicile: '',
        address: '',
        phone: '',
        email: '',
        family_notes: '',
        generation_id: generations[0]?.id || '',
        branch_id: branches[0]?.id || '',
        is_private_contact: true,
        father_id: '',
        mother_id: '',
        spouse_id: '',
        marriage_date: '',
      });
      setPhotoPreviewUrl('');
    }
  }, [open, member, generations, branches]);

  if (!open) return null;

  const handleFilePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Format foto harus JPG, JPEG, PNG, atau WEBP.');
      return;
    }
    setRawPhotoFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.full_name.trim()) {
      setError('Nama lengkap wajib diisi.');
      return;
    }
    if (form.birth_date && form.death_date && form.death_date < form.birth_date) {
      setError('Tanggal meninggal tidak boleh lebih awal dari tanggal lahir.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        is_alive: form.death_date ? false : form.is_alive,
        generation_id: form.generation_id ? Number(form.generation_id) : null,
        branch_id: form.branch_id ? Number(form.branch_id) : null,
      };

      let savedMember;
      if (isEdit) {
        const res = await apiRequest(`/api/members/${member.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        savedMember = res.member;

        if (removeExistingPhoto && !croppedPhotoFile) {
          await apiRequest(`/api/members/${member.id}/profile-photo`, { method: 'DELETE' });
        }
      } else {
        const res = await apiRequest('/api/members', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        savedMember = res.member;
      }

      if (croppedPhotoFile && savedMember?.id) {
        const fd = new FormData();
        fd.append('files', croppedPhotoFile);
        fd.append('member_id', String(savedMember.id));
        fd.append('title', `Foto Profil ${savedMember.full_name}`);
        fd.append('set_as_profile', 'true');
        fd.append('visibility', 'public');
        await uploadWithProgress('/api/photos/upload', fd);
      }

      addToast(isEdit ? 'Profil anggota diperbarui.' : 'Anggota baru berhasil ditambahkan.', 'success');
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-3xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4DDD0] dark:border-[#263830] bg-[#FAF7F2] dark:bg-[#0D1512] flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">{isEdit ? `Edit Anggota — ${member.member_code}` : 'Tambah Anggota Keluarga Baru'}</h2>
            <p className="text-xs text-[#52615A] dark:text-[#A3B3AC]">Lengkapi informasi personal, posisi generasi, dan profil foto.</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 font-medium">
              {error}
            </div>
          )}

          {/* Profile Photo Upload + Crop */}
          <div className="flex flex-wrap items-center gap-4 p-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]">
            <Avatar
              src={removeExistingPhoto ? '' : photoPreviewUrl}
              name={form.full_name || 'Foto'}
              gender={form.gender}
              size="xl"
            />
            <div className="flex-1 min-w-[200px]">
              <h4 className="text-sm font-bold">Foto Profil Anggota</h4>
              <p className="text-xs text-[#52615A] dark:text-[#A3B3AC] mb-2.5">
                Format JPG, JPEG, PNG, atau WEBP. Mendukung crop, zoom, dan preview sebelum disimpan.
              </p>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Pilih & Crop Foto
                  <input type="file" accept="image/jpeg,image/jpg,image/png,image/webp" onChange={handleFilePick} className="hidden" />
                </label>
                {(photoPreviewUrl && !removeExistingPhoto) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCroppedPhotoFile(null);
                      setPhotoPreviewUrl('');
                      setRemoveExistingPhoto(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Hapus Foto
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Section A: Personal Info */}
          <div>
            <h3 className="text-lg font-bold border-b border-[#E4DDD0] dark:border-[#263830] pb-1.5 mb-3">
              A. Informasi Personal
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Nama Panggilan</label>
                <input
                  type="text"
                  value={form.nickname}
                  onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Jenis Kelamin *</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                >
                  <option value="M">Laki-laki</option>
                  <option value="F">Perempuan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Tempat Lahir</label>
                <input
                  type="text"
                  value={form.birth_place}
                  onChange={(e) => setForm({ ...form, birth_place: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Tanggal Lahir</label>
                <input
                  type="date"
                  value={form.birth_date}
                  onChange={(e) => setForm({ ...form, birth_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Status Kehidupan</label>
                <div className="flex items-center gap-4 pt-1.5">
                  <label className="inline-flex items-center gap-1.5 text-sm cursor-pointer">
                    <input
                      type="radio"
                      checked={form.is_alive && !form.death_date}
                      onChange={() => setForm({ ...form, is_alive: true, death_date: '' })}
                    />
                    Masih Hidup
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-sm cursor-pointer">
                    <input
                      type="radio"
                      checked={!form.is_alive || Boolean(form.death_date)}
                      onChange={() => setForm({ ...form, is_alive: false })}
                    />
                    Wafat
                  </label>
                </div>
              </div>
              {(!form.is_alive || form.death_date) && (
                <div>
                  <label className="block text-xs font-semibold mb-1">Tanggal Meninggal</label>
                  <input
                    type="date"
                    value={form.death_date}
                    onChange={(e) => setForm({ ...form, death_date: e.target.value, is_alive: !e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                  />
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Biografi Singkat</label>
                <textarea
                  rows={2}
                  value={form.biography}
                  onChange={(e) => setForm({ ...form, biography: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                />
              </div>
            </div>
          </div>

          {/* Section B: Family Position */}
          <div>
            <h3 className="text-lg font-bold border-b border-[#E4DDD0] dark:border-[#263830] pb-1.5 mb-3">
              B. Posisi Silsilah & Cabang
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Generasi</label>
                <select
                  value={form.generation_id}
                  onChange={(e) => setForm({ ...form, generation_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                >
                  <option value="">-- Pilih Generasi --</option>
                  {generations.map((g) => (
                    <option key={g.id} value={g.id}>
                      Generasi {g.level_number}: {g.name_id}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Cabang Keluarga</label>
                <select
                  value={form.branch_id}
                  onChange={(e) => setForm({ ...form, branch_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                >
                  <option value="">-- Pilih Cabang --</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>

              {!isEdit && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Ayah (Opsional)</label>
                    <select
                      value={form.father_id}
                      onChange={(e) => setForm({ ...form, father_id: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                    >
                      <option value="">-- Belum Ditautkan --</option>
                      {allMembers.filter((m) => m.gender === 'M').map((m) => (
                        <option key={m.id} value={m.id}>{m.full_name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Ibu (Opsional)</label>
                    <select
                      value={form.mother_id}
                      onChange={(e) => setForm({ ...form, mother_id: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                    >
                      <option value="">-- Belum Ditautkan --</option>
                      {allMembers.filter((m) => m.gender === 'F').map((m) => (
                        <option key={m.id} value={m.id}>{m.full_name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Pasangan (Opsional)</label>
                    <select
                      value={form.spouse_id}
                      onChange={(e) => setForm({ ...form, spouse_id: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                    >
                      <option value="">-- Belum Ditautkan --</option>
                      {allMembers.map((m) => (
                        <option key={m.id} value={m.id}>{m.full_name}</option>
                      ))}
                    </select>
                  </div>
                  {form.spouse_id && (
                    <div>
                      <label className="block text-xs font-semibold mb-1">Tanggal Pernikahan</label>
                      <input
                        type="date"
                        value={form.marriage_date}
                        onChange={(e) => setForm({ ...form, marriage_date: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Section C: Additional Info */}
          <div>
            <h3 className="text-lg font-bold border-b border-[#E4DDD0] dark:border-[#263830] pb-1.5 mb-3">
              C. Informasi Tambahan & Privasi
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Pekerjaan</label>
                <input
                  type="text"
                  value={form.occupation}
                  onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Pendidikan</label>
                <input
                  type="text"
                  value={form.education}
                  onChange={(e) => setForm({ ...form, education: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Domisili (Kota)</label>
                <input
                  type="text"
                  value={form.domicile}
                  onChange={(e) => setForm({ ...form, domicile: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Nomor Telepon (Privat)</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Alamat Lengkap (Privat)</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Catatan Keluarga</label>
                <textarea
                  rows={2}
                  value={form.family_notes}
                  onChange={(e) => setForm({ ...form, family_notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_private_contact}
                    onChange={(e) => setForm({ ...form, is_private_contact: e.target.checked })}
                  />
                  Sembunyikan alamat & telepon dari akun Non-Admin (sesuai kebijakan privasi)
                </label>
              </div>
            </div>
          </div>
        </form>

        <div className="px-6 py-4 border-t border-[#E4DDD0] dark:border-[#263830] bg-[#FAF7F2] dark:bg-[#0D1512] flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1]"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSubmit}
            className="px-5 py-2 rounded-xl text-sm font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2] shadow-md disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Daftarkan Anggota'}
          </button>
        </div>
      </div>

      {rawPhotoFile && (
        <ImageCropperModal
          file={rawPhotoFile}
          onCancel={() => setRawPhotoFile(null)}
          onConfirm={(cropped) => {
            setCroppedPhotoFile(cropped);
            setPhotoPreviewUrl(URL.createObjectURL(cropped));
            setRemoveExistingPhoto(false);
            setRawPhotoFile(null);
          }}
        />
      )}
    </div>
  );
}
