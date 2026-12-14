import express from 'express';
import { db, logActivity, createNotification } from '../db.js';
import { optionalAuth, requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// --- GENERATIONS ---
router.get('/generations', (_req, res) => {
  const generations = db.prepare(`
    SELECT g.*, COUNT(m.id) AS member_count,
           SUM(CASE WHEN m.is_alive = 1 THEN 1 ELSE 0 END) AS living_count
    FROM generations g
    LEFT JOIN members m ON m.generation_id = g.id
    GROUP BY g.id
    ORDER BY g.level_number ASC
  `).all();
  res.json({ generations });
});

router.post('/generations', requireAuth, requireAdmin, (req, res) => {
  const { level_number, name_id, name_en, description, color_hex = '#1B3B2B' } = req.body || {};
  const lvl = Number(level_number);
  if (!lvl || lvl < 1 || !name_id?.trim()) {
    return res.status(400).json({ error: 'Nomor tingkat generasi dan nama generasi wajib diisi.' });
  }
  const dup = db.prepare('SELECT id FROM generations WHERE level_number = ?').get(lvl);
  if (dup) {
    return res.status(409).json({ error: `Generasi tingkat ${lvl} sudah ada.` });
  }

  const r = db.prepare(`
    INSERT INTO generations (level_number, name_id, name_en, description, color_hex)
    VALUES (?, ?, ?, ?, ?)
  `).run(lvl, name_id.trim(), (name_en || name_id).trim(), description?.trim() || null, color_hex);

  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'CREATE_GENERATION',
    entityType: 'generation',
    entityId: Number(r.lastInsertRowid),
    summary: `Menambahkan Generasi ${lvl}: ${name_id.trim()}.`,
  });

  return res.status(201).json({ generation: db.prepare('SELECT * FROM generations WHERE id = ?').get(r.lastInsertRowid) });
});

router.put('/generations/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM generations WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Generasi tidak ditemukan.' });

  const { level_number, name_id, name_en, description, color_hex } = req.body || {};
  db.prepare(`
    UPDATE generations SET level_number = ?, name_id = ?, name_en = ?, description = ?, color_hex = ? WHERE id = ?
  `).run(
    level_number ? Number(level_number) : existing.level_number,
    name_id?.trim() || existing.name_id,
    name_en?.trim() || existing.name_en,
    description !== undefined ? description?.trim() || null : existing.description,
    color_hex || existing.color_hex,
    id
  );
  return res.json({ generation: db.prepare('SELECT * FROM generations WHERE id = ?').get(id) });
});

router.delete('/generations/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM generations WHERE id = ?').run(id);
  return res.json({ success: true });
});

// --- FAMILY BRANCHES ---
router.get('/branches', (_req, res) => {
  const branches = db.prepare(`
    SELECT b.*,
           COUNT(m.id) AS member_count,
           rm.full_name AS root_member_name
    FROM family_branches b
    LEFT JOIN members m ON m.branch_id = b.id
    LEFT JOIN members rm ON rm.id = b.root_member_id
    GROUP BY b.id
    ORDER BY b.id ASC
  `).all();
  res.json({ branches });
});

router.post('/branches', requireAuth, requireAdmin, (req, res) => {
  const { code, name, description, root_member_id, color_hex = '#1A2B42' } = req.body || {};
  if (!code?.trim() || !name?.trim()) {
    return res.status(400).json({ error: 'Kode dan nama cabang keluarga wajib diisi.' });
  }
  const dup = db.prepare('SELECT id FROM family_branches WHERE lower(code) = lower(?) OR lower(name) = lower(?)').get(code.trim(), name.trim());
  if (dup) {
    return res.status(409).json({ error: 'Kode atau nama cabang keluarga sudah terdaftar.' });
  }

  const r = db.prepare(`
    INSERT INTO family_branches (code, name, description, root_member_id, color_hex)
    VALUES (?, ?, ?, ?, ?)
  `).run(code.trim().toUpperCase(), name.trim(), description?.trim() || null, root_member_id ? Number(root_member_id) : null, color_hex);

  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'CREATE_BRANCH',
    entityType: 'branch',
    entityId: Number(r.lastInsertRowid),
    summary: `Membuat cabang keluarga baru: ${name.trim()} (${code.trim().toUpperCase()}).`,
  });

  return res.status(201).json({ branch: db.prepare('SELECT * FROM family_branches WHERE id = ?').get(r.lastInsertRowid) });
});

router.put('/branches/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM family_branches WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Cabang keluarga tidak ditemukan.' });

  const { code, name, description, root_member_id, color_hex } = req.body || {};
  db.prepare(`
    UPDATE family_branches SET code = ?, name = ?, description = ?, root_member_id = ?, color_hex = ? WHERE id = ?
  `).run(
    code?.trim().toUpperCase() || existing.code,
    name?.trim() || existing.name,
    description !== undefined ? description?.trim() || null : existing.description,
    root_member_id !== undefined ? (root_member_id ? Number(root_member_id) : null) : existing.root_member_id,
    color_hex || existing.color_hex,
    id
  );
  return res.json({ branch: db.prepare('SELECT * FROM family_branches WHERE id = ?').get(id) });
});

router.delete('/branches/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM family_branches WHERE id = ?').run(id);
  return res.json({ success: true });
});

// --- FAMILY EVENTS / HISTORY ---
router.get('/events', optionalAuth, (req, res) => {
  const { event_type, branch_id, q = '' } = req.query;
  const where = [];
  const params = [];

  if (event_type) {
    where.push('e.event_type = ?');
    params.push(event_type);
  }
  if (branch_id) {
    where.push('e.branch_id = ?');
    params.push(Number(branch_id));
  }
  if (q.trim()) {
    const like = `%${q.trim()}%`;
    where.push('(e.title LIKE ? OR e.description LIKE ? OR e.location LIKE ?)');
    params.push(like, like, like);
  }

  const events = db.prepare(`
    SELECT e.*, b.name AS branch_name
    FROM family_events e
    LEFT JOIN family_branches b ON b.id = e.branch_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY COALESCE(e.event_year, CAST(substr(e.event_date, 1, 4) AS INTEGER), 9999) ASC, e.event_date ASC, e.id ASC
  `).all(...params);

  const memberStmt = db.prepare(`
    SELECT m.id, m.full_name, m.profile_thumb_url
    FROM event_members em
    JOIN members m ON m.id = em.member_id
    WHERE em.event_id = ?
  `);

  const enriched = events.map((ev) => ({
    ...ev,
    members: memberStmt.all(ev.id),
  }));

  res.json({ events: enriched });
});

router.post('/events', requireAuth, requireAdmin, (req, res) => {
  const { title, event_type = 'milestone', event_date, event_year, location, description, branch_id, cover_photo_url, member_ids = [] } = req.body || {};
  if (!title?.trim()) {
    return res.status(400).json({ error: 'Judul peristiwa wajib diisi.' });
  }

  const parsedYear = event_year
    ? Number(event_year)
    : event_date && /^\d{4}/.test(event_date)
    ? Number(event_date.slice(0, 4))
    : null;

  const r = db.prepare(`
    INSERT INTO family_events (title, event_type, event_date, event_year, location, description, branch_id, cover_photo_url, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    title.trim(),
    event_type,
    event_date || null,
    parsedYear,
    location?.trim() || null,
    description?.trim() || null,
    branch_id ? Number(branch_id) : null,
    cover_photo_url || null,
    req.user.id
  );

  const eventId = Number(r.lastInsertRowid);
  const insertEM = db.prepare('INSERT OR IGNORE INTO event_members (event_id, member_id) VALUES (?, ?)');
  for (const mid of Array.isArray(member_ids) ? member_ids : []) {
    insertEM.run(eventId, Number(mid));
  }

  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'CREATE_EVENT',
    entityType: 'event',
    entityId: eventId,
    summary: `Menambahkan peristiwa sejarah: ${title.trim()}.`,
  });

  createNotification({
    title: 'Peristiwa Sejarah Baru',
    message: `Peristiwa "${title.trim()}" telah ditambahkan ke Linimasa Keluarga.`,
    type: 'info',
    entityType: 'event',
    entityId: eventId,
    createdBy: req.user.id,
  });

  return res.status(201).json({ event: db.prepare('SELECT * FROM family_events WHERE id = ?').get(eventId) });
});

router.put('/events/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM family_events WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Peristiwa tidak ditemukan.' });

  const { title, event_type, event_date, event_year, location, description, branch_id, cover_photo_url, member_ids } = req.body || {};
  const parsedYear = event_year !== undefined
    ? (event_year ? Number(event_year) : null)
    : event_date && /^\d{4}/.test(event_date)
    ? Number(event_date.slice(0, 4))
    : existing.event_year;

  db.prepare(`
    UPDATE family_events SET title = ?, event_type = ?, event_date = ?, event_year = ?, location = ?, description = ?, branch_id = ?, cover_photo_url = ?
    WHERE id = ?
  `).run(
    title?.trim() || existing.title,
    event_type || existing.event_type,
    event_date !== undefined ? event_date || null : existing.event_date,
    parsedYear,
    location !== undefined ? location?.trim() || null : existing.location,
    description !== undefined ? description?.trim() || null : existing.description,
    branch_id !== undefined ? (branch_id ? Number(branch_id) : null) : existing.branch_id,
    cover_photo_url !== undefined ? cover_photo_url || null : existing.cover_photo_url,
    id
  );

  if (Array.isArray(member_ids)) {
    db.prepare('DELETE FROM event_members WHERE event_id = ?').run(id);
    const insertEM = db.prepare('INSERT OR IGNORE INTO event_members (event_id, member_id) VALUES (?, ?)');
    for (const mid of member_ids) insertEM.run(id, Number(mid));
  }

  return res.json({ event: db.prepare('SELECT * FROM family_events WHERE id = ?').get(id) });
});

router.delete('/events/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM family_events WHERE id = ?').run(id);
  return res.json({ success: true });
});

export default router;
