import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = process.env.STORAGE_ROOT
  ? path.join(process.env.STORAGE_ROOT, 'data')
  : path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const DB_PATH = path.join(DATA_DIR, 'family_tree.sqlite');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'viewer')) DEFAULT 'viewer',
      is_active INTEGER NOT NULL DEFAULT 1,
      avatar_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS user_permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      can_view_private_info INTEGER NOT NULL DEFAULT 0,
      can_view_hidden_photos INTEGER NOT NULL DEFAULT 0,
      can_export_data INTEGER NOT NULL DEFAULT 1,
      notes TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS generations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level_number INTEGER NOT NULL UNIQUE,
      name_id TEXT NOT NULL,
      name_en TEXT NOT NULL,
      description TEXT,
      color_hex TEXT NOT NULL DEFAULT '#1B3B2B',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS family_branches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      root_member_id INTEGER,
      color_hex TEXT NOT NULL DEFAULT '#1A2B42',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      nickname TEXT,
      gender TEXT NOT NULL CHECK(gender IN ('M', 'F')),
      birth_place TEXT,
      birth_date TEXT,
      death_date TEXT,
      is_alive INTEGER NOT NULL DEFAULT 1,
      biography TEXT,
      occupation TEXT,
      education TEXT,
      domicile TEXT,
      address TEXT,
      phone TEXT,
      email TEXT,
      family_notes TEXT,
      generation_id INTEGER REFERENCES generations(id) ON DELETE SET NULL,
      branch_id INTEGER REFERENCES family_branches(id) ON DELETE SET NULL,
      profile_photo_id INTEGER,
      profile_photo_url TEXT,
      profile_thumb_url TEXT,
      is_private_contact INTEGER NOT NULL DEFAULT 1,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS relationships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parent_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      child_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      relationship_type TEXT NOT NULL CHECK(relationship_type IN ('biological', 'adopted', 'step')) DEFAULT 'biological',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(parent_id, child_id),
      CHECK(parent_id != child_id)
    );

    CREATE TABLE IF NOT EXISTS marriages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      partner1_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      partner2_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      marriage_date TEXT,
      marriage_place TEXT,
      divorce_date TEXT,
      status TEXT NOT NULL CHECK(status IN ('married', 'divorced', 'widowed', 'separated')) DEFAULT 'married',
      order_index INTEGER NOT NULL DEFAULT 1,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK(partner1_id != partner2_id)
    );

    CREATE TABLE IF NOT EXISTS photo_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name_id TEXT NOT NULL,
      name_en TEXT NOT NULL,
      scope TEXT NOT NULL CHECK(scope IN ('member', 'family', 'both')) DEFAULT 'both',
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS family_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      event_type TEXT NOT NULL CHECK(event_type IN ('birth', 'marriage', 'death', 'reunion', 'migration', 'milestone', 'history')) DEFAULT 'milestone',
      event_date TEXT,
      event_year INTEGER,
      location TEXT,
      description TEXT,
      branch_id INTEGER REFERENCES family_branches(id) ON DELETE SET NULL,
      cover_photo_url TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS event_members (
      event_id INTEGER NOT NULL REFERENCES family_events(id) ON DELETE CASCADE,
      member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      PRIMARY KEY (event_id, member_id)
    );

    CREATE TABLE IF NOT EXISTS family_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      photo_date TEXT,
      category_id INTEGER REFERENCES photo_categories(id) ON DELETE SET NULL,
      member_id INTEGER REFERENCES members(id) ON DELETE CASCADE,
      branch_id INTEGER REFERENCES family_branches(id) ON DELETE SET NULL,
      generation_id INTEGER REFERENCES generations(id) ON DELETE SET NULL,
      event_id INTEGER REFERENCES family_events(id) ON DELETE SET NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      width INTEGER,
      height INTEGER,
      storage_provider TEXT NOT NULL DEFAULT 'object-bucket',
      original_url TEXT NOT NULL,
      optimized_url TEXT NOT NULL,
      thumbnail_url TEXT NOT NULL,
      is_primary INTEGER NOT NULL DEFAULT 0,
      visibility TEXT NOT NULL CHECK(visibility IN ('public', 'family_only', 'admin_only')) DEFAULT 'family_only',
      extra_notes TEXT,
      uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      user_name TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id INTEGER,
      summary TEXT NOT NULL,
      details_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      entity_type TEXT,
      entity_id INTEGER,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      read_by_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS family_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_members_name ON members(full_name);
    CREATE INDEX IF NOT EXISTS idx_members_gen ON members(generation_id);
    CREATE INDEX IF NOT EXISTS idx_members_branch ON members(branch_id);
    CREATE INDEX IF NOT EXISTS idx_rel_parent ON relationships(parent_id);
    CREATE INDEX IF NOT EXISTS idx_rel_child ON relationships(child_id);
    CREATE INDEX IF NOT EXISTS idx_marriages_p1 ON marriages(partner1_id);
    CREATE INDEX IF NOT EXISTS idx_marriages_p2 ON marriages(partner2_id);
    CREATE INDEX IF NOT EXISTS idx_photos_member ON family_photos(member_id);
    CREATE INDEX IF NOT EXISTS idx_photos_category ON family_photos(category_id);
  `);
}

export function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM family_settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

export function setSetting(key, value) {
  db.prepare(`
    INSERT INTO family_settings (key, value, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `).run(key, String(value));
}

export function logActivity({ userId = null, userName = 'System', action, entityType, entityId = null, summary, details = null }) {
  db.prepare(`
    INSERT INTO activity_logs (user_id, user_name, action, entity_type, entity_id, summary, details_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(userId, userName, action, entityType, entityId, summary, details ? JSON.stringify(details) : null);
}

export function createNotification({ title, message, type = 'info', entityType = null, entityId = null, createdBy = null }) {
  db.prepare(`
    INSERT INTO notifications (title, message, type, entity_type, entity_id, created_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(title, message, type, entityType, entityId, createdBy);
}
