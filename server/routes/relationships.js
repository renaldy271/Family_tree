import express from 'express';
import { db, logActivity, createNotification } from '../db.js';
import { optionalAuth, requireAuth, requireAdmin, sanitizeMemberForUser } from '../middleware/auth.js';
import { wouldCreateCycle } from '../services/relationshipService.js';

const router = express.Router();

router.get('/tree', optionalAuth, (req, res) => {
  const membersRaw = db.prepare(`
    SELECT m.*,
           g.level_number AS generation_level,
           g.name_id AS generation_name,
           g.name_en AS generation_name_en,
           g.color_hex AS generation_color,
           b.name AS branch_name,
           b.code AS branch_code,
           b.color_hex AS branch_color
    FROM members m
    LEFT JOIN generations g ON g.id = m.generation_id
    LEFT JOIN family_branches b ON b.id = m.branch_id
    ORDER BY COALESCE(g.level_number, 999) ASC, COALESCE(m.birth_date, '9999') ASC, m.id ASC
  `).all();

  const relationships = db.prepare('SELECT * FROM relationships ORDER BY id ASC').all();
  const marriages = db.prepare('SELECT * FROM marriages ORDER BY order_index ASC, marriage_date ASC, id ASC').all();
  const generations = db.prepare('SELECT * FROM generations ORDER BY level_number ASC').all();
  const branches = db.prepare('SELECT * FROM family_branches ORDER BY id ASC').all();

  res.json({
    members: membersRaw.map((m) => sanitizeMemberForUser(m, req.user)),
    relationships,
    marriages,
    generations,
    branches,
  });
});

router.post('/relationships', requireAuth, requireAdmin, (req, res) => {
  const { parent_id, child_id, relationship_type = 'biological' } = req.body || {};
  const pId = Number(parent_id);
  const cId = Number(child_id);

  if (!pId || !cId) {
    return res.status(400).json({ error: 'ID orang tua dan ID anak wajib diisi.' });
  }
  if (pId === cId) {
    return res.status(400).json({ error: 'Anggota tidak dapat menjadi orang tua bagi dirinya sendiri.' });
  }

  const parent = db.prepare('SELECT id, full_name FROM members WHERE id = ?').get(pId);
  const child = db.prepare('SELECT id, full_name FROM members WHERE id = ?').get(cId);
  if (!parent || !child) {
    return res.status(404).json({ error: 'Salah satu anggota keluarga tidak ditemukan.' });
  }

  const existing = db.prepare('SELECT id FROM relationships WHERE parent_id = ? AND child_id = ?').get(pId, cId);
  if (existing) {
    return res.status(409).json({ error: 'Relasi orang tua dan anak ini sudah terdaftar.' });
  }

  if (wouldCreateCycle(pId, cId)) {
    return res.status(400).json({
      error: 'Relasi ditolak karena akan membentuk siklus keturunan (circular relationship) yang tidak valid.',
    });
  }

  const result = db.prepare(
    'INSERT INTO relationships (parent_id, child_id, relationship_type) VALUES (?, ?, ?)'
  ).run(pId, cId, ['biological', 'adopted', 'step'].includes(relationship_type) ? relationship_type : 'biological');

  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'LINK_PARENT_CHILD',
    entityType: 'relationship',
    entityId: Number(result.lastInsertRowid),
    summary: `Menghubungkan ${parent.full_name} sebagai orang tua dari ${child.full_name}.`,
  });

  createNotification({
    title: 'Hubungan Keluarga Diperbarui',
    message: `${parent.full_name} ditautkan sebagai orang tua dari ${child.full_name}.`,
    type: 'info',
    entityType: 'member',
    entityId: cId,
    createdBy: req.user.id,
  });

  const created = db.prepare('SELECT * FROM relationships WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json({ relationship: created });
});

router.delete('/relationships/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const rel = db.prepare('SELECT * FROM relationships WHERE id = ?').get(id);
  if (!rel) {
    return res.status(404).json({ error: 'Relasi tidak ditemukan.' });
  }
  db.prepare('DELETE FROM relationships WHERE id = ?').run(id);
  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'UNLINK_PARENT_CHILD',
    entityType: 'relationship',
    entityId: id,
    summary: `Menghapus relasi orang tua-anak #${id}.`,
  });
  return res.json({ success: true });
});

router.post('/marriages', requireAuth, requireAdmin, (req, res) => {
  const { partner1_id, partner2_id, marriage_date, marriage_place, status = 'married', notes } = req.body || {};
  const p1 = Number(partner1_id);
  const p2 = Number(partner2_id);

  if (!p1 || !p2) {
    return res.status(400).json({ error: 'Kedua pasangan wajib dipilih.' });
  }
  if (p1 === p2) {
    return res.status(400).json({ error: 'Anggota tidak dapat menikah dengan dirinya sendiri.' });
  }

  const m1 = db.prepare('SELECT id, full_name FROM members WHERE id = ?').get(p1);
  const m2 = db.prepare('SELECT id, full_name FROM members WHERE id = ?').get(p2);
  if (!m1 || !m2) {
    return res.status(404).json({ error: 'Anggota pasangan tidak ditemukan.' });
  }

  const dup = db.prepare(`
    SELECT id FROM marriages
    WHERE ((partner1_id = ? AND partner2_id = ?) OR (partner1_id = ? AND partner2_id = ?))
      AND status = 'married'
  `).get(p1, p2, p2, p1);
  if (dup && status === 'married') {
    return res.status(409).json({ error: 'Pasangan ini sudah tercatat dalam ikatan pernikahan aktif.' });
  }

  const orderCount = db.prepare('SELECT COUNT(*) AS cnt FROM marriages WHERE partner1_id = ? OR partner2_id = ?').get(p1, p1).cnt;
  const result = db.prepare(`
    INSERT INTO marriages (partner1_id, partner2_id, marriage_date, marriage_place, status, order_index, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    p1,
    p2,
    marriage_date || null,
    marriage_place?.trim() || null,
    ['married', 'divorced', 'widowed', 'separated'].includes(status) ? status : 'married',
    orderCount + 1,
    notes?.trim() || null
  );

  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'LINK_MARRIAGE',
    entityType: 'marriage',
    entityId: Number(result.lastInsertRowid),
    summary: `Mencatat pernikahan ${m1.full_name} & ${m2.full_name}.`,
  });

  const created = db.prepare('SELECT * FROM marriages WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json({ marriage: created });
});

router.put('/marriages/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM marriages WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Data pernikahan tidak ditemukan.' });

  const { marriage_date, marriage_place, divorce_date, status, notes } = req.body || {};
  db.prepare(`
    UPDATE marriages SET marriage_date = ?, marriage_place = ?, divorce_date = ?, status = ?, notes = ? WHERE id = ?
  `).run(
    marriage_date !== undefined ? marriage_date || null : existing.marriage_date,
    marriage_place !== undefined ? marriage_place || null : existing.marriage_place,
    divorce_date !== undefined ? divorce_date || null : existing.divorce_date,
    status || existing.status,
    notes !== undefined ? notes || null : existing.notes,
    id
  );
  return res.json({ marriage: db.prepare('SELECT * FROM marriages WHERE id = ?').get(id) });
});

router.delete('/marriages/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM marriages WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Data pernikahan tidak ditemukan.' });
  db.prepare('DELETE FROM marriages WHERE id = ?').run(id);
  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'UNLINK_MARRIAGE',
    entityType: 'marriage',
    entityId: id,
    summary: `Menghapus data pernikahan #${id}.`,
  });
  return res.json({ success: true });
});

export default router;
