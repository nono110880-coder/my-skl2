# Dokumentasi API Backend Aplikasi SKL

## Tech Stack
- **Backend**: Node.js + Express.js (`server/app.js`)
- **Database & Storage**: Supabase (`skl_mahasiswa` table & `transkrip` storage bucket)
- **Autentikasi**: JWT HS256 (`server/utils/jwt.js`, berlaku 1 hari)
- **PDF Generator**: Puppeteer (SKL) + `pdf-lib` (penggabungan Kop Surat & Transkrip)
- **Frontend**: Static HTML + Vue 3 CDN + Bootstrap 5 + Axios + SheetJS (`index.html`, `login.html`, `app.js`)

## Environment (`server/.env`)
```env
PORT=5000
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_KEY=<supabase-anon-or-service-key>
JWT_SECRET=<random-secret-key>
ADMIN_USERNAME=admin
ADMIN_PASSWORD=<admin-password>
```

## Menjalankan Server
```bash
cd server
npm start
```
Server berjalan di `http://localhost:5000` dan langsung menyajikan file frontend (`index.html`, `login.html`).

## Daftar Endpoint (`/api/skl`)

### Publik
- `POST /api/skl/login`
  - Body: `{ "username": "admin", "password": "..." }`
  - Response: `{ "status": "success", "message": "Login berhasil", "token": "<jwt>" }`

### Terlindungi (Header `Authorization: Bearer <token>`)
- `GET /api/skl` — Mengambil seluruh data SKL diurutkan dari `id` terbaru (Admin & Operator).
- `POST /api/skl` — Menambah data SKL tunggal (object) atau bulk import Excel (array of objects), otomatis melewati NIM duplikat (Admin & Operator).
- `PUT /api/skl/:id` — Memperbarui data SKL berdasarkan `id` (Admin & Operator).
- `DELETE /api/skl/:id` — Menghapus data SKL berdasarkan `id` (**Khusus Admin**).
- `POST /api/skl/upload-transkrip/:id` — Mengunggah file PDF transkrip (`multipart/form-data`, field `transkrip`) ke Supabase Storage bucket `transkrip` (Admin & Operator).
- `GET /api/skl/cetak/:id` — Menghasilkan dan menampilkan PDF Surat Keterangan Lulus (SKL).
- `GET /api/skl/cetak-transkrip/:id` — Menggabungkan PDF transkrip dengan template kop surat (`server/assets/kop surat SKL.pdf`).
- `GET /api/skl/cetak-berkas/:id` — Menggabungkan PDF SKL dan PDF Transkrip ber-kop surat dalam satu berkas PDF.

## Manajemen Akun & Role (`/api/users`)
Data akun disimpan di `server/config/users.json` dengan hash password `scrypt`. Akun default awal: `admin` (`admin123`) dan `operator` (`operator123`).

- `GET /api/users/me` — Mengambil profil & role akun yang sedang login (Admin & Operator).
- `PUT /api/users/me/password` — Mengganti password akun sendiri (Admin & Operator).
- `GET /api/users/permissions` — Melihat matriks hak akses role (**Khusus Admin**).
- `PUT /api/users/permissions` — Memperbarui hak akses role Operator (**Khusus Admin**, tersimpan di `server/config/permissions.json`).
- `POST /api/users/permissions/reset` — Mengembalikan hak akses ke pengaturan default (**Khusus Admin**).
- `GET /api/users` — Daftar seluruh akun (**Khusus Admin**).
- `POST /api/users` — Tambah akun baru (**Khusus Admin**).
- `PUT /api/users/:id` — Ubah nama, role, status aktif, atau reset password akun (**Khusus Admin**).
- `DELETE /api/users/:id` — Hapus akun (**Khusus Admin**).
