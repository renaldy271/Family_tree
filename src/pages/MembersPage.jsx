import React, { useEffect, useState } from 'react';
import {
  Search,
  UserPlus,
  Download,
  Upload,
  FileSpreadsheet,
  Eye,
  Edit3,
  Trash2,
  GitBranch,
  Filter,
} from 'lucide-react';
import { apiRequest, getStoredToken, uploadWithProgress } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { Avatar } from '../components/ui/Avatar.jsx';
import { ConfirmModal } from '../components/ui/ConfirmModal.jsx';

export function MembersPage({
  generations = [],
  branches = [],
  onAddMember,
  onEditMember,
  onSelectMember,
  onLocateInTree,
  refreshTrigger = 0,
  onDataChanged,
}) {
  const { isAdmin, user, addToast, t } = useApp();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState('');
  const [genFilter, setGenFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [aliveFilter, setAliveFilter] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [sort, setSort] = useState('gen_asc');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadMembers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (genFilter) params.set('generation_id', genFilter);
      if (branchFilter) params.set('branch_id', branchFilter);
      if (genderFilter) params.set('gender', genderFilter);
      if (aliveFilter) params.set('is_alive', aliveFilter);
      if (birthYear.trim()) params.set('birth_year', birthYear.trim());
      if (sort) params.set('sort', sort);
      const data = await apiRequest(`/api/members?${params.toString()}`);
      setMembers(data.members || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [genFilter, branchFilter, genderFilter, aliveFilter, sort, refreshTrigger]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadMembers();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/members/${deleteTarget.id}`, { method: 'DELETE' });
      addToast(`${deleteTarget.full_name} telah dihapus.`, 'success');
      setDeleteTarget(null);
      loadMembers();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      const token = getStoredToken();
      const res = await fetch('/api/members/export-excel', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Gagal mengekspor Excel');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'silsilah-anggota-keluarga.xlsx';
      a.click();
      URL.revokeObjectURL(url);
      addToast('Data anggota berhasil diekspor ke Excel.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const token = getStoredToken();
      const res = await fetch('/api/members/import-template', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Gagal mengunduh template Excel');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'template-impor-anggota-keluarga.xlsx';
      a.click();
      URL.revokeObjectURL(url);
      addToast('Template Excel berhasil diunduh.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await uploadWithProgress('/api/members/import-excel', fd);
      addToast(`Impor selesai: ${res.imported} ditambahkan, ${res.skipped} dilewati.`, 'success');
      loadMembers();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Direktori Anggota Keluarga</h1>
          <p className="text-sm text-[#52615A] dark:text-[#A3B3AC]">
            Pencarian, penyaringan generasi & cabang, dan pengelolaan profil anggota ({members.length} anggota).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user && (isAdmin || user.permissions?.can_export_data) && (
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1]"
            >
              <Download className="w-4 h-4" /> {t.common.exportExcel}
            </button>
          )}

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-[#FAF7F2] dark:bg-[#1A2923] border border-[#B0893E]/50 text-[#8C6A2B] dark:text-[#D4AE60] hover:bg-[#F1ECE1]"
                title="Unduh file template .xlsx beserta panduan kolom & daftar generasi/cabang"
              >
                <FileSpreadsheet className="w-4 h-4" /> {t.common.downloadTemplate}
              </button>

              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1] cursor-pointer">
                <Upload className="w-4 h-4" /> {t.common.importExcel}
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportExcel} className="hidden" />
              </label>

              <button
                type="button"
                onClick={onAddMember}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2] shadow-sm"
              >
                <UserPlus className="w-4 h-4" /> {t.dashboard.addMember}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Search & Filters Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="p-4 rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs space-y-3"
      >
        <div className="flex flex-wrap gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#52615A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari nama lengkap, panggilan, kode, domisili, atau pekerjaan..."
              className="w-full pl-10 pr-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
            />
          </div>
          <input
            type="text"
            value={birthYear}
            onChange={(e) => setBirthYear(e.target.value)}
            placeholder="Tahun lahir (mis. 1991)"
            className="w-40 px-3 py-2 rounded-xl text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#1A2B42] text-white hover:bg-[#132033] inline-flex items-center gap-1.5"
          >
            <Filter className="w-4 h-4" /> Cari
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <select
            value={genFilter}
            onChange={(e) => setGenFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
          >
            <option value="">Semua Generasi</option>
            {generations.map((g) => (
              <option key={g.id} value={g.id}>Gen {g.level_number}: {g.name_id}</option>
            ))}
          </select>

          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
          >
            <option value="">Semua Cabang</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>

          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
          >
            <option value="">Semua Gender</option>
            <option value="M">Laki-laki</option>
            <option value="F">Perempuan</option>
          </select>

          <select
            value={aliveFilter}
            onChange={(e) => setAliveFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
          >
            <option value="">Semua Status</option>
            <option value="1">Masih Hidup</option>
            <option value="0">Sudah Wafat</option>
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
          >
            <option value="gen_asc">Urut: Generasi Tertua</option>
            <option value="name_asc">Urut: Nama A–Z</option>
            <option value="name_desc">Urut: Nama Z–A</option>
            <option value="birth_asc">Urut: Kelahiran Tertua</option>
            <option value="birth_desc">Urut: Kelahiran Termuda</option>
            <option value="newest">Urut: Baru Ditambahkan</option>
          </select>
        </div>
      </form>

      {/* Members List */}
      {loading ? (
        <div className="p-10 text-center text-sm text-[#52615A]">{t.common.loading}</div>
      ) : members.length === 0 ? (
        <div className="p-10 text-center rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] text-sm text-[#52615A]">
          Tidak ada anggota yang cocok dengan filter pencarian.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {members.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl p-4 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-3"
            >
              <div className="flex items-start gap-3.5">
                <Avatar src={m.profile_thumb_url} name={m.full_name} gender={m.gender} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#F1ECE1] dark:bg-[#1A2923] text-[#52615A] dark:text-[#A3B3AC]">
                      {m.member_code}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        m.is_alive
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300'
                      }`}
                    >
                      {m.is_alive ? 'Hidup' : 'Wafat'}
                    </span>
                  </div>

                  <h3
                    onClick={() => onSelectMember(m.id)}
                    className="text-lg font-bold mt-1 leading-snug cursor-pointer hover:text-[#1B3B2B] dark:hover:text-[#D4AE60] truncate"
                  >
                    {m.full_name}
                  </h3>
                  {m.nickname && (
                    <p className="text-xs text-[#52615A] dark:text-[#A3B3AC]">Panggilan: {m.nickname}</p>
                  )}

                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    {m.generation_name && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#1B3B2B]/10 text-[#1B3B2B] dark:bg-emerald-900/30 dark:text-emerald-300 font-medium">
                        Gen {m.generation_level}
                      </span>
                    )}
                    {m.branch_name && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#1A2B42]/10 text-[#1A2B42] dark:bg-sky-950/50 dark:text-sky-300 font-medium">
                        {m.branch_name}
                      </span>
                    )}
                    {m.birth_date && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#F1ECE1] dark:bg-[#1A2923]">
                        Lahir {m.birth_date.slice(0, 4)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#F1ECE1] dark:border-[#263830] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectMember(m.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[#FAF7F2] dark:bg-[#0D1512] hover:bg-[#F1ECE1] border border-[#E4DDD0] dark:border-[#263830]"
                  >
                    <Eye className="w-3.5 h-3.5" /> Profil
                  </button>
                  <button
                    type="button"
                    onClick={() => onLocateInTree(m.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-[#FAF7F2] dark:bg-[#0D1512] hover:bg-[#F1ECE1] border border-[#E4DDD0] dark:border-[#263830]"
                  >
                    <GitBranch className="w-3.5 h-3.5" /> Pohon
                  </button>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditMember(m)}
                      className="p-1.5 rounded-lg hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923] text-[#1A2B42] dark:text-[#D4AE60]"
                      title="Edit anggota"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(m)}
                      className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50 text-red-700 dark:text-red-400"
                      title="Hapus anggota"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Anggota Keluarga?"
        message={`Anda yakin ingin menghapus "${deleteTarget?.full_name}" dari silsilah? Seluruh tautan hubungan dan foto pribadinya juga akan terhapus permanen.`}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
