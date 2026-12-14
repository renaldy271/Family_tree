# Family Tree Management System (Silsilah Keluarga)

Aplikasi web full-stack manajemen silsilah keluarga modern untuk mendokumentasikan sejarah keluarga, relasi lintas generasi, galeri foto, dan akses terpisah antara **Administrator** dan **Non-Admin (Family Viewer)**.

## Fitur Utama

- **Otorisasi & Privasi Berbasis Peran (`Admin` & `Family Viewer`)**: Proteksi endpoint backend + redaksi kontak/alamat privat untuk non-admin.
- **Interactive Family Tree**: 4 mode visualisasi (*Full Tree*, *Ancestor Tree*, *Descendant Tree*, *Branch View*), zoom/pan, collapse/expand cabang, pencarian fokus node, legenda simbol, ekspor PDF, dan cetak.
- **Manajemen Anggota (CRUD) & Impor/Ekspor Excel**: Pencarian multi-kriteria, filter, sorting, unduh **Template Excel** (`.xlsx`), impor massal, dan ekspor data.
- **Upload Foto & Optimasi Media**: Crop & zoom foto profil, multi-upload drag & drop dengan progress bar, konversi WebP + thumbnail otomatis (`sharp`), kategori galeri pribadi & keluarga, serta lightbox fullscreen.
- **Generasi Dinamis, Cabang Keluarga & Linimasa Sejarah**: Pengelolaan generasi tak terbatas, cabang keluarga, kronologi peristiwa sejarah, backup & restore database JSON, dark mode, serta dukungan Bahasa Indonesia & Inggris.

## Teknologi

- **Frontend**: React 19, Vite, Tailwind CSS v4, Lucide Icons, `jspdf`
- **Backend**: Node.js, Express 5, SQLite (`node:sqlite`), `bcryptjs`, `jsonwebtoken`, `multer`, `sharp`, `xlsx`

## Menjalankan Secara Lokal

```bash
npm install
npm run build
npm start
```

Buka `http://localhost:3001` di browser.

### Akun Demo Bawaan
- **Admin**: `admin` / `admin123`
- **Family Viewer**: `keluarga` / `keluarga123`
- **Viewer Terbatas**: `tamu` / `tamu123`
