import express from 'express';
import bcrypt from 'bcryptjs';
import { db, logActivity } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = express.Router();

router.post('/login', (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Username/email dan password wajib diisi.' });
  }

  const user = db.prepare(`
    SELECT u.*,
           COALESCE(p.can_view_private_info, 0) AS can_view_private_info,
           COALESCE(p.can_view_hidden_photos, 0) AS can_view_hidden_photos,
           COALESCE(p.can_export_data, 1) AS can_export_data
    FROM users u
    LEFT JOIN user_permissions p ON p.user_id = u.id
    WHERE lower(u.username) = lower(?) OR lower(u.email) = lower(?)
  `).get(identifier.trim(), identifier.trim());

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Username/email atau password salah.' });
  }

  if (!user.is_active) {
    return res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan oleh Administrator.' });
  }

  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(user.id);
  logActivity({
    userId: user.id,
    userName: user.full_name,
    action: 'LOGIN',
    entityType: 'user',
    entityId: user.id,
    summary: `${user.full_name} (${user.role}) masuk ke sistem.`,
  });

  const token = signToken(user);
  return res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      avatar_url: user.avatar_url,
      permissions: {
        can_view_private_info: Boolean(user.can_view_private_info) || user.role === 'admin',
        can_view_hidden_photos: Boolean(user.can_view_hidden_photos) || user.role === 'admin',
        can_export_data: Boolean(user.can_export_data) || user.role === 'admin',
      },
    },
  });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
