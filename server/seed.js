import bcrypt from 'bcryptjs';
import { db, getSetting, setSetting, logActivity, createNotification } from './db.js';
import { storeImageBuffer } from './services/storageService.js';

function createHeirloomPortraitSvg({ initials, bg1, bg2, accent, gender, subtitle }) {
  const silhouette = gender === 'M'
    ? `<path d="M120 265 C120 205, 280 205, 280 265 L280 320 L120 320 Z" fill="${accent}" opacity="0.28"/>`
    : `<path d="M115 268 C115 202, 285 202, 285 268 L295 320 L105 320 Z" fill="${accent}" opacity="0.28"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#bg)"/>
    <circle cx="200" cy="200" r="176" fill="none" stroke="${accent}" stroke-width="2" opacity="0.45"/>
    <circle cx="200" cy="200" r="166" fill="none" stroke="${accent}" stroke-width="1" stroke-dasharray="4 6" opacity="0.35"/>
    ${silhouette}
    <circle cx="200" cy="148" r="54" fill="${accent}" opacity="0.18"/>
    <text x="200" y="168" text-anchor="middle" font-family="Georgia, serif" font-size="60" font-weight="700" fill="#FAF7F2" letter-spacing="2">${initials}</text>
    <text x="200" y="294" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="600" fill="${accent}" letter-spacing="3">${subtitle}</text>
  </svg>`;
}

function createArchivalPhotoSvg({ title, year, palette = ['#1B3B2B', '#2E5A44', '#D4AE60'] }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
    <defs>
      <linearGradient id="arch" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${palette[0]}"/>
        <stop offset="100%" stop-color="${palette[1]}"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="800" fill="url(#arch)"/>
    <rect x="44" y="44" width="1112" height="712" fill="none" stroke="${palette[2]}" stroke-width="2.5" opacity="0.65"/>
    <rect x="60" y="60" width="1080" height="680" fill="none" stroke="${palette[2]}" stroke-width="1" opacity="0.35"/>
    <circle cx="600" cy="330" r="140" fill="${palette[2]}" opacity="0.12"/>
    <circle cx="600" cy="330" r="105" fill="none" stroke="${palette[2]}" stroke-width="2" opacity="0.5"/>
    <path d="M530 370 Q600 265 670 370" fill="none" stroke="${palette[2]}" stroke-width="3" opacity="0.7"/>
    <circle cx="600" cy="295" r="24" fill="${palette[2]}" opacity="0.4"/>
    <text x="600" y="545" text-anchor="middle" font-family="Georgia, serif" font-size="44" font-weight="700" fill="#FAF7F2">${title.replace(/&/g, '&amp;')}</text>
    <text x="600" y="605" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="600" fill="${palette[2]}" letter-spacing="6">ARSIP KELUARGA WIRAKUSUMA • ${year}</text>
  </svg>`;
}

export async function seedIfEmpty() {
  const existingUsers = db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  if (existingUsers.cnt > 0) return;

  console.log('Seeding Family Tree Management System database...');

  // 1. Settings
  const defaultSettings = {
    family_name: 'Keluarga Besar Wirakusuma',
    family_motto: 'Menjaga Akar, Merangkai Generasi, Melestarikan Sejarah',
    family_history_intro:
      'Keluarga Besar Wirakusuma berawal dari pasangan Raden Mas Suryo Wirakusuma dan Raden Ayu Sekar Kedaton di Yogyakarta pada awal abad ke-20. Kini keturunannya tersebar di Yogyakarta, Bandung, dan Jakarta sambil terus menjaga tali silaturahmi lintas generasi.',
    privacy_hide_addresses_non_admin: 'true',
    privacy_hide_contacts_non_admin: 'true',
    storage_mode: 'object-bucket',
    s3_bucket: '',
    s3_region: 'ap-southeast-1',
    s3_endpoint: '',
  };
  for (const [k, v] of Object.entries(defaultSettings)) {
    if (!getSetting(k)) setSetting(k, v);
  }

  // 2. Users & Permissions
  const adminHash = bcrypt.hashSync('admin123', 10);
  const viewerHash = bcrypt.hashSync('keluarga123', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (username, email, password_hash, full_name, role, is_active)
    VALUES (?, ?, ?, ?, ?, 1)
  `);

  const adminRes = insertUser.run('admin', 'admin@wirakusuma.id', adminHash, 'Raden Bagus Wirakusuma', 'admin');
  const viewerRes = insertUser.run('keluarga', 'dian@wirakusuma.id', viewerHash, 'Dian Kusumawardhani', 'viewer');
  const guestRes = insertUser.run('tamu', 'rama@wirakusuma.id', viewerHash, 'Rama Pratama', 'viewer');

  const insertPerm = db.prepare(`
    INSERT INTO user_permissions (user_id, can_view_private_info, can_view_hidden_photos, can_export_data, notes)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertPerm.run(adminRes.lastInsertRowid, 1, 1, 1, 'Administrator Utama');
  insertPerm.run(viewerRes.lastInsertRowid, 0, 0, 1, 'Anggota Keluarga Inti (Viewer)');
  insertPerm.run(guestRes.lastInsertRowid, 0, 0, 0, 'Kerabat Tamu (Viewer Terbatas)');

  // 3. Generations
  const genData = [
    [1, 'Buyut', 'Great-Grandparents', 'Generasi leluhur pendiri trah Wirakusuma', '#1B3B2B'],
    [2, 'Kakek & Nenek', 'Grandparents', 'Generasi penerus pertama yang membangun tiga cabang utama', '#244A37'],
    [3, 'Ayah, Ibu, Paman & Bibi', 'Parents, Uncles & Aunts', 'Generasi penggerak keluarga masa kini', '#1A2B42'],
    [4, 'Anak & Sepupu', 'Children & Cousins', 'Generasi profesional muda & pelajar', '#8C6A2B'],
    [5, 'Cucu', 'Grandchildren', 'Generasi penerus termuda', '#4A6B5D'],
  ];
  const insertGen = db.prepare(`
    INSERT INTO generations (level_number, name_id, name_en, description, color_hex)
    VALUES (?, ?, ?, ?, ?)
  `);
  const genIds = {};
  for (const [lvl, nid, nen, desc, color] of genData) {
    const r = insertGen.run(lvl, nid, nen, desc, color);
    genIds[lvl] = Number(r.lastInsertRowid);
  }

  // 4. Branches
  const insertBranch = db.prepare(`
    INSERT INTO family_branches (code, name, description, color_hex)
    VALUES (?, ?, ?, ?)
  `);
  const bYog = Number(insertBranch.run('YOG', 'Cabang Yogyakarta', 'Garis keturunan utama yang menetap dan merawat pendopo leluhur di Yogyakarta.', '#1B3B2B').lastInsertRowid);
  const bBdg = Number(insertBranch.run('BDG', 'Cabang Bandung', 'Garis keturunan Parahyangan yang berkembang di bidang pendidikan dan arsitektur.', '#1A2B42').lastInsertRowid);
  const bJkt = Number(insertBranch.run('JKT', 'Cabang Jakarta', 'Garis keturunan Nusantara yang berkiprah di sektor profesional dan teknologi di Jakarta.', '#8C6A2B').lastInsertRowid);

  // 5. Photo Categories
  const categories = [
    ['childhood', 'Masa Kecil', 'Childhood', 'member', 'Dokumentasi masa kanak-kanak anggota keluarga'],
    ['teen', 'Remaja', 'Teenage Years', 'member', 'Masa sekolah dan remaja'],
    ['adult', 'Dewasa', 'Adulthood', 'member', 'Potret masa dewasa & karier'],
    ['wedding', 'Pernikahan', 'Wedding', 'both', 'Momen sakral pernikahan'],
    ['with-family', 'Bersama Keluarga', 'With Family', 'member', 'Potret kebersamaan dengan keluarga'],
    ['other-doc', 'Dokumentasi Lainnya', 'Other Documentation', 'member', 'Arsip pribadi lainnya'],
    ['big-family', 'Foto Keluarga Besar', 'Extended Family', 'family', 'Potret reuni dan keluarga besar'],
    ['grandparents', 'Foto Kakek dan Nenek', 'Grandparents', 'family', 'Potret penghormatan kakek & nenek'],
    ['per-generation', 'Foto Per Generasi', 'By Generation', 'family', 'Dokumentasi per tingkat generasi'],
    ['per-branch', 'Foto Per Cabang Keluarga', 'By Family Branch', 'family', 'Dokumentasi per cabang daerah'],
    ['family-event', 'Foto Acara Keluarga', 'Family Events', 'family', 'Syukuran, lebaran, dan pertemuan keluarga'],
    ['historical-doc', 'Foto Dokumentasi Sejarah', 'Historical Archives', 'family', 'Arsip bersejarah keluarga lintas zaman'],
  ];
  const insertCat = db.prepare(`
    INSERT INTO photo_categories (slug, name_id, name_en, scope, description)
    VALUES (?, ?, ?, ?, ?)
  `);
  const catIds = {};
  for (const [slug, nid, nen, scope, desc] of categories) {
    catIds[slug] = Number(insertCat.run(slug, nid, nen, scope, desc).lastInsertRowid);
  }

  // 6. Members (26 members across 5 generations)
  const membersSpec = [
    // Gen 1 (Buyut)
    { key: 'suryo', code: 'MBR-0001', name: 'R.M. Suryo Wirakusuma', nick: 'Eyang Suryo', gender: 'M', bplace: 'Yogyakarta', bdate: '1904-05-12', ddate: '1978-11-03', alive: 0, gen: 1, branch: bYog, occ: 'Budayawan & Pamong Praja', edu: 'Opleiding School voor Inlandsche Ambtenaren', dom: 'Yogyakarta', addr: 'Jl. Rotowijayan No. 14, Keraton, Yogyakarta', phone: '0274-510001', bio: 'Pendiri trah Wirakusuma modern yang dikenal mengabadikan naskah sejarah keluarga dan membangun pendopo pusaka di Yogyakarta.' },
    { key: 'sekar', code: 'MBR-0002', name: 'R.Ay. Sekar Kedaton', nick: 'Eyang Sekar', gender: 'F', bplace: 'Surakarta', bdate: '1908-08-19', ddate: '1984-02-21', alive: 0, gen: 1, branch: bYog, occ: 'Pembatik & Pendidik', edu: 'Hollandsch-Inlandsche School', dom: 'Yogyakarta', addr: 'Jl. Rotowijayan No. 14, Keraton, Yogyakarta', phone: '0274-510001', bio: 'Pelopor sanggar batik tulis keluarga dan pengasuh generasi kedua Wirakusuma.' },

    // Gen 2 (Kakek & Nenek)
    { key: 'hartono', code: 'MBR-0003', name: 'Ir. Hartono Wirakusuma', nick: 'Eyang Hartono', gender: 'M', bplace: 'Yogyakarta', bdate: '1932-03-14', ddate: '2011-09-18', alive: 0, gen: 2, branch: bYog, occ: 'Insinyur Sipil & Dosen UGM', edu: 'Teknik Sipil UGM', dom: 'Yogyakarta', addr: 'Jl. Suroto No. 8, Kotabaru, Yogyakarta', phone: '0274-541208', bio: 'Putra sulung yang merawat arsip keluarga di Yogyakarta dan merancang jembatan serta gedung pendidikan.' },
    { key: 'ratna', code: 'MBR-0004', name: 'Dra. Ratna Dewi Ningrum', nick: 'Eyang Ratna', gender: 'F', bplace: 'Magelang', bdate: '1936-06-25', ddate: null, alive: 1, gen: 2, branch: bYog, occ: 'Pensiunan Kepala Sekolah', edu: 'Sastra Indonesia UGM', dom: 'Yogyakarta', addr: 'Jl. Suroto No. 8, Kotabaru, Yogyakarta', phone: '0812-2700-1936', bio: 'Sesepuh perempuan yang masih aktif menjadi tempat bertanya silsilah bagi seluruh cucu dan cicit.' },
    { key: 'pramono', code: 'MBR-0005', name: 'Prof. Dr. Pramono Wirakusuma', nick: 'Eyang Pram', gender: 'M', bplace: 'Yogyakarta', bdate: '1935-11-08', ddate: '2016-04-12', alive: 0, gen: 2, branch: bBdg, occ: 'Guru Besar Arsitektur ITB', edu: 'Ph.D. TU Delft & ITB', dom: 'Bandung', addr: 'Jl. Dago Pakar Barat No. 22, Bandung', phone: '022-2501122', bio: 'Mendirikan cabang Bandung bersama keluarga Parahyangan dan dikenal atas kontribusi arsitektur tropis Indonesia.' },
    { key: 'ningsih', code: 'MBR-0006', name: 'Hj. Sari Ningsih Kartika', nick: 'Eyang Sari', gender: 'F', bplace: 'Garut', bdate: '1939-02-17', ddate: null, alive: 1, gen: 2, branch: bBdg, occ: 'Pecinta Kuliner & Filantropis', edu: 'Fakultas Ekonomi UNPAD', dom: 'Bandung', addr: 'Jl. Dago Pakar Barat No. 22, Bandung', phone: '0811-2201-939', bio: 'Penjaga tradisi pertemuan keluarga tahunan di Bandung.' },
    { key: 'kusuma_putri', code: 'MBR-0007', name: 'Dr. Kusumawardhani Wirakusuma', nick: 'Eyang Kusuma', gender: 'F', bplace: 'Yogyakarta', bdate: '1940-09-30', ddate: '2019-12-05', alive: 0, gen: 2, branch: bJkt, occ: 'Dokter Spesialis Anak', edu: 'FKUI Jakarta', dom: 'Jakarta', addr: 'Jl. Wijaya IX No. 11, Kebayoran Baru, Jakarta Selatan', phone: '021-7220400', bio: 'Putri bungsu yang merintis cabang Jakarta dan mengabdikan hidup di dunia kesehatan anak.' },
    { key: 'hendra_sr', code: 'MBR-0008', name: 'Drs. Hendra Gunawan', nick: 'Eyang Hendra', gender: 'M', bplace: 'Semarang', bdate: '1938-01-22', ddate: '2014-07-19', alive: 0, gen: 2, branch: bJkt, occ: 'Diplomat & Penulis', edu: 'Hubungan Internasional UGM', dom: 'Jakarta', addr: 'Jl. Wijaya IX No. 11, Kebayoran Baru, Jakarta Selatan', phone: '021-7220400', bio: 'Suami Eyang Kusuma yang bertugas di berbagai kedutaan dan rajin mendokumentasikan foto keluarga.' },

    // Gen 3 (Ayah, Ibu, Paman, Bibi)
    { key: 'bagus', code: 'MBR-0009', name: 'Raden Bagus Wirakusuma', nick: 'Mas Bagus', gender: 'M', bplace: 'Yogyakarta', bdate: '1962-04-10', ddate: null, alive: 1, gen: 3, branch: bYog, occ: 'Arsitek & Pelestari Budaya', edu: 'Magister Arsitektur UGM', dom: 'Yogyakarta', addr: 'Jl. Suroto No. 8, Kotabaru, Yogyakarta', phone: '0811-2650-009', bio: 'Pengelola utama arsip digital keluarga besar Wirakusuma dan koordinator reuni akbar.' },
    { key: 'larasati', code: 'MBR-0010', name: 'Larasati Puspitaningrum, M.Pd.', nick: 'Ibu Laras', gender: 'F', bplace: 'Solo', bdate: '1965-07-18', ddate: null, alive: 1, gen: 3, branch: bYog, occ: 'Dosen Pendidikan Bahasa', edu: 'S2 UNY', dom: 'Yogyakarta', addr: 'Jl. Suroto No. 8, Kotabaru, Yogyakarta', phone: '0812-2650-010', bio: 'Aktif menyusun buku resep warisan keluarga dan mendampingi pendidikan generasi keempat.' },
    { key: 'bima', code: 'MBR-0011', name: 'Bima Sakti Wirakusuma, S.E.', nick: 'Om Bima', gender: 'M', bplace: 'Yogyakarta', bdate: '1966-12-03', ddate: null, alive: 1, gen: 3, branch: bYog, occ: 'Pengusaha Kuliner & Perhotelan', edu: 'Ekonomi UGM', dom: 'Sleman, Yogyakarta', addr: 'Jl. Palagan Tentara Pelajar Km 7, Sleman', phone: '0813-2880-011', bio: 'Mengembangkan jaringan usaha keluarga di sektor pariwisata Yogyakarta.' },
    { key: 'amalia', code: 'MBR-0012', name: 'Amalia Rahmawati', nick: 'Tante Lia', gender: 'F', bplace: 'Surabaya', bdate: '1968-03-29', ddate: '2004-10-14', alive: 0, gen: 3, branch: bYog, occ: 'Desainer Interior', edu: 'ITS Surabaya', dom: 'Yogyakarta', addr: 'Jl. Palagan Tentara Pelajar Km 7, Sleman', phone: '-', bio: 'Istri pertama Om Bima yang dikenal penuh kehangatan dan kreativitas.' },
    { key: 'maya_sp2', code: 'MBR-0013', name: 'Maya Kartika Sari, S.H.', nick: 'Tante Maya', gender: 'F', bplace: 'Semarang', bdate: '1974-09-11', ddate: null, alive: 1, gen: 3, branch: bYog, occ: 'Notaris & PPAT', edu: 'Kenotariatan UNDIP', dom: 'Sleman, Yogyakarta', addr: 'Jl. Palagan Tentara Pelajar Km 7, Sleman', phone: '0812-2880-013', bio: 'Istri kedua Om Bima yang membantu urusan legalitas aset warisan keluarga.' },
    { key: 'arif', code: 'MBR-0014', name: 'Dr. Arif Wibowo Wirakusuma', nick: 'Pak Arif', gender: 'M', bplace: 'Bandung', bdate: '1964-08-21', ddate: null, alive: 1, gen: 3, branch: bBdg, occ: 'Rektor & Peneliti Energi', edu: 'Ph.D. Kyoto University', dom: 'Bandung', addr: 'Jl. Tubagus Ismail No. 45, Bandung', phone: '0811-2240-014', bio: 'Penerus cabang Bandung yang memimpin berbagai penelitian energi terbarukan.' },
    { key: 'fitri', code: 'MBR-0015', name: 'drg. Fitri Handayani', nick: 'Bu Fitri', gender: 'F', bplace: 'Bogor', bdate: '1967-05-15', ddate: null, alive: 1, gen: 3, branch: bBdg, occ: 'Dokter Gigi', edu: 'FKG UNPAD', dom: 'Bandung', addr: 'Jl. Tubagus Ismail No. 45, Bandung', phone: '0812-2240-015', bio: 'Aktif dalam kegiatan sosial kesehatan keluarga di Jawa Barat.' },
    { key: 'dian', code: 'MBR-0016', name: 'Dian Kusumawardhani, M.B.A.', nick: 'Tante Dian', gender: 'F', bplace: 'Jakarta', bdate: '1970-01-09', ddate: null, alive: 1, gen: 3, branch: bJkt, occ: 'Direktur Keuangan', edu: 'MBA Prasetya Mulya', dom: 'Jakarta Selatan', addr: 'Jl. Kemang Timur No. 33, Jakarta Selatan', phone: '0811-9001-016', bio: 'Putri Eyang Kusuma yang memimpin cabang Jakarta serta mengkoordinasikan beasiswa pendidikan cucu.' },
    { key: 'reza', code: 'MBR-0017', name: 'Reza Mahendra, M.T.', nick: 'Om Reza', gender: 'M', bplace: 'Jakarta', bdate: '1969-10-27', ddate: null, alive: 1, gen: 3, branch: bJkt, occ: 'VP Engineering', edu: 'Teknik Elektro UI', dom: 'Jakarta Selatan', addr: 'Jl. Kemang Timur No. 33, Jakarta Selatan', phone: '0811-9001-017', bio: 'Suami Tante Dian dan penasihat transformasi digital arsip keluarga.' },

    // Gen 4 (Anak & Sepupu)
    { key: 'aditya', code: 'MBR-0018', name: 'Aditya Nugraha Wirakusuma', nick: 'Adit', gender: 'M', bplace: 'Yogyakarta', bdate: '1991-06-12', ddate: null, alive: 1, gen: 4, branch: bYog, occ: 'Software Architect', edu: 'Ilmu Komputer UGM', dom: 'Jakarta', addr: 'Apartemen Senopati Suite Unit 12B, Jakarta', phone: '0812-1991-018', bio: 'Putra pertama Mas Bagus yang merancang sistem silsilah keluarga berbasis web ini.' },
    { key: 'nadia', code: 'MBR-0019', name: 'Nadia Paramita, S.Ds.', nick: 'Nadia', gender: 'F', bplace: 'Bandung', bdate: '1993-04-04', ddate: null, alive: 1, gen: 4, branch: bYog, occ: 'UX Lead & Ilustrator', edu: 'FSRD ITB', dom: 'Jakarta', addr: 'Apartemen Senopati Suite Unit 12B, Jakarta', phone: '0812-1993-019', bio: 'Istri Aditya yang menangani kurasi galeri foto dan buku kenangan digital.' },
    { key: 'kirana', code: 'MBR-0020', name: 'dr. Kirana Sekar Wirakusuma', nick: 'Kirana', gender: 'F', bplace: 'Yogyakarta', bdate: '1995-11-23', ddate: null, alive: 1, gen: 4, branch: bYog, occ: 'Dokter Umum', edu: 'FK UGM', dom: 'Yogyakarta', addr: 'Jl. Suroto No. 8, Kotabaru, Yogyakarta', phone: '0813-1995-020', bio: 'Putri kedua Mas Bagus yang melanjutkan jejak pelayanan kesehatan Eyang Kusuma.' },
    { key: 'galang', code: 'MBR-0021', name: 'Galang Prakoso Wirakusuma', nick: 'Galang', gender: 'M', bplace: 'Yogyakarta', bdate: '1997-02-14', ddate: null, alive: 1, gen: 4, branch: bYog, occ: 'Manajer Operasional Hotel', edu: 'Pariwisata UGM', dom: 'Sleman, Yogyakarta', addr: 'Jl. Palagan Tentara Pelajar Km 7, Sleman', phone: '0813-1997-021', bio: 'Putra Om Bima dan mendiang Tante Lia.' },
    { key: 'aura', code: 'MBR-0022', name: 'Aura Kinanti Wirakusuma', nick: 'Aura', gender: 'F', bplace: 'Yogyakarta', bdate: '2007-08-05', ddate: null, alive: 1, gen: 4, branch: bYog, occ: 'Mahasiswa Arsitektur', edu: 'ITB Bandung', dom: 'Bandung', addr: 'Jl. Palagan Tentara Pelajar Km 7, Sleman', phone: '0813-2007-022', bio: 'Putri Om Bima dan Tante Maya, adik tiri Galang yang sangat akrab dengan sepupu-sepupunya.' },
    { key: 'fajar', code: 'MBR-0023', name: 'Fajar Ramadhan Wirakusuma, S.T.', nick: 'Fajar', gender: 'M', bplace: 'Bandung', bdate: '1994-09-16', ddate: null, alive: 1, gen: 4, branch: bBdg, occ: 'Arsitek Lanskap', edu: 'Arsitektur ITB', dom: 'Bandung', addr: 'Jl. Tubagus Ismail No. 45, Bandung', phone: '0812-1994-023', bio: 'Putra Pak Arif yang merancang taman pendopo keluarga di Yogyakarta.' },
    { key: 'rama', code: 'MBR-0024', name: 'Rama Pratama Mahendra', nick: 'Rama', gender: 'M', bplace: 'Jakarta', bdate: '1998-03-07', ddate: null, alive: 1, gen: 4, branch: bJkt, occ: 'Data Analyst', edu: 'Statistika UI', dom: 'Jakarta Selatan', addr: 'Jl. Kemang Timur No. 33, Jakarta Selatan', phone: '0811-1998-024', bio: 'Putra Tante Dian dan Om Reza di cabang Jakarta.' },

    // Gen 5 (Cucu / Cicit)
    { key: 'kaleo', code: 'MBR-0025', name: 'Kaleo Banyu Wirakusuma', nick: 'Leo', gender: 'M', bplace: 'Jakarta', bdate: '2021-07-19', ddate: null, alive: 1, gen: 5, branch: bYog, occ: 'Belum Sekolah (PAUD)', edu: '-', dom: 'Jakarta', addr: 'Apartemen Senopati Suite Unit 12B, Jakarta', phone: '-', bio: 'Putra pertama Aditya & Nadia, generasi kelima trah Wirakusuma.' },
    { key: 'senja', code: 'MBR-0026', name: 'Senja Kirani Wirakusuma', nick: 'Senja', gender: 'F', bplace: 'Jakarta', bdate: '2024-01-28', ddate: null, alive: 1, gen: 5, branch: bYog, occ: 'Balita', edu: '-', dom: 'Jakarta', addr: 'Apartemen Senopati Suite Unit 12B, Jakarta', phone: '-', bio: 'Putri bungsu Aditya & Nadia yang lahir di awal tahun 2024.' },
  ];

  const insertMember = db.prepare(`
    INSERT INTO members (
      member_code, full_name, nickname, gender, birth_place, birth_date, death_date, is_alive,
      biography, occupation, education, domicile, address, phone,
      generation_id, branch_id, is_private_contact, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  const mIds = {};
  const palettes = [
    ['#1B3B2B', '#2F5C44', '#D4AE60'],
    ['#1A2B42', '#2E4A6F', '#E2C07D'],
    ['#4D3B26', '#7A5E3B', '#F0DCB4'],
    ['#2D3A34', '#4B6358', '#D4AE60'],
  ];

  for (let i = 0; i < membersSpec.length; i++) {
    const m = membersSpec[i];
    const r = insertMember.run(
      m.code, m.name, m.nick, m.gender, m.bplace, m.bdate, m.ddate, m.alive,
      m.bio, m.occ, m.edu, m.dom, m.addr, m.phone,
      genIds[m.gen], m.branch, adminRes.lastInsertRowid
    );
    const memberId = Number(r.lastInsertRowid);
    mIds[m.key] = memberId;

    // Generate & store real WebP portrait + thumbnail in object storage bucket
    const initials = m.name
      .replace(/^(R\.M\.|R\.Ay\.|Ir\.|Dra\.|Prof\. Dr\.|Hj\.|Dr\.|Drs\.|drg\.|dr\.|Raden)\s+/i, '')
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('');
    const pal = palettes[i % palettes.length];
    const svg = createHeirloomPortraitSvg({
      initials,
      bg1: pal[0],
      bg2: pal[1],
      accent: pal[2],
      gender: m.gender,
      subtitle: `GEN ${m.gen} • ${m.bdate.slice(0, 4)}`,
    });
    const stored = await storeImageBuffer({
      buffer: Buffer.from(svg),
      originalName: `${m.key}-portrait.svg`,
      mimeType: 'image/svg+xml',
      isAvatar: true,
    });

    const photoRes = db.prepare(`
      INSERT INTO family_photos (
        title, description, photo_date, category_id, member_id, branch_id, generation_id,
        file_name, mime_type, file_size, width, height, storage_provider,
        original_url, optimized_url, thumbnail_url, is_primary, visibility, uploaded_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'public', ?)
    `).run(
      `Potret ${m.name}`,
      `Foto profil resmi ${m.name}`,
      m.bdate,
      catIds['adult'],
      memberId,
      m.branch,
      genIds[m.gen],
      stored.fileName,
      stored.mimeType,
      stored.fileSize,
      stored.width,
      stored.height,
      stored.storageProvider,
      stored.originalUrl,
      stored.optimizedUrl,
      stored.thumbnailUrl,
      adminRes.lastInsertRowid
    );

    db.prepare(`
      UPDATE members SET profile_photo_id = ?, profile_photo_url = ?, profile_thumb_url = ? WHERE id = ?
    `).run(photoRes.lastInsertRowid, stored.optimizedUrl, stored.thumbnailUrl, memberId);
  }

  // Update branch root members
  db.prepare('UPDATE family_branches SET root_member_id = ? WHERE id = ?').run(mIds.hartono, bYog);
  db.prepare('UPDATE family_branches SET root_member_id = ? WHERE id = ?').run(mIds.pramono, bBdg);
  db.prepare('UPDATE family_branches SET root_member_id = ? WHERE id = ?').run(mIds.kusuma_putri, bJkt);

  // 7. Marriages
  const insertMarriage = db.prepare(`
    INSERT INTO marriages (partner1_id, partner2_id, marriage_date, marriage_place, status, order_index, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertMarriage.run(mIds.suryo, mIds.sekar, '1929-06-14', 'Yogyakarta', 'widowed', 1, 'Pernikahan pendiri trah Wirakusuma');
  insertMarriage.run(mIds.hartono, mIds.ratna, '1960-08-20', 'Magelang', 'widowed', 1, 'Pernikahan cabang Yogyakarta');
  insertMarriage.run(mIds.pramono, mIds.ningsih, '1962-11-11', 'Bandung', 'widowed', 1, 'Pernikahan pendiri cabang Bandung');
  insertMarriage.run(mIds.kusuma_putri, mIds.hendra_sr, '1967-04-02', 'Jakarta', 'widowed', 1, 'Pernikahan pendiri cabang Jakarta');
  insertMarriage.run(mIds.bagus, mIds.larasati, '1990-05-12', 'Yogyakarta', 'married', 1, 'Pernikahan harmonis di Pendopo Kotabaru');
  insertMarriage.run(mIds.bima, mIds.amalia, '1995-07-07', 'Surabaya', 'widowed', 1, 'Pernikahan pertama Om Bima');
  insertMarriage.run(mIds.bima, mIds.maya_sp2, '2006-09-16', 'Semarang', 'married', 2, 'Pernikahan kedua Om Bima');
  insertMarriage.run(mIds.arif, mIds.fitri, '1992-12-12', 'Bogor', 'married', 1, 'Pernikahan cabang Bandung');
  insertMarriage.run(mIds.dian, mIds.reza, '1996-10-05', 'Jakarta', 'married', 1, 'Pernikahan cabang Jakarta');
  insertMarriage.run(mIds.aditya, mIds.nadia, '2019-09-21', 'Bandung', 'married', 1, 'Pernikahan generasi keempat');

  // 8. Parent-Child Relationships
  const insertRel = db.prepare(`
    INSERT INTO relationships (parent_id, child_id, relationship_type) VALUES (?, ?, 'biological')
  `);
  const parentChildPairs = [
    // Gen 1 -> Gen 2
    [mIds.suryo, mIds.hartono], [mIds.sekar, mIds.hartono],
    [mIds.suryo, mIds.pramono], [mIds.sekar, mIds.pramono],
    [mIds.suryo, mIds.kusuma_putri], [mIds.sekar, mIds.kusuma_putri],
    // Gen 2 -> Gen 3 (Yogya)
    [mIds.hartono, mIds.bagus], [mIds.ratna, mIds.bagus],
    [mIds.hartono, mIds.bima], [mIds.ratna, mIds.bima],
    // Gen 2 -> Gen 3 (Bandung)
    [mIds.pramono, mIds.arif], [mIds.ningsih, mIds.arif],
    // Gen 2 -> Gen 3 (Jakarta)
    [mIds.kusuma_putri, mIds.dian], [mIds.hendra_sr, mIds.dian],
    // Gen 3 -> Gen 4
    [mIds.bagus, mIds.aditya], [mIds.larasati, mIds.aditya],
    [mIds.bagus, mIds.kirana], [mIds.larasati, mIds.kirana],
    [mIds.bima, mIds.galang], [mIds.amalia, mIds.galang],
    [mIds.bima, mIds.aura], [mIds.maya_sp2, mIds.aura],
    [mIds.arif, mIds.fajar], [mIds.fitri, mIds.fajar],
    [mIds.dian, mIds.rama], [mIds.reza, mIds.rama],
    // Gen 4 -> Gen 5
    [mIds.aditya, mIds.kaleo], [mIds.nadia, mIds.kaleo],
    [mIds.aditya, mIds.senja], [mIds.nadia, mIds.senja],
  ];
  for (const [p, c] of parentChildPairs) {
    insertRel.run(p, c);
  }

  // 9. Family Events & Archival Gallery Photos
  const eventsSpec = [
    {
      title: 'Pernikahan Pendiri Trah Suryo & Sekar',
      type: 'marriage',
      date: '1929-06-14',
      year: 1929,
      loc: 'Keraton Yogyakarta',
      desc: 'Pernikahan bersejarah antara R.M. Suryo Wirakusuma dan R.Ay. Sekar Kedaton yang menjadi fondasi keluarga besar Wirakusuma.',
      branch: bYog,
      cat: 'historical-doc',
      members: [mIds.suryo, mIds.sekar],
      palette: ['#2C241B', '#4F3E2D', '#D4AE60'],
    },
    {
      title: 'Pembangunan Pendopo Kotabaru',
      type: 'milestone',
      date: '1958-04-21',
      year: 1958,
      loc: 'Kotabaru, Yogyakarta',
      desc: 'Ir. Hartono Wirakusuma membangun rumah keluarga di Kotabaru yang hingga kini menjadi pusat silaturahmi setiap Idulfitri.',
      branch: bYog,
      cat: 'historical-doc',
      members: [mIds.hartono, mIds.ratna],
      palette: ['#1B3B2B', '#2B533E', '#E2C07D'],
    },
    {
      title: 'Berdirinya Cabang Bandung Parahyangan',
      type: 'migration',
      date: '1963-01-15',
      year: 1963,
      loc: 'Dago, Bandung',
      desc: 'Prof. Pramono dan Hj. Sari Ningsih menetap di Bandung dan memulai tradisi keluarga besar di Tanah Pasundan.',
      branch: bBdg,
      cat: 'per-branch',
      members: [mIds.pramono, mIds.ningsih],
      palette: ['#1A2B42', '#2E496E', '#E2C07D'],
    },
    {
      title: 'Pengabdian Cabang Jakarta',
      type: 'migration',
      date: '1968-08-10',
      year: 1968,
      loc: 'Kebayoran Baru, Jakarta',
      desc: 'Dr. Kusumawardhani dan Drs. Hendra Gunawan merintis keluarga cabang Jakarta sekaligus mengarsipkan album foto lintas negara.',
      branch: bJkt,
      cat: 'per-branch',
      members: [mIds.kusuma_putri, mIds.hendra_sr],
      palette: ['#4D3B26', '#6F5436', '#F2DFB8'],
    },
    {
      title: 'Reuni Akbar Tiga Cabang Nusantara',
      type: 'reunion',
      date: '2010-09-12',
      year: 2010,
      loc: 'Pendopo Kotabaru, Yogyakarta',
      desc: 'Pertemuan akbar pertama yang menghimpun empat generasi dari Yogyakarta, Bandung, dan Jakarta dalam satu bingkai silsilah.',
      branch: bYog,
      cat: 'big-family',
      members: [mIds.ratna, mIds.ningsih, mIds.bagus, mIds.arif, mIds.dian],
      palette: ['#1B3B2B', '#1A2B42', '#D4AE60'],
    },
    {
      title: 'Kelahiran Generasi Kelima — Kaleo & Senja',
      type: 'birth',
      date: '2024-01-28',
      year: 2024,
      loc: 'Jakarta Selatan',
      desc: 'Kehadiran cicit-cicit generasi kelima menandai kelanjutan estafet sejarah Keluarga Besar Wirakusuma di abad ke-21.',
      branch: bYog,
      cat: 'family-event',
      members: [mIds.aditya, mIds.nadia, mIds.kaleo, mIds.senja],
      palette: ['#234535', '#3A6B53', '#F5E5C0'],
    },
  ];

  const insertEvent = db.prepare(`
    INSERT INTO family_events (title, event_type, event_date, event_year, location, description, branch_id, cover_photo_url, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertEventMember = db.prepare(`INSERT INTO event_members (event_id, member_id) VALUES (?, ?)`);

  for (const ev of eventsSpec) {
    const svg = createArchivalPhotoSvg({ title: ev.title, year: ev.year, palette: ev.palette });
    const stored = await storeImageBuffer({
      buffer: Buffer.from(svg),
      originalName: `event-${ev.year}.svg`,
      mimeType: 'image/svg+xml',
      isAvatar: false,
    });

    const evRes = insertEvent.run(
      ev.title, ev.type, ev.date, ev.year, ev.loc, ev.desc, ev.branch, stored.optimizedUrl, adminRes.lastInsertRowid
    );
    const eventId = Number(evRes.lastInsertRowid);

    for (const mid of ev.members) {
      insertEventMember.run(eventId, mid);
    }

    db.prepare(`
      INSERT INTO family_photos (
        title, description, photo_date, category_id, branch_id, event_id,
        file_name, mime_type, file_size, width, height, storage_provider,
        original_url, optimized_url, thumbnail_url, is_primary, visibility, uploaded_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'public', ?)
    `).run(
      ev.title, ev.desc, ev.date, catIds[ev.cat], ev.branch, eventId,
      stored.fileName, stored.mimeType, stored.fileSize, stored.width, stored.height, stored.storageProvider,
      stored.originalUrl, stored.optimizedUrl, stored.thumbnailUrl, adminRes.lastInsertRowid
    );
  }

  // Initial activity log & welcome notification
  logActivity({
    userId: adminRes.lastInsertRowid,
    userName: 'Raden Bagus Wirakusuma',
    action: 'SEED',
    entityType: 'system',
    summary: 'Inisialisasi database silsilah Keluarga Besar Wirakusuma (26 anggota, 5 generasi, 3 cabang).',
  });

  createNotification({
    title: 'Sistem Silsilah Aktif',
    message: 'Data awal Keluarga Besar Wirakusuma (5 generasi, 26 anggota) telah siap dijelajahi.',
    type: 'success',
    entityType: 'system',
    createdBy: Number(adminRes.lastInsertRowid),
  });

  console.log('Seed completed successfully.');
}
