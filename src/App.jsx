import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  GitBranch,
  Users,
  Layers,
  Network,
  Image,
  BookOpen,
  UserCog,
  Settings,
  Home,
  Bell,
  Moon,
  Sun,
  LogIn,
  LogOut,
  Menu,
  X,
  Globe,
  ShieldCheck,
} from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext.jsx';
import { apiRequest } from './lib/api.js';
import { FamilyTreeCanvas } from './components/tree/FamilyTreeCanvas.jsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.jsx';
import { MembersPage } from './pages/MembersPage.jsx';
import { MemberProfilePage } from './pages/MemberProfilePage.jsx';
import { GenerationsPage, BranchesPage } from './pages/GenerationsBranchesPage.jsx';
import { FamilyGalleryPage } from './pages/FamilyGalleryPage.jsx';
import { FamilyHistoryPage } from './pages/FamilyHistoryPage.jsx';
import { UsersManagementPage, SettingsPage } from './pages/UsersSettingsPage.jsx';
import { FamilyViewerHomePage } from './pages/FamilyViewerHomePage.jsx';
import { LoginModal } from './components/modals/LoginModal.jsx';
import { MemberFormModal } from './components/modals/MemberFormModal.jsx';
import { PhotoUploadModal } from './components/modals/PhotoUploadModal.jsx';

function MainShell() {
  const {
    user,
    isAdmin,
    authReady,
    lang,
    setLang,
    tr,
    darkMode,
    setDarkMode,
    t,
    settings,
    logout,
    notifications,
    markNotificationRead,
    addToast,
  } = useApp();

  const [activePage, setActivePage] = useState('overview');
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const [treeFocusId, setTreeFocusId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [loginOpen, setLoginOpen] = useState(false);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [photoDefaultMemberId, setPhotoDefaultMemberId] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const [treeData, setTreeData] = useState({ members: [], relationships: [], marriages: [], generations: [], branches: [] });
  const [categories, setCategories] = useState([]);
  const [refreshTick, setRefreshTick] = useState(0);

  const triggerRefresh = useCallback(() => setRefreshTick((n) => n + 1), []);

  useEffect(() => {
    if (!authReady) return;
    if (isAdmin && activePage === 'overview') {
      setActivePage('dashboard');
    } else if (!isAdmin && ['dashboard', 'users', 'settings'].includes(activePage)) {
      setActivePage('overview');
    }
  }, [isAdmin, authReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadCoreData = useCallback(async () => {
    try {
      const [treeRes, catRes] = await Promise.all([
        apiRequest('/api/tree'),
        apiRequest('/api/photo-categories'),
      ]);
      setTreeData(treeRes);
      setCategories(catRes.categories || []);
    } catch (err) {
      addToast(err.message, 'error');
    }
  }, [addToast]);

  useEffect(() => {
    loadCoreData();
  }, [loadCoreData, refreshTick, user]);

  const openProfile = (memberId) => {
    setSelectedMemberId(memberId);
    setActivePage('profile');
    setSidebarOpen(false);
  };

  const locateInTree = (memberId) => {
    setTreeFocusId(memberId);
    setActivePage('tree');
    setSidebarOpen(false);
  };

  const navItems = isAdmin
    ? [
        { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
        { id: 'tree', label: t.nav.tree, icon: GitBranch },
        { id: 'members', label: t.nav.members, icon: Users },
        { id: 'generations', label: t.nav.generations, icon: Layers },
        { id: 'branches', label: t.nav.branches, icon: Network },
        { id: 'gallery', label: t.nav.gallery, icon: Image },
        { id: 'history', label: t.nav.history, icon: BookOpen },
        { id: 'users', label: t.nav.users, icon: UserCog },
        { id: 'settings', label: t.nav.settings, icon: Settings },
        { id: 'overview', label: t.nav.overview, icon: Home },
      ]
    : [
        { id: 'overview', label: t.nav.overview, icon: Home },
        { id: 'tree', label: t.nav.tree, icon: GitBranch },
        { id: 'members', label: t.nav.members, icon: Users },
        { id: 'gallery', label: t.nav.gallery, icon: Image },
        { id: 'history', label: t.nav.history, icon: BookOpen },
      ];

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="min-h-screen flex bg-[#FAF7F2] dark:bg-[#0D1512] text-[#14221C] dark:text-[#F3EFE6]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-68 shrink-0 bg-[#1B3B2B] dark:bg-[#111D18] text-[#FAF7F2] flex flex-col border-r border-[#142C20] dark:border-[#263830] transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#D4AE60] font-bold">Genealogy Platform</p>
            <h1 className="text-xl font-bold leading-tight mt-0.5">
              {settings.family_name || t.appTitle}
            </h1>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1.5 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id || (activePage === 'profile' && item.id === 'members');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActivePage(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-[#D4AE60] text-[#14221C] font-bold shadow-sm'
                    : 'text-[#FAF7F2]/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 text-xs space-y-2">
          <div className="p-3 rounded-xl bg-white/8 border border-white/10">
            <div className="flex items-center gap-2 font-bold text-[#E8CA82]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span className="truncate">{user ? user.full_name : t.roles.guest}</span>
            </div>
            <div className="text-[11px] opacity-75 mt-0.5">
              {isAdmin ? t.roles.admin : user ? t.roles.viewer : tr('Mode Publik (Baca Saja)', 'Public Mode (Read-Only)')}
            </div>
          </div>

          {user ? (
            <button
              onClick={logout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" /> {t.auth.logout}
            </button>
          ) : (
            <button
              onClick={() => setLoginOpen(true)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#D4AE60] hover:bg-[#C59B43] text-[#14221C] text-xs font-bold transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" /> {t.auth.login}
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-30 bg-[#FAF7F2]/90 dark:bg-[#0D1512]/90 backdrop-blur-md border-b border-[#E4DDD0] dark:border-[#263830] px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830]"
              aria-label="Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:block truncate">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#B0893E]">
                {isAdmin ? 'Admin Workspace' : 'Family Viewer Portal'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Language Toggle */}
            <button
              type="button"
              onClick={() => setLang(lang === 'id' ? 'en' : 'id')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1]"
              title="Ganti Bahasa / Switch Language"
            >
              <Globe className="w-3.5 h-3.5 text-[#1B3B2B] dark:text-[#D4AE60]" />
              {lang.toUpperCase()}
            </button>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1]"
              title={darkMode ? t.common.lightMode : t.common.darkMode}
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#D4AE60]" /> : <Moon className="w-4 h-4 text-[#1A2B42]" />}
            </button>

            {/* Notifications */}
            {user && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative p-2 rounded-xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1]"
                  title={tr('Notifikasi', 'Notifications')}
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-2xl p-3 z-50">
                    <div className="flex items-center justify-between pb-2 border-b border-[#F1ECE1] dark:border-[#263830]">
                      <span className="text-xs font-bold uppercase tracking-wider">{tr('Notifikasi Perubahan', 'Change Notifications')}</span>
                      <button onClick={() => setNotifOpen(false)} className="text-xs text-[#52615A]">{t.common.close}</button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-[#F1ECE1] dark:divide-[#263830]">
                      {notifications.length === 0 ? (
                        <p className="py-4 text-center text-xs text-[#52615A]">{tr('Belum ada notifikasi.', 'No notifications yet.')}</p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            onClick={() => markNotificationRead(n.id)}
                            className={`py-2.5 px-2 cursor-pointer rounded-lg ${n.is_read ? 'opacity-65' : 'bg-[#FAF7F2] dark:bg-[#0D1512]'}`}
                          >
                            <div className="text-xs font-bold">{n.title}</div>
                            <div className="text-[11px] text-[#52615A] dark:text-[#A3B3AC] mt-0.5">{n.message}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {!user && (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2]"
              >
                <LogIn className="w-3.5 h-3.5" /> {t.auth.login}
              </button>
            )}
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {activePage === 'overview' && (
            <FamilyViewerHomePage
              treeData={treeData}
              onNavigate={(pg) => setActivePage(pg)}
              onSelectMember={openProfile}
            />
          )}

          {activePage === 'dashboard' && isAdmin && (
            <AdminDashboardPage
              refreshTrigger={refreshTick}
              onQuickAddMember={() => {
                setEditingMember(null);
                setMemberModalOpen(true);
              }}
              onQuickCreateBranch={() => setActivePage('branches')}
              onQuickUploadPhoto={() => {
                setPhotoDefaultMemberId('');
                setPhotoModalOpen(true);
              }}
              onNavigateTree={() => setActivePage('tree')}
              onSelectMember={openProfile}
            />
          )}

          {activePage === 'tree' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-3xl font-bold">{tr('Pohon Keluarga Interaktif', 'Interactive Family Tree')}</h1>
                  <p className="text-sm text-[#52615A] dark:text-[#A3B3AC]">
                    {tr('Geser kanvas untuk menjelajahi, gulir untuk zoom, dan klik kartu anggota untuk melihat profil lengkap.', 'Drag canvas to pan, scroll to zoom, and click any member card to view their full profile.')}
                  </p>
                </div>
                {isAdmin && (
                  <button
                    onClick={() => {
                      setEditingMember(null);
                      setMemberModalOpen(true);
                    }}
                    className="no-print px-4 py-2 rounded-xl text-sm font-semibold bg-[#1B3B2B] text-[#FAF7F2]"
                  >
                    + {t.dashboard.addMember}
                  </button>
                )}
              </div>

              <FamilyTreeCanvas
                treeData={treeData}
                initialFocusId={treeFocusId}
                onSelectMember={openProfile}
              />
            </div>
          )}

          {activePage === 'members' && (
            <MembersPage
              generations={treeData.generations}
              branches={treeData.branches}
              refreshTrigger={refreshTick}
              onDataChanged={triggerRefresh}
              onAddMember={() => {
                setEditingMember(null);
                setMemberModalOpen(true);
              }}
              onEditMember={(m) => {
                setEditingMember(m);
                setMemberModalOpen(true);
              }}
              onSelectMember={openProfile}
              onLocateInTree={locateInTree}
            />
          )}

          {activePage === 'profile' && selectedMemberId && (
            <MemberProfilePage
              memberId={selectedMemberId}
              allMembers={treeData.members}
              refreshTrigger={refreshTick}
              onDataChanged={triggerRefresh}
              onBack={() => setActivePage('members')}
              onSelectMember={openProfile}
              onLocateInTree={locateInTree}
              onEditMember={(m) => {
                setEditingMember(m);
                setMemberModalOpen(true);
              }}
              onOpenUploadPhoto={(mid) => {
                setPhotoDefaultMemberId(String(mid));
                setPhotoModalOpen(true);
              }}
            />
          )}

          {activePage === 'generations' && (
            <GenerationsPage
              generations={treeData.generations}
              members={treeData.members}
              onRefresh={triggerRefresh}
              onSelectMember={openProfile}
            />
          )}

          {activePage === 'branches' && (
            <BranchesPage
              branches={treeData.branches}
              members={treeData.members}
              onRefresh={triggerRefresh}
              onSelectMember={openProfile}
              onOpenBranchTree={() => setActivePage('tree')}
            />
          )}

          {activePage === 'gallery' && (
            <FamilyGalleryPage
              categories={categories}
              branches={treeData.branches}
              generations={treeData.generations}
              refreshTrigger={refreshTick}
              onOpenUpload={() => {
                setPhotoDefaultMemberId('');
                setPhotoModalOpen(true);
              }}
            />
          )}

          {activePage === 'history' && (
            <FamilyHistoryPage
              branches={treeData.branches}
              members={treeData.members}
              refreshTrigger={refreshTick}
              onSelectMember={openProfile}
            />
          )}

          {activePage === 'users' && isAdmin && <UsersManagementPage />}

          {activePage === 'settings' && isAdmin && <SettingsPage onDataChanged={triggerRefresh} />}
        </main>
      </div>

      {/* Global Modals */}
      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={(loggedUser) => {
          setActivePage(loggedUser.role === 'admin' ? 'dashboard' : 'overview');
        }}
      />

      {isAdmin && (
        <>
          <MemberFormModal
            open={memberModalOpen}
            member={editingMember}
            generations={treeData.generations}
            branches={treeData.branches}
            allMembers={treeData.members}
            onClose={() => setMemberModalOpen(false)}
            onSaved={triggerRefresh}
          />

          <PhotoUploadModal
            open={photoModalOpen}
            categories={categories}
            members={treeData.members}
            branches={treeData.branches}
            generations={treeData.generations}
            defaultMemberId={photoDefaultMemberId}
            onClose={() => setPhotoModalOpen(false)}
            onUploaded={triggerRefresh}
          />
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}
