import React, { useEffect, useState } from 'react';
import { GitBranch, Users, Layers, Image, BookOpen, ArrowRight, Eye } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { Avatar } from '../components/ui/Avatar.jsx';
import { FamilyTreeCanvas } from '../components/tree/FamilyTreeCanvas.jsx';

export function FamilyViewerHomePage({
  treeData,
  onNavigate,
  onSelectMember,
}) {
  const { settings, user, t, tr } = useApp();
  const [overview, setOverview] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [events, setEvents] = useState([]);

  useEffect(() => {
    apiRequest('/api/overview').then(setOverview).catch(() => {});
    apiRequest('/api/photos').then((d) => setPhotos((d.photos || []).slice(0, 4))).catch(() => {});
    apiRequest('/api/events').then((d) => setEvents((d.events || []).slice(0, 3))).catch(() => {});
  }, [user]);

  const stats = overview?.stats || {};
  const familyName = settings.family_name || 'Keluarga Besar Wirakusuma';
  const motto = settings.family_motto || 'Menjaga Akar, Merangkai Generasi, Melestarikan Sejarah';
  const intro = settings.family_history_intro || '';

  return (
    <div className="space-y-8">
      {/* Welcome Hero */}
      <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#1B3B2B] via-[#1A2B42] to-[#14221C] text-[#FAF7F2] p-7 sm:p-10 shadow-xl">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#D4AE60]/40 text-xs font-semibold text-[#E8CA82]">
            <Eye className="w-3.5 h-3.5" />
            {user?.role === 'viewer' ? t.auth.viewerNotice : tr('Portal Silsilah Resmi Keluarga', 'Official Family Heritage Portal')}
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold leading-tight">{familyName}</h1>
          <p className="text-base sm:text-lg italic font-serif-display text-[#E8CA82]">{motto}</p>
          <p className="text-sm text-[#FAF7F2]/85 leading-relaxed max-w-2xl">{intro}</p>

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              onClick={() => onNavigate('tree')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#D4AE60] hover:bg-[#C59B43] text-[#14221C] shadow-md transition-transform hover:scale-[1.02]"
            >
              <GitBranch className="w-4 h-4" /> {tr('Jelajahi Silsilah Lengkap', 'Explore Full Family Tree')}
            </button>
            <button
              onClick={() => onNavigate('members')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/20 border border-white/20"
            >
              <Users className="w-4 h-4" /> {tr('Cari Anggota Keluarga', 'Search Family Members')}
            </button>
          </div>
        </div>
      </section>

      {/* Family Statistics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs">
          <Users className="w-5 h-5 text-[#1B3B2B] dark:text-[#D4AE60] mb-2" />
          <div className="text-3xl font-serif-display font-bold">{stats.total_members ?? '—'}</div>
          <div className="text-xs text-[#52615A] dark:text-[#A3B3AC]">{tr('Total Anggota Tercatat', 'Total Recorded Members')}</div>
        </div>
        <div className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs">
          <Layers className="w-5 h-5 text-[#1A2B42] dark:text-[#D4AE60] mb-2" />
          <div className="text-3xl font-serif-display font-bold">{stats.total_generations ?? '—'}</div>
          <div className="text-xs text-[#52615A] dark:text-[#A3B3AC]">{tr('Tingkatan Generasi', 'Generation Levels')}</div>
        </div>
        <div className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs">
          <GitBranch className="w-5 h-5 text-[#8C6A2B] dark:text-[#D4AE60] mb-2" />
          <div className="text-3xl font-serif-display font-bold">{stats.total_branches ?? '—'}</div>
          <div className="text-xs text-[#52615A] dark:text-[#A3B3AC]">{tr('Cabang Keluarga Besar', 'Family Branches')}</div>
        </div>
        <div className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs">
          <Image className="w-5 h-5 text-[#2E5A44] dark:text-[#D4AE60] mb-2" />
          <div className="text-3xl font-serif-display font-bold">{stats.total_photos ?? '—'}</div>
          <div className="text-xs text-[#52615A] dark:text-[#A3B3AC]">{tr('Foto & Arsip Sejarah', 'Photos & Historical Archives')}</div>
        </div>
      </section>

      {/* Interactive Tree Preview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold">{tr('Pratinjau Pohon Keluarga', 'Family Tree Preview')}</h2>
            <p className="text-xs sm:text-sm text-[#52615A] dark:text-[#A3B3AC]">{tr('Klik salah satu kartu anggota untuk membuka profil lengkapnya.', 'Click any member card to open their full profile.')}</p>
          </div>
          <button
            onClick={() => onNavigate('tree')}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#1B3B2B] dark:text-[#D4AE60] hover:underline"
          >
            {tr('Silsilah Lengkap', 'Full Tree')} <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <FamilyTreeCanvas
          treeData={treeData}
          compactPreview
          onSelectMember={onSelectMember}
          onOpenFullTree={() => onNavigate('tree')}
        />
      </section>

      {/* Recent Members + Gallery + History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-2xl font-bold">{tr('Anggota Terbaru', 'Recent Members')}</h3>
            <button onClick={() => onNavigate('members')} className="text-xs font-semibold text-[#1B3B2B] dark:text-[#D4AE60] hover:underline">
              {tr('Semua →', 'All →')}
            </button>
          </div>
          <div className="divide-y divide-[#F1ECE1] dark:divide-[#263830]">
            {(overview?.recentMembers || []).map((m) => (
              <button
                key={m.id}
                onClick={() => onSelectMember(m.id)}
                className="w-full py-2.5 flex items-center gap-3 text-left hover:bg-[#FAF7F2] dark:hover:bg-[#1A2923] px-2 rounded-xl transition-colors"
              >
                <Avatar src={m.profile_thumb_url} name={m.full_name} gender={m.gender} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold truncate">{m.full_name}</div>
                  <div className="text-xs text-[#52615A] dark:text-[#A3B3AC] truncate">
                    {m.generation_name || ''} • {m.branch_name || ''}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-2xl font-bold">{tr('Galeri Keluarga', 'Family Gallery')}</h3>
              <button onClick={() => onNavigate('gallery')} className="text-xs font-semibold text-[#1B3B2B] dark:text-[#D4AE60] hover:underline">
                {tr('Lihat Galeri →', 'View Gallery →')}
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {photos.map((p) => (
                <div key={p.id} onClick={() => onNavigate('gallery')} className="rounded-xl overflow-hidden border border-[#E4DDD0] dark:border-[#263830] cursor-pointer group">
                  <img src={p.thumbnail_url || p.optimized_url} alt={p.title} className="w-full h-24 object-cover group-hover:scale-105 transition-transform" />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-2xl font-bold flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#B0893E]" /> {tr('Sejarah Keluarga', 'Family History')}
              </h3>
              <button onClick={() => onNavigate('history')} className="text-xs font-semibold text-[#1B3B2B] dark:text-[#D4AE60] hover:underline">
                {tr('Linimasa →', 'Timeline →')}
              </button>
            </div>
            <div className="space-y-2.5">
              {events.map((ev) => (
                <div key={ev.id} className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]">
                  <span className="text-xs font-bold text-[#B0893E]">{ev.event_year || ev.event_date}</span>
                  <div className="text-sm font-bold">{ev.title}</div>
                  <p className="text-xs text-[#52615A] dark:text-[#A3B3AC] line-clamp-1">{ev.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
