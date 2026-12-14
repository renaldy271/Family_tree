import express from 'express';
import multer from 'multer';
import { db, logActivity, createNotification } from '../db.js';
import { optionalAuth, requireAuth, requireAdmin } from '../middleware/auth.js';
import {
  validateImageUpload,
  storeImageBuffer,
  deleteStoredMediaUrls,
  resolveMediaFile,
} from '../services/storageService.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 20 },
});

router.get('/media/:tier/:filename', (req, res) => {
  const filePath = resolveMediaFile(req.params.tier, req.params.filename);
  if (!filePath) {
    return res.status(404).json({ error: 'Media tidak ditemukan.' });
  }
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  return res.sendFile(filePath, { dotfiles: 'allow' });
});

router.get('/photo-categories', (_req, res) => {
  const categories = db.prepare('SELECT * FROM photo_categories ORDER BY id ASC').all();
  res.json({ categories });
});

router.get('/photos', optionalAuth, (req, res) => {
  const { category_id, member_id, branch_id, generation_id, scope, q = '' } = req.query;

  const isAdmin = req.user?.role === 'admin' || req.user?.permissions?.can_view_hidden_photos;
  const where = [];
  const params = [];

  if (!isAdmin) {
    if (req.user) {
      where.push("p.visibility IN ('public', 'family_only')");
    } else {
      where.push("p.visibility = 'public'");
    }
  }

  if (category_id) {
    where.push('p.category_id = ?');
    params.push(Number(category_id));
  }
  if (member_id) {
    where.push('p.member_id = ?');
    params.push(Number(member_id));
  }
  if (branch_id) {
    where.push('p.branch_id = ?');
    params.push(Number(branch_id));
  }
  if (generation_id) {
    where.push('p.generation_id = ?');
    params.push(Number(generation_id));
  }
  if (scope === 'family') {
    where.push("c.scope IN ('family', 'both')");
  } else if (scope === 'member') {
    where.push("c.scope IN ('member', 'both')");
  }
  if (q.trim()) {
    const like = `%${q.trim()}%`;
    where.push('(p.title LIKE ? OR p.description LIKE ? OR m.full_name LIKE ?)');
    params.push(like, like, like);
  }

  const sql = `
    SELECT p.*,
           c.slug AS category_slug, c.name_id AS category_name, c.name_en AS category_name_en, c.scope AS category_scope,
           m.full_name AS member_name,
           b.name AS branch_name,
           g.level_number AS generation_level, g.name_id AS generation_name
    FROM family_photos p
    LEFT JOIN photo_categories c ON c.id = p.category_id
    LEFT JOIN members m ON m.id = p.member_id
    LEFT JOIN family_branches b ON b.id = p.branch_id
    LEFT JOIN generations g ON g.id = p.generation_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY p.is_primary DESC, p.photo_date DESC, p.created_at DESC
  `;

  const photos = db.prepare(sql).all(...params);
  res.json({ photos });
});

router.post('/photos/upload', requireAuth, requireAdmin, upload.array('files', 20), async (req, res) => {
  const files = req.files || [];
  if (!files.length) {
    return res.status(400).json({ error: 'Pilih minimal satu file gambar (JPG, JPEG, PNG, atau WEBP).' });
  }

  const {
    title,
    description,
    photo_date,
    category_id,
    member_id,
    branch_id,
    generation_id,
    event_id,
    visibility = 'family_only',
    extra_notes,
    set_as_profile = 'false',
  } = req.body || {};

  const isAvatar = set_as_profile === 'true' || set_as_profile === true;
  const memberIdNum = member_id ? Number(member_id) : null;
  if (isAvatar && !memberIdNum) {
    return res.status(400).json({ error: 'ID anggota diperlukan untuk mengatur foto profil.' });
  }

  try {
    const inserted = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      validateImageUpload(f.mimetype, f.size);
      const stored = await storeImageBuffer({
        buffer: f.buffer,
        originalName: f.originalname,
        mimeType: f.mimetype,
        isAvatar: isAvatar && i === 0,
      });

      const photoTitle = title?.trim()
        ? (files.length > 1 ? `${title.trim()} (${i + 1})` : title.trim())
        : f.originalname.replace(/\.[^.]+$/, '');

      if (isAvatar && i === 0 && memberIdNum) {
        db.prepare('UPDATE family_photos SET is_primary = 0 WHERE member_id = ?').run(memberIdNum);
      }

      const r = db.prepare(`
        INSERT INTO family_photos (
          title, description, photo_date, category_id, member_id, branch_id, generation_id, event_id,
          file_name, mime_type, file_size, width, height, storage_provider,
          original_url, optimized_url, thumbnail_url, is_primary, visibility, extra_notes, uploaded_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        photoTitle,
        description?.trim() || null,
        photo_date || null,
        category_id ? Number(category_id) : null,
        memberIdNum,
        branch_id ? Number(branch_id) : null,
        generation_id ? Number(generation_id) : null,
        event_id ? Number(event_id) : null,
        stored.fileName,
        stored.mimeType,
        stored.fileSize,
        stored.width,
        stored.height,
        stored.storageProvider,
        stored.originalUrl,
        stored.optimizedUrl,
        stored.thumbnailUrl,
        isAvatar && i === 0 ? 1 : 0,
        ['public', 'family_only', 'admin_only'].includes(visibility) ? visibility : 'family_only',
        extra_notes?.trim() || null,
        req.user.id
      );

      const photoId = Number(r.lastInsertRowid);
      if (isAvatar && i === 0 && memberIdNum) {
        db.prepare(`
          UPDATE members SET profile_photo_id = ?, profile_photo_url = ?, profile_thumb_url = ?, updated_at = datetime('now')
          WHERE id = ?
        `).run(photoId, stored.optimizedUrl, stored.thumbnailUrl, memberIdNum);
      }

      inserted.push(db.prepare('SELECT * FROM family_photos WHERE id = ?').get(photoId));
    }

    logActivity({
      userId: req.user.id,
      userName: req.user.full_name,
      action: 'UPLOAD_PHOTO',
      entityType: 'photo',
      entityId: inserted[0]?.id || null,
      summary: `Mengunggah ${inserted.length} foto${isAvatar ? ' (sebagai foto profil)' : ''}.`,
    });

    createNotification({
      title: 'Foto Baru Diunggah',
      message: `${inserted.length} foto dokumentasi keluarga baru telah ditambahkan ke galeri.`,
      type: 'info',
      entityType: 'photo',
      createdBy: req.user.id,
    });

    return res.status(201).json({ photos: inserted });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Gagal mengunggah foto.' });
  }
});

router.put('/photos/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM family_photos WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Foto tidak ditemukan.' });
  }

  const b = req.body || {};
  const isPrimary = b.is_primary !== undefined ? (b.is_primary ? 1 : 0) : existing.is_primary;

  if (isPrimary && existing.member_id) {
    db.prepare('UPDATE family_photos SET is_primary = 0 WHERE member_id = ?').run(existing.member_id);
    db.prepare(`
      UPDATE members SET profile_photo_id = ?, profile_photo_url = ?, profile_thumb_url = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(id, existing.optimized_url, existing.thumbnail_url, existing.member_id);
  }

  db.prepare(`
    UPDATE family_photos SET
      title = ?, description = ?, photo_date = ?, category_id = ?,
      branch_id = ?, generation_id = ?, visibility = ?, is_primary = ?, extra_notes = ?
    WHERE id = ?
  `).run(
    b.title !== undefined ? String(b.title).trim() || existing.title : existing.title,
    b.description !== undefined ? b.description?.trim() || null : existing.description,
    b.photo_date !== undefined ? b.photo_date || null : existing.photo_date,
    b.category_id !== undefined ? (b.category_id ? Number(b.category_id) : null) : existing.category_id,
    b.branch_id !== undefined ? (b.branch_id ? Number(b.branch_id) : null) : existing.branch_id,
    b.generation_id !== undefined ? (b.generation_id ? Number(b.generation_id) : null) : existing.generation_id,
    b.visibility && ['public', 'family_only', 'admin_only'].includes(b.visibility) ? b.visibility : existing.visibility,
    isPrimary,
    b.extra_notes !== undefined ? b.extra_notes?.trim() || null : existing.extra_notes,
    id
  );

  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'UPDATE_PHOTO',
    entityType: 'photo',
    entityId: id,
    summary: `Memperbarui metadata foto "${b.title || existing.title}".`,
  });

  return res.json({ photo: db.prepare('SELECT * FROM family_photos WHERE id = ?').get(id) });
});

router.delete('/photos/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM family_photos WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Foto tidak ditemukan.' });
  }

  if (existing.member_id) {
    db.prepare(`
      UPDATE members SET profile_photo_id = NULL, profile_photo_url = NULL, profile_thumb_url = NULL
      WHERE id = ? AND profile_photo_id = ?
    `).run(existing.member_id, id);
  }

  db.prepare('DELETE FROM family_photos WHERE id = ?').run(id);
  deleteStoredMediaUrls([existing.original_url, existing.optimized_url, existing.thumbnail_url]);

  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'DELETE_PHOTO',
    entityType: 'photo',
    entityId: id,
    summary: `Menghapus foto "${existing.title}".`,
  });

  return res.json({ success: true });
});

router.delete('/members/:id/profile-photo', requireAuth, requireAdmin, (req, res) => {
  const memberId = Number(req.params.id);
  const member = db.prepare('SELECT * FROM members WHERE id = ?').get(memberId);
  if (!member) return res.status(404).json({ error: 'Anggota tidak ditemukan.' });

  db.prepare('UPDATE family_photos SET is_primary = 0 WHERE member_id = ?').run(memberId);
  db.prepare(`
    UPDATE members SET profile_photo_id = NULL, profile_photo_url = NULL, profile_thumb_url = NULL, updated_at = datetime('now')
    WHERE id = ?
  `).run(memberId);

  return res.json({ success: true });
});

export default router;
