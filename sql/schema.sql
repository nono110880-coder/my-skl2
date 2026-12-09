-- PostgreSQL / Supabase Database Schema for Aplikasi SKL

CREATE TABLE IF NOT EXISTS skl_mahasiswa (
  id BIGSERIAL PRIMARY KEY,
  jurusan VARCHAR(255) NOT NULL,
  program_studi VARCHAR(255) NOT NULL,
  nomor_surat VARCHAR(100) NOT NULL,
  nama_mahasiswa VARCHAR(255) NOT NULL,
  nim VARCHAR(50) UNIQUE NOT NULL,
  tempat_lahir VARCHAR(255),
  tanggal_lahir DATE,
  tanggal_lulus DATE,
  judul_tugas_akhir TEXT,
  nin VARCHAR(100),
  nomor_transkrip VARCHAR(100),
  ipk NUMERIC(3,2) CHECK (ipk >= 0.00 AND ipk <= 4.00) NOT NULL,
  predikat VARCHAR(100),
  tanggal_pembuatan_surat DATE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_skl_nim ON skl_mahasiswa(nim);
CREATE INDEX IF NOT EXISTS idx_skl_nama ON skl_mahasiswa(nama_mahasiswa);
CREATE INDEX IF NOT EXISTS idx_skl_prodi ON skl_mahasiswa(program_studi);
CREATE INDEX IF NOT EXISTS idx_skl_nomor_surat ON skl_mahasiswa(nomor_surat);

-- Supabase Storage Bucket yang dibutuhkan:
-- Nama bucket: 'transkrip' (menyimpan file PDF dengan format 'transkrip_<id>.pdf')
