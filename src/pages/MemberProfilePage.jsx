import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Briefcase,
  GraduationCap,
  Home,
  Phone,
  Lock,
  GitBranch,
  Edit3,
  Heart,
  Users,
  Plus,
  Trash2,
  ImagePlus,
  Star,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { Avatar } from '../components/ui/Avatar.jsx';
import { LightboxModal } from '../components/ui/LightboxModal.jsx';
import { ConfirmModal } from '../components/ui/ConfirmModal.jsx';

export function MemberProfilePage({
  memberId,
  allMembers = [],
  onBack,
  onSelectMember,
  onLocateInTree,
  onEditMember,
  onOpenUploadPhoto,
  refreshTrigger = 0,
  onDataChanged,
}) {
  const { isAdmin, addToast, tr, lang } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lightboxIdx, setLightboxIdx] = useState(null);
  const [photoCatFilter, setPhotoCatFilter] = useState('all');

  // Admin inline relationship linking state
  const [relMode, setRelMode] = useState(null); // 'parent' | 'child' | 'spouse'
  const [targetMemberId, setTargetMemberId] = useState('');
  const [marriageDate, setMarriageDate] = useState('');
  const [marriageStatus, setMarriageStatus] = useState('married');
  const [deletePhotoTarget, setDeletePhotoTarget] = useState(null);

  const loadProfile = async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/api/members/${memberId}`);
      setData(res);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (memberId) loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberId, refreshTrigger]);

  if (loading || !data) {
    return <div className="p-10 text-center text-sm text-[#52615A]">Memuat profil anggota...</div>;
  }

  const { member, parents, spouses, children, siblings, photos, events } = data;
  const filteredPhotos = photoCatFilter === 'all' ? photos : photos.filter((p) => p.category_slug === photoCatFilter);

  const handleLinkRelation = async (e) => {
    e.preventDefault();
    if (!targetMemberId) return;
    try {
      if (relMode === 'parent') {
        await apiRequest('/api/relationships', {
          method: 'POST',
          body: JSON.stringify({ parent_id: Number(targetMemberId), child_id: member.id }),
        });
      } else if (relMode === 'child') {
        await apiRequest('/api/relationships', {
          method: 'POST',
          body: JSON.stringify({ parent_id: member.id, child_id: Number(targetMemberId) }),
        });
      } else if (relMode === 'spouse') {
        await apiRequest('/api/marriages', {
          method: 'POST',
          body: JSON.stringify({
            partner1_id: member.id,
            partner2_id: Number(targetMemberId),
            marriage_date: marriageDate || null,
            status: marriageStatus,
          }),
        });
      }
      addToast('Hubungan keluarga berhasil ditambahkan.', 'success');
      setRelMode(null);
      setTargetMemberId('');
      loadProfile();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleUnlinkRelationship = async (relationshipId) => {
    try {
      await apiRequest(`/api/relationships/${relationshipId}`, { method: 'DELETE' });
      addToast('Relasi orang tua-anak dihapus.', 'success');
      loadProfile();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleUnlinkMarriage = async (marriageId) => {
    try {
      await apiRequest(`/api/marriages/${marriageId}`, { method: 'DELETE' });
      addToast('Data pernikahan dihapus.', 'success');
      loadProfile();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleSetPrimaryPhoto = async (photoId) => {
    try {
      await apiRequest(`/api/photos/${photoId}`, {
        method: 'PUT',
        body: JSON.stringify({ is_primary: true }),
      });
      addToast('Foto utama profil diperbarui.', 'success');
      loadProfile();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDeletePhoto = async () => {
    if (!deletePhotoTarget) return;
    try {
      await apiRequest(`/api/photos/${deletePhotoTarget.id}`, { method: 'DELETE' });
      addToast(tr('Foto dihapus.', 'Photo deleted.'), 'success');
      setDeletePhotoTarget(null);
      loadProfile();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1]"
        >
          <ArrowLeft className="w-4 h-4" /> {tr('Kembali', 'Back')}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onLocateInTree(member.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-[#1A2B42] hover:bg-[#132033] text-white"
          >
            <GitBranch className="w-4 h-4" /> {tr('Lihat di Pohon Keluarga', 'View in Family Tree')}
          </button>
          {isAdmin && (
            <button
              onClick={() => onEditMember(member)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2]"
            >
              <Edit3 className="w-4 h-4" /> {tr('Edit Profil', 'Edit Profile')}
            </button>
          )}
        </div>
      </div>

      {/* Hero Profile Card */}
      <div className="rounded-3xl p-6 sm:p-8 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
          <Avatar src={member.profile_photo_url || member.profile_thumb_url} name={member.full_name} gender={member.gender} size="2xl" />

          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-[#F1ECE1] dark:bg-[#1A2923]">
                {member.member_code}
              </span>
              {(member.generation_name || member.generation_name_en) && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#1B3B2B] text-[#FAF7F2]">
                  {tr('Generasi', 'Generation')} {member.generation_level}: {(lang === 'en' ? member.generation_name_en : member.generation_name) || member.generation_name}
                </span>
              )}
              {member.branch_name && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#1A2B42] text-white">
                  {member.branch_name}
                </span>
              )}
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  member.is_alive ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'
                }`}
              >
                {member.is_alive ? tr('Masih Hidup', 'Living') : tr('Sudah Wafat', 'Deceased')}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold text-[#14221C] dark:text-[#F3EFE6]">{member.full_name}</h1>
            {member.nickname && (
              <p className="text-sm text-[#52615A] dark:text-[#A3B3AC]">{tr('Panggilan akrab:', 'Nickname:')} <span className="font-semibold">{member.nickname}</span></p>
            )}

            <div className="pt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#52615A] dark:text-[#A3B3AC]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#B0893E]" />
                {tr('Lahir:', 'Born:')} {member.birth_place || '-'}, {member.birth_date || '-'}
              </span>
              {member.death_date && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-stone-500" />
                  {tr('Wafat:', 'Died:')} {member.death_date}
                </span>
              )}
              {member.domicile && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#1B3B2B] dark:text-emerald-400" />
                  {member.domicile}
                </span>
              )}
            </div>
          </div>
        </div>

        {member.biography && (
          <div className="mt-6 pt-5 border-t border-[#F1ECE1] dark:border-[#263830]">
            <h3 className="text-lg font-bold mb-1.5">{tr('Biografi', 'Biography')}</h3>
            <p className="text-sm leading-relaxed text-[#14221C]/90 dark:text-[#F3EFE6]/90">{member.biography}</p>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-sm">
          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]">
            <div className="text-xs text-[#52615A] flex items-center gap-1.5 mb-1"><Briefcase className="w-3.5 h-3.5" /> {tr('Pekerjaan', 'Occupation')}</div>
            <div className="font-semibold">{member.occupation || '-'}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]">
            <div className="text-xs text-[#52615A] flex items-center gap-1.5 mb-1"><GraduationCap className="w-3.5 h-3.5" /> {tr('Pendidikan', 'Education')}</div>
            <div className="font-semibold">{member.education || '-'}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]">
            <div className="text-xs text-[#52615A] flex items-center gap-1.5 mb-1"><Home className="w-3.5 h-3.5" /> {tr('Alamat', 'Address')}</div>
            <div className="font-semibold">
              {member.address || (member.privacy_redacted ? <span className="inline-flex items-center gap-1 text-xs italic text-[#52615A]"><Lock className="w-3 h-3" /> {tr('Dilindungi Privasi', 'Privacy Protected')}</span> : '-')}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]">
            <div className="text-xs text-[#52615A] flex items-center gap-1.5 mb-1"><Phone className="w-3.5 h-3.5" /> {tr('Kontak', 'Contact')}</div>
            <div className="font-semibold">
              {member.phone || (member.privacy_redacted ? <span className="inline-flex items-center gap-1 text-xs italic text-[#52615A]"><Lock className="w-3 h-3" /> {tr('Dilindungi Privasi', 'Privacy Protected')}</span> : '-')}
            </div>
          </div>
        </div>
      </div>

      {/* Mini Family Tree + Relationships */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Mini Family Tree */}
        <div className="lg:col-span-5 rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold">{tr('Mini Pohon Kekerabatan', 'Mini Lineage Tree')}</h3>
            <span className="text-[11px] text-[#52615A]">{tr('3 Tingkat Langsung', '3 Direct Levels')}</span>
          </div>

          <div className="space-y-4 tree-canvas-bg rounded-2xl p-4 border border-[#E4DDD0] dark:border-[#263830]">
            {/* Parents Row */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-center text-[#52615A] mb-2">{tr('Orang Tua', 'Parents')}</p>
              <div className="flex justify-center flex-wrap gap-2">
                {parents.length === 0 ? (
                  <span className="text-xs italic text-[#52615A]">{tr('Belum tercatat', 'Not recorded')}</span>
                ) : (
                  parents.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onSelectMember(p.id)}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs hover:border-[#1B3B2B] text-left"
                    >
                      <Avatar src={p.profile_thumb_url} name={p.full_name} gender={p.gender} size="xs" />
                      <span className="text-xs font-semibold max-w-[120px] truncate">{p.full_name}</span>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="w-0.5 h-4 bg-[#1B3B2B]/40 mx-auto" />

            {/* Focus Member & Spouses Row */}
            <div className="flex justify-center items-center flex-wrap gap-2">
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1B3B2B] text-[#FAF7F2] shadow-md border-2 border-[#D4AE60]">
                <Avatar src={member.profile_thumb_url} name={member.full_name} gender={member.gender} size="xs" />
                <span className="text-xs font-bold">{member.full_name}</span>
              </div>
              {spouses.map((s) => (
                <React.Fragment key={s.marriage_id}>
                  <Heart className="w-3.5 h-3.5 text-[#B0893E] fill-[#B0893E]" />
                  <button
                    onClick={() => onSelectMember(s.member.id)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#14201B] border border-[#C59B43] shadow-xs text-left"
                  >
                    <Avatar src={s.member.profile_thumb_url} name={s.member.full_name} gender={s.member.gender} size="xs" />
                    <span className="text-xs font-semibold max-w-[120px] truncate">{s.member.full_name}</span>
                  </button>
                </React.Fragment>
              ))}
            </div>

            <div className="w-0.5 h-4 bg-[#1B3B2B]/40 mx-auto" />

            {/* Children Row */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-center text-[#52615A] mb-2">{tr('Anak', 'Children')} ({children.length})</p>
              <div className="flex justify-center flex-wrap gap-2">
                {children.length === 0 ? (
                  <span className="text-xs italic text-[#52615A]">{tr('Belum ada keturunan tercatat', 'No descendants recorded')}</span>
                ) : (
                  children.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => onSelectMember(c.id)}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs hover:border-[#1B3B2B] text-left"
                    >
                      <Avatar src={c.profile_thumb_url} name={c.full_name} gender={c.gender} size="xs" />
                      <span className="text-xs font-semibold max-w-[120px] truncate">{c.full_name}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Family Connections + Admin Relationship Editor */}
        <div className="lg:col-span-7 rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl font-bold flex items-center gap-2">
              <Users className="w-5 h-5 text-[#B0893E]" /> {tr('Hubungan Kekerabatan', 'Family Relationships')}
            </h3>
            {isAdmin && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setRelMode('parent')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#F1ECE1] dark:bg-[#1A2923] hover:bg-[#E4DDD0]"
                >
                  <Plus className="w-3.5 h-3.5" /> {tr('Orang Tua', 'Parent')}
                </button>
                <button
                  onClick={() => setRelMode('spouse')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#F1ECE1] dark:bg-[#1A2923] hover:bg-[#E4DDD0]"
                >
                  <Plus className="w-3.5 h-3.5" /> {tr('Pasangan', 'Spouse')}
                </button>
                <button
                  onClick={() => setRelMode('child')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#F1ECE1] dark:bg-[#1A2923] hover:bg-[#E4DDD0]"
                >
                  <Plus className="w-3.5 h-3.5" /> {tr('Anak', 'Child')}
                </button>
              </div>
            )}
          </div>

          {relMode && isAdmin && (
            <form onSubmit={handleLinkRelation} className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830] space-y-2.5">
              <div className="text-xs font-bold uppercase text-[#1B3B2B] dark:text-[#D4AE60]">
                {tr(
                  `Tambah ${relMode === 'parent' ? 'Orang Tua' : relMode === 'spouse' ? 'Pasangan' : 'Anak'} untuk ${member.full_name}`,
                  `Add ${relMode === 'parent' ? 'Parent' : relMode === 'spouse' ? 'Spouse' : 'Child'} for ${member.full_name}`
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  required
                  value={targetMemberId}
                  onChange={(e) => setTargetMemberId(e.target.value)}
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830]"
                >
                  <option value="">{tr('-- Pilih Anggota Keluarga --', '-- Select Family Member --')}</option>
                  {allMembers.filter((m) => m.id !== member.id).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} ({(lang === 'en' ? m.generation_name_en : m.generation_name) || 'Gen ?'})
                    </option>
                  ))}
                </select>
                {relMode === 'spouse' && (
                  <>
                    <input
                      type="date"
                      value={marriageDate}
                      onChange={(e) => setMarriageDate(e.target.value)}
                      className="px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830]"
                    />
                    <select
                      value={marriageStatus}
                      onChange={(e) => setMarriageStatus(e.target.value)}
                      className="px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830]"
                    >
                      <option value="married">{tr('Menikah', 'Married')}</option>
                      <option value="widowed">{tr('Cerai Mati', 'Widowed')}</option>
                      <option value="divorced">{tr('Cerai Hidup', 'Divorced')}</option>
                    </select>
                  </>
                )}
                <button type="submit" className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#1B3B2B] text-white">
                  {tr('Tautkan', 'Link')}
                </button>
                <button type="button" onClick={() => setRelMode(null)} className="px-3 py-2 rounded-xl text-xs border border-[#E4DDD0]">
                  {tr('Batal', 'Cancel')}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#52615A] mb-2">{tr('Orang Tua', 'Parents')} ({parents.length})</h4>
              <div className="space-y-1.5">
                {parents.map((p) => (
                  <div key={p.id} className="flex items-center justify-between p-2 rounded-xl bg-[#FAF7F2] dark:bg-[#0D1512]">
                    <button onClick={() => onSelectMember(p.id)} className="flex items-center gap-2 text-left hover:underline min-w-0">
                      <Avatar src={p.profile_thumb_url} name={p.full_name} gender={p.gender} size="xs" />
                      <span className="truncate font-medium">{p.full_name}</span>
                    </button>
                    {isAdmin && (
                      <button onClick={() => handleUnlinkRelationship(p.relationship_id)} className="p-1 text-red-600 hover:bg-red-50 rounded">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {parents.length === 0 && <p className="text-xs italic text-[#52615A]">{tr('Belum tercatat', 'Not recorded')}</p>}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#52615A] mb-2">{tr('Pasangan', 'Spouses')} ({spouses.length})</h4>
              <div className="space-y-1.5">
                {spouses.map((s) => (
                  <div key={s.marriage_id} className="flex items-center justify-between p-2 rounded-xl bg-[#FAF7F2] dark:bg-[#0D1512]">
                    <button onClick={() => onSelectMember(s.member.id)} className="flex items-center gap-2 text-left hover:underline min-w-0">
                      <Avatar src={s.member.profile_thumb_url} name={s.member.full_name} gender={s.member.gender} size="xs" />
                      <div className="min-w-0">
                        <div className="truncate font-medium">{s.member.full_name}</div>
                        <div className="text-[10px] text-[#52615A]">
                          {s.status} {s.marriage_date ? `• ${s.marriage_date.slice(0, 4)}` : ''}
                        </div>
                      </div>
                    </button>
                    {isAdmin && (
                      <button onClick={() => handleUnlinkMarriage(s.marriage_id)} className="p-1 text-red-600 hover:bg-red-50 rounded">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {spouses.length === 0 && <p className="text-xs italic text-[#52615A]">{tr('Belum tercatat', 'Not recorded')}</p>}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#52615A] mb-2">{tr('Anak', 'Children')} ({children.length})</h4>
              <div className="space-y-1.5">
                {children.map((c) => (
                  <div key={c.id} className="flex items-center justify-between p-2 rounded-xl bg-[#FAF7F2] dark:bg-[#0D1512]">
                    <button onClick={() => onSelectMember(c.id)} className="flex items-center gap-2 text-left hover:underline min-w-0">
                      <Avatar src={c.profile_thumb_url} name={c.full_name} gender={c.gender} size="xs" />
                      <span className="truncate font-medium">{c.full_name}</span>
                    </button>
                    {isAdmin && (
                      <button onClick={() => handleUnlinkRelationship(c.relationship_id)} className="p-1 text-red-600 hover:bg-red-50 rounded">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {children.length === 0 && <p className="text-xs italic text-[#52615A]">{tr('Belum tercatat', 'Not recorded')}</p>}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#52615A] mb-2">{tr('Saudara Kandung', 'Siblings')} ({siblings.length})</h4>
              <div className="space-y-1.5">
                {siblings.map((sb) => (
                  <div key={sb.id} className="flex items-center justify-between p-2 rounded-xl bg-[#FAF7F2] dark:bg-[#0D1512]">
                    <button onClick={() => onSelectMember(sb.id)} className="flex items-center gap-2 text-left hover:underline min-w-0">
                      <Avatar src={sb.profile_thumb_url} name={sb.full_name} gender={sb.gender} size="xs" />
                      <span className="truncate font-medium">{sb.full_name}</span>
                    </button>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-[#14201B]">
                      {sb.sibling_type === 'full' ? tr('Sekandung', 'Full') : tr('Tiri', 'Half')}
                    </span>
                  </div>
                ))}
                {siblings.length === 0 && <p className="text-xs italic text-[#52615A]">{tr('Anak tunggal / belum tercatat', 'Only child / not recorded')}</p>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Individual Member Gallery */}
      <div className="rounded-2xl p-5 sm:p-6 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-2xl font-bold">{tr('Galeri Foto Pribadi', 'Personal Photo Gallery')} ({photos.length})</h3>
            <p className="text-xs text-[#52615A] dark:text-[#A3B3AC]">{tr('Foto masa kecil, remaja, dewasa, pernikahan, dan dokumentasi keluarga.', 'Childhood, teenage, adult, wedding, and family photos.')}</p>
          </div>
          {isAdmin && (
            <button
              onClick={() => onOpenUploadPhoto(member.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1B3B2B] text-[#FAF7F2]"
            >
              <ImagePlus className="w-4 h-4" /> {tr('Unggah Foto Anggota', 'Upload Member Photo')}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            ['all', tr('Semua', 'All')],
            ['childhood', tr('Masa Kecil', 'Childhood')],
            ['teen', tr('Remaja', 'Teenage')],
            ['adult', tr('Dewasa', 'Adulthood')],
            ['wedding', tr('Pernikahan', 'Wedding')],
            ['with-family', tr('Bersama Keluarga', 'With Family')],
            ['other-doc', tr('Dokumentasi Lainnya', 'Other Documentation')],
          ].map(([slug, label]) => (
            <button
              key={slug}
              onClick={() => setPhotoCatFilter(slug)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                photoCatFilter === slug
                  ? 'bg-[#1B3B2B] text-white'
                  : 'bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filteredPhotos.length === 0 ? (
          <p className="text-sm text-[#52615A] py-6 text-center">{tr('Belum ada foto pada kategori ini.', 'No photos in this category yet.')}</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {filteredPhotos.map((p, idx) => (
              <div key={p.id} className="group relative rounded-2xl overflow-hidden border border-[#E4DDD0] dark:border-[#263830] bg-[#FAF7F2] dark:bg-[#0D1512]">
                <img
                  src={p.thumbnail_url || p.optimized_url}
                  alt={p.title}
                  onClick={() => setLightboxIdx(idx)}
                  className="w-full h-44 object-cover cursor-pointer group-hover:scale-105 transition-transform duration-300"
                />
                <div className="p-2.5">
                  <p className="text-xs font-bold truncate">{p.title}</p>
                  <p className="text-[10px] text-[#52615A] truncate">{(lang === 'en' ? p.category_name_en : p.category_name) || tr('Dokumentasi', 'Documentation')} {p.photo_date ? `• ${p.photo_date}` : ''}</p>
                </div>
                {p.is_primary === 1 && (
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#B0893E] text-white shadow">
                    {tr('Profil Utama', 'Primary Profile')}
                  </span>
                )}
                {isAdmin && (
                  <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleSetPrimaryPhoto(p.id)}
                      title={tr('Jadikan Foto Profil', 'Set as Profile Photo')}
                      className="p-1.5 rounded-full bg-black/65 text-white hover:bg-[#B0893E]"
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeletePhotoTarget(p)}
                      title={tr('Hapus Foto', 'Delete Photo')}
                      className="p-1.5 rounded-full bg-black/65 text-white hover:bg-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Member Milestones */}
      {events.length > 0 && (
        <div className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs">
          <h3 className="text-xl font-bold mb-3">{tr('Catatan Sejarah Terkait', 'Related Historical Milestones')}</h3>
          <div className="space-y-2.5">
            {events.map((ev) => (
              <div key={ev.id} className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]">
                <div className="flex items-center justify-between text-xs text-[#B0893E] font-bold">
                  <span>{ev.event_year || ev.event_date}</span>
                  <span>{ev.location}</span>
                </div>
                <div className="font-bold mt-0.5">{ev.title}</div>
                <p className="text-xs text-[#52615A] dark:text-[#A3B3AC] mt-1">{ev.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {lightboxIdx !== null && (
        <LightboxModal
          photos={filteredPhotos}
          index={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
          onChangeIndex={setLightboxIdx}
        />
      )}

      <ConfirmModal
        open={Boolean(deletePhotoTarget)}
        title={tr('Hapus Foto?', 'Delete Photo?')}
        message={tr(
          `Foto "${deletePhotoTarget?.title}" akan dihapus permanen dari galeri dan penyimpanan.`,
          `Photo "${deletePhotoTarget?.title}" will be permanently deleted from gallery and storage.`
        )}
        onCancel={() => setDeletePhotoTarget(null)}
        onConfirm={handleDeletePhoto}
      />
    </div>
  );
}
