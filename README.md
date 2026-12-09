# My-SKL — Sistem Manajemen Surat Keterangan Lulus

![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-5.x-000000?logo=express&logoColor=white)
![Vue.js](https://img.shields.io/badge/Vue.js-3.x-4FC08D?logo=vue.js&logoColor=white)
![Bootstrap](https://img.shields.io/badge/Bootstrap-5.3-7952B3?logo=bootstrap&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%26%20Storage-3ECF8E?logo=supabase&logoColor=white)
![License](https://img.shields.io/badge/License-Unlicense-blue.svg)

Aplikasi web manajemen **Surat Keterangan Lulus (SKL)** dan penggabungan berkas **Transkrip Nilai** ber-kop surat untuk **Fakultas Ekonomi dan Bisnis, Universitas Jember**.

---

## Fitur Utama

- **Dashboard Interaktif & Statistik**
  - Kartu ringkasan KPI (Total Data SKL, SKL Bulan Ini, Lulusan Dengan Pujian, dan Rata-rata IPK).
  - Grafik tren penerbitan SKL 6 bulan terakhir (Area Chart) dan distribusi lulusan per Program Studi (Bar Chart) menggunakan Chart.js.
  - Tabel ringkasan 10 data SKL terbaru.
- **Manajemen Data SKL**
  - Tambah, ubah, hapus, pencarian (NIM/Nama), filter Program Studi, serta paginasi tabel.
  - Export rekap data SKL ke Excel (`.xlsx`) dan dukungan bulk import Excel dengan deteksi duplikasi NIM otomatis.
- **Cetak PDF Otomatis & Penggabungan Berkas**
  - Generate PDF **Surat Keterangan Lulus (SKL)** langsung dari template resmi menggunakan Puppeteer.
  - Unggah PDF Transkrip ke Supabase Storage dan gabungkan otomatis dengan template Kop Surat (`pdf-lib`).
  - Cetak **Berkas Gabungan** (SKL + Transkrip ber-kop surat) dalam 1 file PDF.
- **Autentikasi, Manajemen Akun & Hak Akses Dinamis**
  - Autentikasi berbasis **JWT (HS256)** dengan hashing password `crypto.scrypt`.
  - **Role Admin**: akses penuh seluruh Program Studi, manajemen akun pengguna (tambah, edit, aktif/nonaktif, generate password acak, hapus), serta pengaturan matriks hak akses Operator secara dinamis.
  - **Role Operator (Multi-Prodi)**: dapat ditugaskan ke **1 atau lebih Program Studi**; data SKL, form input, filter, dan cetak berkas otomatis dibatasi sesuai Program Studi yang ditugaskan.
- **Notifikasi Modern**
  - Seluruh dialog konfirmasi, peringatan, error, dan toast menggunakan **SweetAlert2**.

---

## Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Backend** | Node.js, Express.js 5, Multer, JWT (HS256) |
| **Database & Storage** | Supabase (PostgreSQL + Storage Bucket `transkrip`) |
| **PDF Engine** | Puppeteer (render HTML ke PDF), `pdf-lib` (penggabungan Kop Surat & Transkrip) |
| **Frontend** | HTML5, Vue 3 (CDN), Bootstrap 5, Font Awesome 6, Axios, Chart.js, SheetJS (`xlsx`), SweetAlert2 |

---

## Struktur Direktori

```text
my-skl/
├── index.html                 # Halaman utama (Dashboard, Form SKL, Tabel, Manajemen Akun & Akses)
├── login.html                 # Halaman login
├── app.js                     # Logika frontend Vue 3
├── style.css                  # Styling dashboard (SB Admin layout)
├── docs/
│   └── api.md                 # Dokumentasi detail API
├── sql/
│   └── schema.sql             # Skema tabel PostgreSQL / Supabase
└── server/
    ├── app.js                 # Entry point Express server (API + static files)
    ├── package.json
    ├── .env                   # Konfigurasi environment (tidak di-commit ke Git)
    ├── assets/                # Logo & template PDF kop surat (kop surat SKL.pdf)
    ├── config/
    │   ├── db.js              # Koneksi Supabase client
    │   ├── users.json         # Penyimpanan akun Admin & Operator (auto-generated)
    │   └── permissions.json   # Pengaturan hak akses dinamis (auto-generated)
    ├── controllers/
    │   ├── sklController.js   # Logika CRUD SKL, login, upload transkrip, & cetak PDF
    │   └── userController.js  # Logika profil, manajemen akun, & manajemen akses
    ├── middleware/
    │   └── authMiddleware.js  # Verifikasi JWT, role, & permission
    ├── routes/
    │   ├── sklRoutes.js       # Routing /api/skl
    │   └── userRoutes.js      # Routing /api/users
    └── utils/
        ├── jwt.js             # Utilitas JWT HS256
        ├── userStore.js       # Manajemen data user & validasi multi-prodi
        └── permissionStore.js # Manajemen matriks hak akses
```

---

## Prasyarat

- **Node.js** versi `18.x` atau lebih baru
- **Akun & Proyek Supabase** (untuk tabel `skl_mahasiswa` dan storage bucket `transkrip`)

---

## Instalasi & Menjalankan Aplikasi

### 1. Clone Repositori

```bash
git clone <url-repositori-anda>
cd my-skl
```

### 2. Siapkan Database & Storage di Supabase

1. Buka **SQL Editor** pada dashboard Supabase Anda, lalu jalankan isi file [`sql/schema.sql`](sql/schema.sql) untuk membuat tabel `skl_mahasiswa` beserta indeksnya.
2. Buka menu **Storage** di Supabase, lalu buat bucket baru dengan nama:
   ```text
   transkrip
   ```

### 3. Konfigurasi Environment (`server/.env`)

Buat file `.env` di dalam folder `server/` dengan konfigurasi berikut:

```env
PORT=5000
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_KEY=<supabase-anon-or-service-role-key>
JWT_SECRET=<kunci-rahasia-acak-yang-kuat>
ADMIN_USERNAME=admin
ADMIN_PASSWORD=<password-admin-default>
```

> **Catatan:** Pastikan file `server/.env` tidak diunggah ke repositori publik.

### 4. Instal Dependensi & Jalankan Server

```bash
cd server
npm install
npm start
```

Server Express akan berjalan di `http://localhost:5000` dan langsung menyajikan halaman frontend sekaligus API backend.

- **Halaman Utama**: `http://localhost:5000`
- **Halaman Login**: `http://localhost:5000/login.html`

---

## Akun Default

Saat server dijalankan pertama kali (jika `server/config/users.json` belum ada), sistem otomatis membuat dua akun awal:

| Role | Username | Password Default | Akses |
| :--- | :--- | :--- | :--- |
| **Admin** | Sesuai `ADMIN_USERNAME` (default: `admin`) | Sesuai `ADMIN_PASSWORD` (default: `admin123`) | Penuh (semua Prodi, Manajemen Akun & Akses) |
| **Operator** | `operator` | `operator123` | Dibatasi sesuai Program Studi & hak akses yang diatur Admin |

> Segera ubah password default setelah login pertama kali melalui menu **Ganti Password** atau **Manajemen Akun**.

---

## Ringkasan API Endpoint

Dokumentasi lebih lengkap tersedia di [`docs/api.md`](docs/api.md).

### Autentikasi & SKL (`/api/skl`)
| Method | Endpoint | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/skl/login` | Publik | Login dan mendapatkan JWT token |
| `GET` | `/api/skl` | Token + Permission | Mengambil data SKL (otomatis terfilter per prodi untuk Operator) |
| `POST` | `/api/skl` | Token + Permission | Tambah data SKL tunggal atau bulk import Excel |
| `PUT` | `/api/skl/:id` | Token + Permission | Memperbarui data SKL |
| `DELETE` | `/api/skl/:id` | Token + Permission | Menghapus data SKL |
| `POST` | `/api/skl/upload-transkrip/:id` | Token + Permission | Mengunggah PDF transkrip ke Supabase Storage |
| `GET` | `/api/skl/cetak/:id` | Token + Permission | Cetak PDF Surat Keterangan Lulus (SKL) |
| `GET` | `/api/skl/cetak-transkrip/:id` | Token + Permission | Cetak PDF Transkrip ber-kop surat |
| `GET` | `/api/skl/cetak-berkas/:id` | Token + Permission | Cetak PDF gabungan SKL + Transkrip ber-kop surat |

### Profil, Akun & Hak Akses (`/api/users`)
| Method | Endpoint | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users/me` | Token | Mengambil profil & hak akses pengguna aktif |
| `PUT` | `/api/users/me/password` | Token | Mengganti password akun sendiri |
| `GET` / `POST` | `/api/users` | Admin | Melihat daftar akun / membuat akun baru |
| `PUT` / `DELETE` | `/api/users/:id` | Admin | Mengedit (termasuk multi-prodi) / menghapus akun |
| `GET` / `PUT` | `/api/users/permissions` | Admin | Melihat / memperbarui matriks hak akses Operator |
| `POST` | `/api/users/permissions/reset` | Admin | Mengembalikan hak akses Operator ke default |

---

## Lisensi

Proyek ini dirilis ke domain publik di bawah lisensi **The Unlicense**. Lihat file [`LICENSE`](LICENSE) untuk detail selengkapnya.
