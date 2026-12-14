import express from 'express';
import bcrypt from 'bcryptjs';
import { db, getSetting, setSetting, logActivity } from '../db.js';
import { optionalAuth, requireAuth, requireAdmin, sanitizeMemberForUser } from '../middleware/auth.js';

const router = express.Router();

// Public & Viewer Family Overview Stats
router.get('/overview', optionalAuth, (req, res) => {
  const counts = db.prepare(`
    SELECT
      COUNT(*) AS total_members,
      SUM(CASE WHEN gender = 'M' THEN 1 ELSE 0 END) AS male_count,
      SUM(CASE WHEN gender = 'F' THEN 1 ELSE 0 END) AS female_count,
      SUM(CASE WHEN is_alive = 1 THEN 1 ELSE 0 END) AS living_count,
      SUM(CASE WHEN is_alive = 0 THEN 1 ELSE 0 END) AS deceased_count
    FROM members
  `).get();

  const totalGenerations = db.prepare('SELECT COUNT(*) AS cnt FROM generations').get().cnt;
  const totalBranches = db.prepare('SELECT COUNT(*) AS cnt FROM family_branches').get().cnt;
  const totalPhotos = db.prepare('SELECT COUNT(*) AS cnt FROM family_photos').get().cnt;
  const totalEvents = db.prepare('SELECT COUNT(*) AS cnt FROM family_events').get().cnt;

  const recentMembers = db.prepare(`
    SELECT m.*, g.level_number AS generation_level, g.name_id AS generation_name, b.name AS branch_name
    FROM members m
    LEFT JOIN generations g ON g.id = m.generation_id
    LEFT JOIN family_branches b ON b.id = m.branch_id
    ORDER BY m.created_at DESC, m.id DESC
    LIMIT 6
  `).all().map((m) => sanitizeMemberForUser(m, req.user));

  const settingsRows = db.prepare('SELECT key, value FROM family_settings').all();
  const settings = {};
  for (const s of settingsRows) settings[s.key] = s.value;

  res.json({
    stats: {
      ...counts,
      total_generations: totalGenerations,
      total_branches: totalBranches,
      total_photos: totalPhotos,
      total_events: totalEvents,
    },
    recentMembers,
    settings,
  });
});

// Admin-only Dashboard Analytics
router.get('/admin/dashboard', requireAuth, requireAdmin, (_req, res) => {
  const counts = db.prepare(`
    SELECT
      COUNT(*) AS total_members,
      SUM(CASE WHEN gender = 'M' THEN 1 ELSE 0 END) AS male_count,
      SUM(CASE WHEN gender = 'F' THEN 1 ELSE 0 END) AS female_count,
      SUM(CASE WHEN is_alive = 1 THEN 1 ELSE 0 END) AS living_count,
      SUM(CASE WHEN is_alive = 0 THEN 1 ELSE 0 END) AS deceased_count
    FROM members
  `).get();

  const totalGenerations = db.prepare('SELECT COUNT(*) AS cnt FROM generations').get().cnt;
  const totalBranches = db.prepare('SELECT COUNT(*) AS cnt FROM family_branches').get().cnt;
  const totalPhotos = db.prepare('SELECT COUNT(*) AS cnt FROM family_photos').get().cnt;
  const totalUsers = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;

  const generationBreakdown = db.prepare(`
    SELECT g.id, g.level_number, g.name_id, g.color_hex, COUNT(m.id) AS count
    FROM generations g
    LEFT JOIN members m ON m.generation_id = g.id
    GROUP BY g.id
    ORDER BY g.level_number ASC
  `).all();

  const branchBreakdown = db.prepare(`
    SELECT b.id, b.code, b.name, b.color_hex, COUNT(m.id) AS count
    FROM family_branches b
    LEFT JOIN members m ON m.branch_id = b.id
    GROUP BY b.id
    ORDER BY count DESC
  `).all();

  const recentMembers = db.prepare(`
    SELECT m.*, g.level_number AS generation_level, g.name_id AS generation_name, b.name AS branch_name
    FROM members m
    LEFT JOIN generations g ON g.id = m.generation_id
    LEFT JOIN family_branches b ON b.id = m.branch_id
    ORDER BY m.created_at DESC, m.id DESC
    LIMIT 6
  `).all();

  const recentActivity = db.prepare(`
    SELECT * FROM activity_logs ORDER BY created_at DESC, id DESC LIMIT 12
  `).all();

  res.json({
    stats: {
      ...counts,
      total_generations: totalGenerations,
      total_branches: totalBranches,
      total_photos: totalPhotos,
      total_users: totalUsers,
    },
    generationBreakdown,
    branchBreakdown,
    recentMembers,
    recentActivity,
  });
});

// --- USER MANAGEMENT (ADMIN ONLY) ---
router.get('/users', requireAuth, requireAdmin, (_req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.username, u.email, u.full_name, u.role, u.is_active, u.created_at, u.last_login_at,
           COALESCE(p.can_view_private_info, 0) AS can_view_private_info,
           COALESCE(p.can_view_hidden_photos, 0) AS can_view_hidden_photos,
           COALESCE(p.can_export_data, 1) AS can_export_data,
           p.notes
    FROM users u
    LEFT JOIN user_permissions p ON p.user_id = u.id
    ORDER BY u.id ASC
  `).all();
  res.json({ users });
});

router.post('/users', requireAuth, requireAdmin, (req, res) => {
  const {
    username, email, password, full_name, role = 'viewer', is_active = true,
    can_view_private_info = false, can_view_hidden_photos = false, can_export_data = true, notes = '',
  } = req.body || {};

  if (!username?.trim() || !email?.trim() || !password || !full_name?.trim()) {
    return res.status(400).json({ error: 'Username, email, nama lengkap, dan password wajib diisi.' });
  }
  const dup = db.prepare('SELECT id FROM users WHERE lower(username) = lower(?) OR lower(email) = lower(?)').get(username.trim(), email.trim());
  if (dup) {
    return res.status(409).json({ error: 'Username atau email sudah digunakan.' });
  }

  const hash = bcrypt.hashSync(password, 10);
  const r = db.prepare(`
    INSERT INTO users (username, email, password_hash, full_name, role, is_active)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(username.trim(), email.trim(), hash, full_name.trim(), role === 'admin' ? 'admin' : 'viewer', is_active ? 1 : 0);

  const userId = Number(r.lastInsertRowid);
  db.prepare(`
    INSERT INTO user_permissions (user_id, can_view_private_info, can_view_hidden_photos, can_export_data, notes)
    VALUES (?, ?, ?, ?, ?)
  `).run(userId, can_view_private_info ? 1 : 0, can_view_hidden_photos ? 1 : 0, can_export_data ? 1 : 0, notes || null);

  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'CREATE_USER',
    entityType: 'user',
    entityId: userId,
    summary: `Membuat akun pengguna ${username.trim()} (${role}).`,
  });

  return res.status(201).json({ id: userId });
});

router.put('/users/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });

  const { full_name, email, role, is_active, password, can_view_private_info, can_view_hidden_photos, can_export_data, notes } = req.body || {};
  if (id === req.user.id && is_active === false) {
    return res.status(400).json({ error: 'Tidak dapat menonaktifkan akun Anda sendiri.' });
  }

  const nextHash = password ? bcrypt.hashSync(password, 10) : existing.password_hash;
  db.prepare(`
    UPDATE users SET full_name = ?, email = ?, role = ?, is_active = ?, password_hash = ? WHERE id = ?
  `).run(
    full_name?.trim() || existing.full_name,
    email?.trim() || existing.email,
    role === 'admin' || role === 'viewer' ? role : existing.role,
    is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
    nextHash,
    id
  );

  db.prepare(`
    INSERT INTO user_permissions (user_id, can_view_private_info, can_view_hidden_photos, can_export_data, notes, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      can_view_private_info = excluded.can_view_private_info,
      can_view_hidden_photos = excluded.can_view_hidden_photos,
      can_export_data = excluded.can_export_data,
      notes = excluded.notes,
      updated_at = datetime('now')
  `).run(
    id,
    can_view_private_info ? 1 : 0,
    can_view_hidden_photos ? 1 : 0,
    can_export_data !== false ? 1 : 0,
    notes || null
  );

  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'UPDATE_USER',
    entityType: 'user',
    entityId: id,
    summary: `Memperbarui hak akses akun ${existing.username}.`,
  });

  return res.json({ success: true });
});

router.delete('/users/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) {
    return res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang aktif digunakan.' });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  return res.json({ success: true });
});

// --- SETTINGS ---
router.get('/settings', optionalAuth, (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM family_settings').all();
  const settings = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({ settings });
});

router.put('/settings', requireAuth, requireAdmin, (req, res) => {
  const updates = req.body || {};
  const allowedKeys = [
    'family_name',
    'family_motto',
    'family_history_intro',
    'privacy_hide_addresses_non_admin',
    'privacy_hide_contacts_non_admin',
    'storage_mode',
    's3_bucket',
    's3_region',
    's3_endpoint',
  ];
  for (const k of allowedKeys) {
    if (updates[k] !== undefined) {
      setSetting(k, updates[k]);
    }
  }
  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'UPDATE_SETTINGS',
    entityType: 'settings',
    summary: 'Memperbarui pengaturan keluarga & privasi.',
  });
  return res.json({ success: true });
});

// --- ACTIVITY LOGS & NOTIFICATIONS ---
router.get('/activity-logs', requireAuth, requireAdmin, (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const logs = db.prepare('SELECT * FROM activity_logs ORDER BY created_at DESC, id DESC LIMIT ?').all(limit);
  res.json({ logs });
});

router.get('/notifications', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM notifications ORDER BY created_at DESC, id DESC LIMIT 20').all();
  const notifications = rows.map((n) => {
    let readBy = [];
    try { readBy = JSON.parse(n.read_by_json || '[]'); } catch { readBy = []; }
    return {
      ...n,
      is_read: readBy.includes(req.user.id),
    };
  });
  res.json({ notifications });
});

router.post('/notifications/:id/read', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const n = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
  if (!n) return res.status(404).json({ error: 'Notifikasi tidak ditemukan.' });
  let readBy = [];
  try { readBy = JSON.parse(n.read_by_json || '[]'); } catch { readBy = []; }
  if (!readBy.includes(req.user.id)) readBy.push(req.user.id);
  db.prepare('UPDATE notifications SET read_by_json = ? WHERE id = ?').run(JSON.stringify(readBy), id);
  return res.json({ success: true });
});

// --- BACKUP & RESTORE (ADMIN ONLY) ---
router.get('/backup/export', requireAuth, requireAdmin, (req, res) => {
  const snapshot = {
    exported_at: new Date().toISOString(),
    exported_by: req.user.username,
    version: '1.0',
    tables: {
      generations: db.prepare('SELECT * FROM generations').all(),
      family_branches: db.prepare('SELECT * FROM family_branches').all(),
      members: db.prepare('SELECT * FROM members').all(),
      relationships: db.prepare('SELECT * FROM relationships').all(),
      marriages: db.prepare('SELECT * FROM marriages').all(),
      photo_categories: db.prepare('SELECT * FROM photo_categories').all(),
      family_events: db.prepare('SELECT * FROM family_events').all(),
      event_members: db.prepare('SELECT * FROM event_members').all(),
      family_photos: db.prepare('SELECT * FROM family_photos').all(),
      family_settings: db.prepare('SELECT * FROM family_settings').all(),
    },
  };

  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'BACKUP_EXPORT',
    entityType: 'system',
    summary: 'Mengunduh cadangan penuh database silsilah keluarga.',
  });

  res.setHeader('Content-Disposition', `attachment; filename="family-tree-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(snapshot, null, 2));
});

router.post('/backup/restore', requireAuth, requireAdmin, (req, res) => {
  const { tables } = req.body || {};
  if (!tables || !Array.isArray(tables.members) || !Array.isArray(tables.generations)) {
    return res.status(400).json({ error: 'Format file backup tidak valid.' });
  }

  try {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN TRANSACTION;');

    const clearOrder = [
      'event_members',
      'family_photos',
      'family_events',
      'marriages',
      'relationships',
      'members',
      'family_branches',
      'generations',
      'photo_categories',
      'family_settings',
    ];
    for (const tbl of clearOrder) {
      db.prepare(`DELETE FROM ${tbl}`).run();
    }

    const insertRows = (table, rows) => {
      if (!Array.isArray(rows) || !rows.length) return;
      const cols = Object.keys(rows[0]);
      const placeholders = cols.map(() => '?').join(',');
      const stmt = db.prepare(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${placeholders})`);
      for (const r of rows) {
        stmt.run(...cols.map((c) => (r[c] === undefined ? null : r[c])));
      }
    };

    insertRows('generations', tables.generations);
    insertRows('family_branches', tables.family_branches);
    insertRows('photo_categories', tables.photo_categories);
    insertRows('members', tables.members);
    insertRows('relationships', tables.relationships);
    insertRows('marriages', tables.marriages);
    insertRows('family_events', tables.family_events);
    insertRows('event_members', tables.event_members);
    insertRows('family_photos', tables.family_photos);
    insertRows('family_settings', tables.family_settings);

    db.exec('COMMIT;');
    db.exec('PRAGMA foreign_keys = ON;');

    logActivity({
      userId: req.user.id,
      userName: req.user.full_name,
      action: 'BACKUP_RESTORE',
      entityType: 'system',
      summary: `Memulihkan database dari backup (${tables.members.length} anggota).`,
    });

    return res.json({ success: true, restoredMembers: tables.members.length });
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch { /* ignore */ }
    db.exec('PRAGMA foreign_keys = ON;');
    return res.status(500).json({ error: `Gagal memulihkan backup: ${err.message}` });
  }
});

export default router;
