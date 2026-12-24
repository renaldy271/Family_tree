import React, { useEffect, useState } from 'react';
import {
  Users,
  Layers,
  GitBranch,
  HeartPulse,
  UserPlus,
  FolderPlus,
  ImagePlus,
  Network,
  Clock,
  Activity,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { Avatar } from '../components/ui/Avatar.jsx';

export function AdminDashboardPage({
  onQuickAddMember,
  onQuickCreateBranch,
  onQuickUploadPhoto,
  onNavigateTree,
  onSelectMember,
  refreshTrigger = 0,
}) {
  const { t, tr, addToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest('/api/admin/dashboard')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshTrigger, addToast]);

  if (loading || !data) {
    return (
      <div className="p-8 text-center text-sm text-[#52615A] dark:text-[#A3B3AC]">
        {t.common.loading}
      </div>
    );
  }

  const s = data.stats;
  const statCards = [
    { label: t.dashboard.totalMembers, value: s.total_members, sub: `${s.male_count} ${tr('L', 'M')} • ${s.female_count} ${tr('P', 'F')}`, icon: Users, color: 'bg-[#1B3B2B] text-[#FAF7F2]' },
    { label: t.dashboard.totalGenerations, value: s.total_generations, sub: tr('Tingkat Silsilah', 'Lineage Levels'), icon: Layers, color: 'bg-[#1A2B42] text-[#FAF7F2]' },
    { label: t.dashboard.totalBranches, value: s.total_branches, sub: tr('Garis Keturunan', 'Family Lines'), icon: GitBranch, color: 'bg-[#8C6A2B] text-[#FAF7F2]' },
    { label: `${t.dashboard.livingCount} / ${t.dashboard.deceasedCount}`, value: `${s.living_count} / ${s.deceased_count}`, sub: `${s.total_photos} ${tr('Foto', 'Photos')} • ${s.total_users} ${tr('Akun', 'Accounts')}`, icon: HeartPulse, color: 'bg-[#2E5A44] text-[#FAF7F2]' },
  ];

  const maxGenCount = Math.max(1, ...(data.generationBreakdown || []).map((g) => g.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-[#14221C] dark:text-[#F3EFE6]">{t.dashboard.title}</h1>
          <p className="text-sm text-[#52615A] dark:text-[#A3B3AC]">
            {tr('Ringkasan statistik keluarga, sebaran generasi, anggota terbaru, dan log aktivitas admin.', 'Summary of family statistics, generation distribution, recent members, and admin activity logs.')}
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          onClick={onQuickAddMember}
          className="flex items-center gap-3 p-4 rounded-2xl bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2] shadow-sm transition-all text-left"
        >
          <UserPlus className="w-5 h-5 text-[#D4AE60] shrink-0" />
          <div>
            <div className="text-sm font-bold">{t.dashboard.addMember}</div>
            <div className="text-[11px] opacity-80">{tr('Input profil baru', 'Create new profile')}</div>
          </div>
        </button>
        <button
          onClick={onQuickCreateBranch}
          className="flex items-center gap-3 p-4 rounded-2xl bg-white dark:bg-[#14201B] hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923] border border-[#E4DDD0] dark:border-[#263830] shadow-xs transition-all text-left"
        >
          <FolderPlus className="w-5 h-5 text-[#1A2B42] dark:text-[#D4AE60] shrink-0" />
          <div>
            <div className="text-sm font-bold">{t.dashboard.createBranch}</div>
            <div className="text-[11px] text-[#52615A] dark:text-[#A3B3AC]">{tr('Kelola cabang baru', 'Manage branches')}</div>
          </div>
        </button>
        <button
          onClick={onQuickUploadPhoto}
          className="flex items-center gap-3 p-4 rounded-2xl bg-white dark:bg-[#14201B] hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923] border border-[#E4DDD0] dark:border-[#263830] shadow-xs transition-all text-left"
        >
          <ImagePlus className="w-5 h-5 text-[#8C6A2B] dark:text-[#D4AE60] shrink-0" />
          <div>
            <div className="text-sm font-bold">{t.dashboard.uploadPhoto}</div>
            <div className="text-[11px] text-[#52615A] dark:text-[#A3B3AC]">{tr('Multi-upload galeri', 'Multi-photo upload')}</div>
          </div>
        </button>
        <button
          onClick={onNavigateTree}
          className="flex items-center gap-3 p-4 rounded-2xl bg-white dark:bg-[#14201B] hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923] border border-[#E4DDD0] dark:border-[#263830] shadow-xs transition-all text-left"
        >
          <Network className="w-5 h-5 text-[#1B3B2B] dark:text-emerald-400 shrink-0" />
          <div>
            <div className="text-sm font-bold">{t.dashboard.viewTree}</div>
            <div className="text-[11px] text-[#52615A] dark:text-[#A3B3AC]">{tr('Visualisasi silsilah', 'Lineage visualization')}</div>
          </div>
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <div
              key={i}
              className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#52615A] dark:text-[#A3B3AC]">{card.label}</p>
                <p className="text-3xl font-serif-display font-bold mt-1">{card.value}</p>
                <p className="text-xs text-[#52615A] dark:text-[#A3B3AC] mt-1">{card.sub}</p>
              </div>
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${card.color}`}>
                <Icon className="w-6 h-6" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Breakdown Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs">
          <h3 className="text-xl font-bold mb-4">{tr('Sebaran Per Generasi', 'Distribution by Generation')}</h3>
          <div className="space-y-3">
            {(data.generationBreakdown || []).map((g) => (
              <div key={g.id}>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span>Gen {g.level_number} — {g.name_id}</span>
                  <span>{g.count} {tr('anggota', 'members')}</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#F1ECE1] dark:bg-[#1A2923] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(4, (g.count / maxGenCount) * 100)}%`,
                      backgroundColor: g.color_hex || '#1B3B2B',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs">
          <h3 className="text-xl font-bold mb-4">{tr('Sebaran Cabang Keluarga', 'Distribution by Branch')}</h3>
          <div className="space-y-3">
            {(data.branchBreakdown || []).map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830]"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="w-3 h-8 rounded-full"
                    style={{ backgroundColor: b.color_hex || '#1A2B42' }}
                  />
                  <div>
                    <div className="text-sm font-bold">{b.name}</div>
                    <div className="text-[11px] text-[#52615A] dark:text-[#A3B3AC]">{tr('Kode:', 'Code:')} {b.code}</div>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830]">
                  {b.count} {tr('Anggota', 'Members')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Members + Activity Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-[#B0893E]" />
            <h3 className="text-xl font-bold">{t.dashboard.recentMembers}</h3>
          </div>
          <div className="divide-y divide-[#F1ECE1] dark:divide-[#263830]">
            {(data.recentMembers || []).map((m) => (
              <div
                key={m.id}
                onClick={() => onSelectMember(m.id)}
                className="py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FAF7F2] dark:hover:bg-[#1A2923] px-2 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={m.profile_thumb_url} name={m.full_name} gender={m.gender} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{m.full_name}</p>
                    <p className="text-[11px] text-[#52615A] dark:text-[#A3B3AC] truncate">
                      {m.generation_name || '-'} • {m.branch_name || '-'}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-[#52615A] dark:text-[#A3B3AC]">{m.member_code}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl p-5 bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-[#1B3B2B] dark:text-emerald-400" />
            <h3 className="text-xl font-bold">{t.dashboard.recentActivity}</h3>
          </div>
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {(data.recentActivity || []).map((log) => (
              <div key={log.id} className="p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#0D1512] border border-[#E4DDD0] dark:border-[#263830] text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#1B3B2B] dark:text-[#D4AE60]">{log.action}</span>
                  <span className="text-[10px] text-[#52615A] dark:text-[#A3B3AC]">{log.created_at}</span>
                </div>
                <p className="mt-1 text-[#14221C] dark:text-[#F3EFE6]">{log.summary}</p>
                <p className="mt-0.5 text-[10px] text-[#52615A] dark:text-[#A3B3AC]">{tr('Oleh:', 'By:')} {log.user_name}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
