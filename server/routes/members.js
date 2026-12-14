import express from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { db, logActivity, createNotification } from '../db.js';
import { optionalAuth, requireAuth, requireAdmin, sanitizeMemberForUser } from '../middleware/auth.js';
import { getMemberFamilyLinks, generateMemberCode, wouldCreateCycle } from '../services/relationshipService.js';
import { deleteStoredMediaUrls } from '../services/storageService.js';

const router = express.Router();
const uploadMem = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.get('/', optionalAuth, (req, res) => {
  const { q = '', generation_id, branch_id, gender, is_alive, birth_year, sort = 'gen_asc' } = req.query;

  const where = [];
  const params = [];

  if (q.trim()) {
    const like = `%${q.trim()}%`;
    where.push('(m.full_name LIKE ? OR m.nickname LIKE ? OR m.member_code LIKE ? OR m.domicile LIKE ? OR m.occupation LIKE ?)');
    params.push(like, like, like, like, like);
  }
  if (generation_id) {
    where.push('m.generation_id = ?');
    params.push(Number(generation_id));
  }
  if (branch_id) {
    where.push('m.branch_id = ?');
    params.push(Number(branch_id));
  }
  if (gender === 'M' || gender === 'F') {
    where.push('m.gender = ?');
    params.push(gender);
  }
  if (is_alive === '1' || is_alive === '0') {
    where.push('m.is_alive = ?');
    params.push(Number(is_alive));
  }
  if (birth_year && /^\d{4}$/.test(String(birth_year).trim())) {
    where.push("substr(m.birth_date, 1, 4) = ?");
    params.push(String(birth_year).trim());
  }

  let orderBy = 'COALESCE(g.level_number, 999) ASC, m.birth_date ASC, m.id ASC';
  if (sort === 'name_asc') orderBy = 'm.full_name ASC';
  else if (sort === 'name_desc') orderBy = 'm.full_name DESC';
  else if (sort === 'birth_asc') orderBy = "COALESCE(m.birth_date, '9999') ASC";
  else if (sort === 'birth_desc') orderBy = "COALESCE(m.birth_date, '0000') DESC";
  else if (sort === 'newest') orderBy = 'm.created_at DESC, m.id DESC';

  const sql = `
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
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY ${orderBy}
  `;

  const rows = db.prepare(sql).all(...params);
  res.json({
    members: rows.map((r) => sanitizeMemberForUser(r, req.user)),
    total: rows.length,
  });
});

router.get('/export-excel', requireAuth, (req, res) => {
  if (req.user.role !== 'admin' && !req.user.permissions?.can_export_data) {
    return res.status(403).json({ error: 'Akun Anda tidak memiliki izin ekspor data.' });
  }

  const rows = db.prepare(`
    SELECT m.member_code, m.full_name, m.nickname, m.gender, m.birth_place, m.birth_date,
           m.death_date, m.is_alive, m.occupation, m.education, m.domicile, m.address, m.phone,
           g.level_number AS generation_level, g.name_id AS generation_name,
           b.name AS branch_name, m.biography, m.family_notes
    FROM members m
    LEFT JOIN generations g ON g.id = m.generation_id
    LEFT JOIN family_branches b ON b.id = m.branch_id
    ORDER BY COALESCE(g.level_number, 999) ASC, m.id ASC
  `).all();

  const isAdmin = req.user.role === 'admin' || req.user.permissions?.can_view_private_info;
  const sheetData = rows.map((r) => ({
    'Member ID': r.member_code,
    'Nama Lengkap': r.full_name,
    'Nama Panggilan': r.nickname || '',
    'Jenis Kelamin': r.gender === 'M' ? 'Laki-laki' : 'Perempuan',
    'Tempat Lahir': r.birth_place || '',
    'Tanggal Lahir': r.birth_date || '',
    'Tanggal Meninggal': r.death_date || '',
    'Status': r.is_alive ? 'Hidup' : 'Meninggal',
    'Generasi': r.generation_level ? `Gen ${r.generation_level} - ${r.generation_name}` : '',
    'Cabang Keluarga': r.branch_name || '',
    'Pekerjaan': r.occupation || '',
    'Pendidikan': r.education || '',
    'Domisili': r.domicile || '',
    ...(isAdmin ? { 'Alamat': r.address || '', 'Telepon': r.phone || '' } : {}),
    'Biografi': r.biography || '',
    'Catatan Keluarga': r.family_notes || '',
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetData);
  XLSX.utils.book_append_sheet(wb, ws, 'Anggota Keluarga');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', 'attachment; filename="silsilah-anggota-keluarga.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

function normalizeExcelDate(val) {
  if (val === null || val === undefined || val === '') return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === 'number') {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const str = String(val).trim();
  return str || null;
}

router.get('/import-template', requireAuth, requireAdmin, (_req, res) => {
  const gens = db.prepare('SELECT level_number, name_id FROM generations ORDER BY level_number ASC').all();
  const branches = db.prepare('SELECT code, name FROM family_branches ORDER BY id ASC').all();

  const sampleGen = gens[3] ? `Gen ${gens[3].level_number}` : gens[0] ? `Gen ${gens[0].level_number}` : 'Gen 4';
  const sampleBranch = branches[0] ? branches[0].name : 'Cabang Yogyakarta';
  const sampleBranch2 = branches[1] ? branches[1].code : sampleBranch;

  const templateRows = [
    {
      'Nama Lengkap': 'Contoh: Bagas Pratama Wirakusuma',
      'Nama Panggilan': 'Bagas',
      'Jenis Kelamin': 'Laki-laki',
      'Tempat Lahir': 'Yogyakarta',
      'Tanggal Lahir': '1996-05-14',
      'Tanggal Meninggal': '',
      'Status': 'Hidup',
      'Generasi': sampleGen,
      'Cabang Keluarga': sampleBranch,
      'Pekerjaan': 'Arsitek',
      'Pendidikan': 'S1 Teknik Arsitektur UGM',
      'Domisili': 'Yogyakarta',
      'Alamat': 'Jl. Kaliurang Km 5, Sleman',
      'Telepon': '0812-0000-1111',
      'Biografi': 'Contoh baris data (hapus atau ganti dengan data asli sebelum mengimpor).',
      'Catatan Keluarga': 'Catatan opsional',
    },
    {
      'Nama Lengkap': 'Contoh: Sekar Ayu Larasati',
      'Nama Panggilan': 'Sekar',
      'Jenis Kelamin': 'Perempuan',
      'Tempat Lahir': 'Bandung',
      'Tanggal Lahir': '1948-11-02',
      'Tanggal Meninggal': '2020-03-19',
      'Status': 'Meninggal',
      'Generasi': gens[1] ? `Gen ${gens[1].level_number}` : 'Gen 2',
      'Cabang Keluarga': sampleBranch2,
      'Pekerjaan': 'Guru',
      'Pendidikan': 'IKIP Bandung',
      'Domisili': 'Bandung',
      'Alamat': '',
      'Telepon': '',
      'Biografi': 'Contoh baris anggota yang sudah wafat.',
      'Catatan Keluarga': '',
    },
  ];

  const guideRows = [
    { Kolom: 'Nama Lengkap', Wajib: 'Ya', Format: 'Teks (tidak boleh duplikat dengan Tanggal Lahir sama)', Contoh: 'Bagas Pratama Wirakusuma' },
    { Kolom: 'Nama Panggilan', Wajib: 'Tidak', Format: 'Teks', Contoh: 'Bagas' },
    { Kolom: 'Jenis Kelamin', Wajib: 'Ya', Format: 'Laki-laki / Perempuan (atau L / P / M / F)', Contoh: 'Laki-laki' },
    { Kolom: 'Tempat Lahir', Wajib: 'Tidak', Format: 'Teks kota/daerah', Contoh: 'Yogyakarta' },
    { Kolom: 'Tanggal Lahir', Wajib: 'Tidak', Format: 'YYYY-MM-DD (atau format tanggal Excel)', Contoh: '1996-05-14' },
    { Kolom: 'Tanggal Meninggal', Wajib: 'Tidak', Format: 'YYYY-MM-DD (kosongkan jika masih hidup)', Contoh: '2020-03-19' },
    { Kolom: 'Status', Wajib: 'Tidak', Format: 'Hidup / Meninggal (default: Hidup)', Contoh: 'Hidup' },
    { Kolom: 'Generasi', Wajib: 'Tidak', Format: `Nomor/Nama Generasi: ${gens.map((g) => `Gen ${g.level_number} (${g.name_id})`).join(', ')}`, Contoh: sampleGen },
    { Kolom: 'Cabang Keluarga', Wajib: 'Tidak', Format: `Kode atau Nama Cabang: ${branches.map((b) => `${b.name} [${b.code}]`).join(', ')}`, Contoh: sampleBranch },
    { Kolom: 'Pekerjaan / Pendidikan / Domisili / Alamat / Telepon / Biografi / Catatan Keluarga', Wajib: 'Tidak', Format: 'Teks bebas', Contoh: '-' },
  ];

  const wb = XLSX.utils.book_new();
  const wsTemplate = XLSX.utils.json_to_sheet(templateRows);
  wsTemplate['!cols'] = [
    { wch: 30 }, { wch: 16 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 17 },
    { wch: 12 }, { wch: 14 }, { wch: 22 }, { wch: 18 }, { wch: 24 }, { wch: 16 },
    { wch: 28 }, { wch: 16 }, { wch: 38 }, { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTemplate, 'Template Anggota');

  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 26 }, { wch: 8 }, { wch: 58 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan & Referensi');

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', 'attachment; filename="template-impor-anggota-keluarga.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

router.post('/import-excel', requireAuth, requireAdmin, uploadMem.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'File Excel (.xlsx/.xls) wajib diunggah.' });
  }

  try {
    const wb = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: true });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) {
      return res.status(400).json({ error: 'File Excel kosong.' });
    }
    const records = XLSX.utils.sheet_to_json(wb.Sheets[firstSheet]);
    if (!records.length) {
      return res.status(400).json({ error: 'Tidak ada baris data di dalam sheet pertama.' });
    }

    const gens = db.prepare('SELECT id, level_number, name_id FROM generations').all();
    const branches = db.prepare('SELECT id, name, code FROM family_branches').all();

    const insertStmt = db.prepare(`
      INSERT INTO members (
        member_code, full_name, nickname, gender, birth_place, birth_date, death_date, is_alive,
        occupation, education, domicile, address, phone, biography, family_notes,
        generation_id, branch_id, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    let imported = 0;
    let skipped = 0;
    const errors = [];

    for (let idx = 0; idx < records.length; idx++) {
      const row = records[idx];
      const fullName = String(row['Nama Lengkap'] || row['full_name'] || row['Name'] || '').trim();
      if (!fullName) {
        skipped++;
        continue;
      }

      const birthDate = normalizeExcelDate(row['Tanggal Lahir'] ?? row['birth_date']);
      const dup = db.prepare("SELECT id FROM members WHERE lower(full_name) = lower(?) AND COALESCE(birth_date, '') = COALESCE(?, '')").get(fullName, birthDate || '');
      if (dup) {
        skipped++;
        errors.push(`Baris ${idx + 2}: "${fullName}" sudah terdaftar.`);
        continue;
      }

      const rawGender = String(row['Jenis Kelamin'] || row['gender'] || 'L').toLowerCase();
      const gender = rawGender.startsWith('p') || rawGender === 'f' || rawGender === 'female' ? 'F' : 'M';

      const rawAlive = String(row['Status'] || row['is_alive'] || 'Hidup').toLowerCase();
      const deathDate = normalizeExcelDate(row['Tanggal Meninggal'] ?? row['death_date']);
      const isAlive = rawAlive.includes('meninggal') || rawAlive === '0' || rawAlive === 'false' || Boolean(deathDate) ? 0 : 1;

      const genStr = String(row['Generasi'] || row['generation'] || '').trim();
      let genId = null;
      if (genStr) {
        const lvlMatch = genStr.match(/\d+/);
        const foundGen = gens.find((g) => (lvlMatch && g.level_number === Number(lvlMatch[0])) || g.name_id.toLowerCase() === genStr.toLowerCase());
        if (foundGen) genId = foundGen.id;
      }

      const brStr = String(row['Cabang Keluarga'] || row['branch'] || '').trim();
      let branchId = null;
      if (brStr) {
        const foundBr = branches.find((b) => b.name.toLowerCase() === brStr.toLowerCase() || b.code.toLowerCase() === brStr.toLowerCase());
        if (foundBr) branchId = foundBr.id;
      }

      const code = generateMemberCode();
      insertStmt.run(
        code,
        fullName,
        String(row['Nama Panggilan'] || row['nickname'] || '').trim() || null,
        gender,
        String(row['Tempat Lahir'] || row['birth_place'] || '').trim() || null,
        birthDate,
        deathDate,
        isAlive,
        String(row['Pekerjaan'] || row['occupation'] || '').trim() || null,
        String(row['Pendidikan'] || row['education'] || '').trim() || null,
        String(row['Domisili'] || row['domicile'] || '').trim() || null,
        String(row['Alamat'] || row['address'] || '').trim() || null,
        String(row['Telepon'] || row['phone'] || '').trim() || null,
        String(row['Biografi'] || row['biography'] || '').trim() || null,
        String(row['Catatan Keluarga'] || row['family_notes'] || '').trim() || null,
        genId,
        branchId,
        req.user.id
      );
      imported++;
    }

    logActivity({
      userId: req.user.id,
      userName: req.user.full_name,
      action: 'IMPORT_EXCEL',
      entityType: 'member',
      summary: `Mengimpor ${imported} anggota keluarga dari Excel (${skipped} dilewati).`,
      details: { imported, skipped },
    });

    if (imported > 0) {
      createNotification({
        title: 'Impor Anggota Selesai',
        message: `${imported} anggota keluarga baru berhasil diimpor oleh ${req.user.full_name}.`,
        type: 'success',
        entityType: 'member',
        createdBy: req.user.id,
      });
    }

    return res.json({ imported, skipped, errors });
  } catch (err) {
    return res.status(400).json({ error: `Gagal membaca file Excel: ${err.message}` });
  }
});

router.get('/:id', optionalAuth, (req, res) => {
  const id = Number(req.params.id);
  const member = db.prepare(`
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
    WHERE m.id = ?
  `).get(id);

  if (!member) {
    return res.status(404).json({ error: 'Anggota keluarga tidak ditemukan.' });
  }

  const links = getMemberFamilyLinks(id);

  const isAdmin = req.user?.role === 'admin' || req.user?.permissions?.can_view_hidden_photos;
  const visClause = isAdmin
    ? '1=1'
    : req.user
    ? "p.visibility IN ('public', 'family_only')"
    : "p.visibility = 'public'";

  const photos = db.prepare(`
    SELECT p.*, c.slug AS category_slug, c.name_id AS category_name, c.name_en AS category_name_en
    FROM family_photos p
    LEFT JOIN photo_categories c ON c.id = p.category_id
    WHERE p.member_id = ? AND ${visClause}
    ORDER BY p.is_primary DESC, p.photo_date DESC, p.created_at DESC
  `).all(id);

  const events = db.prepare(`
    SELECT e.*
    FROM family_events e
    JOIN event_members em ON em.event_id = e.id
    WHERE em.member_id = ?
    ORDER BY COALESCE(e.event_year, 0) ASC, e.event_date ASC
  `).all(id);

  res.json({
    member: sanitizeMemberForUser(member, req.user),
    parents: links.parents.map((p) => sanitizeMemberForUser(p, req.user)),
    children: links.children.map((c) => sanitizeMemberForUser(c, req.user)),
    spouses: links.spouses.map((s) => ({ ...s, member: sanitizeMemberForUser(s.member, req.user) })),
    siblings: links.siblings.map((s) => sanitizeMemberForUser(s, req.user)),
    photos,
    events,
  });
});

router.post('/', requireAuth, requireAdmin, (req, res) => {
  const b = req.body || {};
  const fullName = String(b.full_name || '').trim();
  if (!fullName) {
    return res.status(400).json({ error: 'Nama lengkap wajib diisi.' });
  }
  if (!['M', 'F'].includes(b.gender)) {
    return res.status(400).json({ error: 'Jenis kelamin harus Laki-laki (M) atau Perempuan (F).' });
  }

  const birthDate = b.birth_date ? String(b.birth_date).trim() : null;
  const deathDate = b.death_date ? String(b.death_date).trim() : null;
  if (birthDate && deathDate && deathDate < birthDate) {
    return res.status(400).json({ error: 'Tanggal meninggal tidak boleh lebih awal dari tanggal lahir.' });
  }

  // Prevent duplicate member
  const dup = db.prepare(
    "SELECT id, member_code FROM members WHERE lower(full_name) = lower(?) AND COALESCE(birth_date, '') = COALESCE(?, '')"
  ).get(fullName, birthDate || '');
  if (dup) {
    return res.status(409).json({
      error: `Anggota dengan nama "${fullName}" dan tanggal lahir yang sama sudah terdaftar (${dup.member_code}).`,
    });
  }

  const memberCode = generateMemberCode();
  const isAlive = deathDate ? 0 : b.is_alive === false || b.is_alive === 0 ? 0 : 1;

  const result = db.prepare(`
    INSERT INTO members (
      member_code, full_name, nickname, gender, birth_place, birth_date, death_date, is_alive,
      biography, occupation, education, domicile, address, phone, email, family_notes,
      generation_id, branch_id, is_private_contact, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    memberCode,
    fullName,
    b.nickname?.trim() || null,
    b.gender,
    b.birth_place?.trim() || null,
    birthDate,
    deathDate,
    isAlive,
    b.biography?.trim() || null,
    b.occupation?.trim() || null,
    b.education?.trim() || null,
    b.domicile?.trim() || null,
    b.address?.trim() || null,
    b.phone?.trim() || null,
    b.email?.trim() || null,
    b.family_notes?.trim() || null,
    b.generation_id ? Number(b.generation_id) : null,
    b.branch_id ? Number(b.branch_id) : null,
    b.is_private_contact === false ? 0 : 1,
    req.user.id
  );

  const newId = Number(result.lastInsertRowid);

  // Optional immediate parent / spouse / child linking from member form
  const parentIds = [b.father_id, b.mother_id].filter(Boolean).map(Number);
  for (const pid of parentIds) {
    if (pid !== newId && !wouldCreateCycle(pid, newId)) {
      db.prepare('INSERT OR IGNORE INTO relationships (parent_id, child_id, relationship_type) VALUES (?, ?, ?)').run(pid, newId, 'biological');
    }
  }

  if (b.spouse_id && Number(b.spouse_id) !== newId) {
    const spId = Number(b.spouse_id);
    const existingCount = db.prepare('SELECT COUNT(*) AS cnt FROM marriages WHERE partner1_id = ? OR partner2_id = ?').get(newId, newId).cnt;
    db.prepare('INSERT INTO marriages (partner1_id, partner2_id, marriage_date, status, order_index) VALUES (?, ?, ?, ?, ?)').run(
      newId,
      spId,
      b.marriage_date || null,
      'married',
      existingCount + 1
    );
  }

  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'CREATE',
    entityType: 'member',
    entityId: newId,
    summary: `Menambahkan anggota keluarga baru: ${fullName} (${memberCode}).`,
  });

  createNotification({
    title: 'Anggota Baru Ditambahkan',
    message: `${fullName} telah ditambahkan ke silsilah keluarga.`,
    type: 'info',
    entityType: 'member',
    entityId: newId,
    createdBy: req.user.id,
  });

  const created = db.prepare('SELECT * FROM members WHERE id = ?').get(newId);
  return res.status(201).json({ member: created });
});

router.put('/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM members WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Anggota tidak ditemukan.' });
  }

  const b = req.body || {};
  const fullName = String(b.full_name ?? existing.full_name).trim();
  if (!fullName) {
    return res.status(400).json({ error: 'Nama lengkap tidak boleh kosong.' });
  }

  const gender = b.gender ?? existing.gender;
  if (!['M', 'F'].includes(gender)) {
    return res.status(400).json({ error: 'Jenis kelamin tidak valid.' });
  }

  const birthDate = b.birth_date !== undefined ? (b.birth_date ? String(b.birth_date).trim() : null) : existing.birth_date;
  const deathDate = b.death_date !== undefined ? (b.death_date ? String(b.death_date).trim() : null) : existing.death_date;

  if (birthDate && deathDate && deathDate < birthDate) {
    return res.status(400).json({ error: 'Tanggal meninggal tidak boleh lebih awal dari tanggal lahir.' });
  }

  const dup = db.prepare(
    "SELECT id, member_code FROM members WHERE id != ? AND lower(full_name) = lower(?) AND COALESCE(birth_date, '') = COALESCE(?, '')"
  ).get(id, fullName, birthDate || '');
  if (dup) {
    return res.status(409).json({
      error: `Duplikat terdeteksi dengan anggota ${dup.member_code}.`,
    });
  }

  const isAlive = deathDate ? 0 : b.is_alive !== undefined ? (b.is_alive ? 1 : 0) : existing.is_alive;

  db.prepare(`
    UPDATE members SET
      full_name = ?, nickname = ?, gender = ?, birth_place = ?, birth_date = ?, death_date = ?, is_alive = ?,
      biography = ?, occupation = ?, education = ?, domicile = ?, address = ?, phone = ?, email = ?,
      family_notes = ?, generation_id = ?, branch_id = ?, is_private_contact = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    fullName,
    b.nickname !== undefined ? (b.nickname?.trim() || null) : existing.nickname,
    gender,
    b.birth_place !== undefined ? (b.birth_place?.trim() || null) : existing.birth_place,
    birthDate,
    deathDate,
    isAlive,
    b.biography !== undefined ? (b.biography?.trim() || null) : existing.biography,
    b.occupation !== undefined ? (b.occupation?.trim() || null) : existing.occupation,
    b.education !== undefined ? (b.education?.trim() || null) : existing.education,
    b.domicile !== undefined ? (b.domicile?.trim() || null) : existing.domicile,
    b.address !== undefined ? (b.address?.trim() || null) : existing.address,
    b.phone !== undefined ? (b.phone?.trim() || null) : existing.phone,
    b.email !== undefined ? (b.email?.trim() || null) : existing.email,
    b.family_notes !== undefined ? (b.family_notes?.trim() || null) : existing.family_notes,
    b.generation_id !== undefined ? (b.generation_id ? Number(b.generation_id) : null) : existing.generation_id,
    b.branch_id !== undefined ? (b.branch_id ? Number(b.branch_id) : null) : existing.branch_id,
    b.is_private_contact !== undefined ? (b.is_private_contact ? 1 : 0) : existing.is_private_contact,
    id
  );

  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'UPDATE',
    entityType: 'member',
    entityId: id,
    summary: `Memperbarui profil ${fullName} (${existing.member_code}).`,
  });

  createNotification({
    title: 'Profil Diperbarui',
    message: `Data anggota ${fullName} baru saja diperbarui.`,
    type: 'info',
    entityType: 'member',
    entityId: id,
    createdBy: req.user.id,
  });

  const updated = db.prepare('SELECT * FROM members WHERE id = ?').get(id);
  return res.json({ member: updated });
});

router.delete('/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM members WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Anggota tidak ditemukan.' });
  }

  const memberPhotos = db.prepare('SELECT original_url, optimized_url, thumbnail_url FROM family_photos WHERE member_id = ?').all(id);
  const urlsToDelete = memberPhotos.flatMap((p) => [p.original_url, p.optimized_url, p.thumbnail_url]);

  db.prepare('DELETE FROM members WHERE id = ?').run(id);
  deleteStoredMediaUrls(urlsToDelete);

  logActivity({
    userId: req.user.id,
    userName: req.user.full_name,
    action: 'DELETE',
    entityType: 'member',
    entityId: id,
    summary: `Menghapus anggota ${existing.full_name} (${existing.member_code}).`,
  });

  return res.json({ success: true, deletedId: id });
});

export default router;
