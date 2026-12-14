import jwt from 'jsonwebtoken';
import { db, getSetting } from '../db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'wirakusuma-heirloom-secret-key-2026';

export function signToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function loadUserWithPermissions(userId) {
  const user = db.prepare(`
    SELECT u.id, u.username, u.email, u.full_name, u.role, u.is_active, u.avatar_url, u.created_at, u.last_login_at,
           COALESCE(p.can_view_private_info, 0) AS can_view_private_info,
           COALESCE(p.can_view_hidden_photos, 0) AS can_view_hidden_photos,
           COALESCE(p.can_export_data, 1) AS can_export_data
    FROM users u
    LEFT JOIN user_permissions p ON p.user_id = u.id
    WHERE u.id = ?
  `).get(userId);

  if (!user || !user.is_active) return null;
  return {
    ...user,
    permissions: {
      can_view_private_info: Boolean(user.can_view_private_info) || user.role === 'admin',
      can_view_hidden_photos: Boolean(user.can_view_hidden_photos) || user.role === 'admin',
      can_export_data: Boolean(user.can_export_data) || user.role === 'admin',
    },
  };
}

export function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = loadUserWithPermissions(payload.id);
  } catch {
    req.user = null;
  }
  return next();
}

export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = loadUserWithPermissions(payload.id);
    if (!user) {
      return res.status(401).json({ error: 'Akun tidak ditemukan atau dinonaktifkan.' });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Sesi login telah berakhir atau tidak valid.' });
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Autentikasi diperlukan.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Akses ditolak. Fitur ini hanya tersedia untuk Administrator.',
    });
  }
  return next();
}

export function sanitizeMemberForUser(member, user) {
  if (!member) return member;
  const isAdmin = user?.role === 'admin';
  const canPrivate = isAdmin || Boolean(user?.permissions?.can_view_private_info);

  if (canPrivate) return member;

  const hideAddress = getSetting('privacy_hide_addresses_non_admin', 'true') === 'true';
  const hideContact = getSetting('privacy_hide_contacts_non_admin', 'true') === 'true';

  return {
    ...member,
    address: hideAddress ? null : member.address,
    phone: hideContact ? null : member.phone,
    email: hideContact ? null : member.email,
    privacy_redacted: hideAddress || hideContact,
  };
}
