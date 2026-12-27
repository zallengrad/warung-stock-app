# Warung Wage — Aplikasi Web Pencatatan Stok Barang

Aplikasi web CRUD pencatatan stok barang jualan yang ringan, cepat, dan responsif (desktop & mobile) menggunakan **Next.js (App Router)**, **TypeScript**, dan **Tailwind CSS**, dengan **Google Sheets + Google Apps Script (GAS)** sebagai database serta autentikasi **Login-Only** berbasis HTTP-only JWT cookie (`jose`).

## Fitur Utama

- **Autentikasi Login-Only (Fase 2):** Proteksi halaman dashboard dengan Next.js Middleware + HTTP-only JWT cookie (`session_token`), akun dikelola langsung melalui tab `Users` di Google Sheets (tanpa halaman daftar/register).
- **Dashboard Ringkas (Summary Cards):** Total jenis barang, stok menipis (`1–5`), stok habis (`0`), dan estimasi nilai stok.
- **Daftar Stok Responsif:** Tabel lengkap di desktop (`>= 768px`) dan tampilan kartu rapi di HP (`< 768px`) tanpa scroll horizontal.
- **Pencarian & Filter Real-Time:** Cari berdasarkan nama barang atau ID, filter kategori, dan filter chip status stok (*Semua*, *Tersedia*, *Menipis*, *Habis*).
- **Quick Update Stok (`+` / `-`):** Penyesuaian stok cepat langsung dari tabel/kartu tanpa membuka modal, otomatis mencegah stok negatif.
- **Tambah & Edit Barang:** Modal form tervalidasi dengan `react-hook-form` + `zod` + estimasi laba otomatis.
- **Konfirmasi Hapus & Notifikasi Toast:** Dialog konfirmasi aman dan feedback toast via `sonner`.
- **Mode Demo Otomatis:** Jika `NEXT_PUBLIC_GAS_URL` belum diisi, aplikasi otomatis berjalan menggunakan `localStorage` (akun demo: `admin` / `admin123`).

## Cara Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser (akan otomatis diarahkan ke `/login` jika belum masuk).

## Cara Menghubungkan ke Google Sheets (GAS)

1. Buka Google Spreadsheet Anda dan pastikan ada 2 tab:
   - **`Master_Barang`** (header: `id | nama_barang | kategori | stok | satuan | harga_beli | harga_jual | updated_at`)
   - **`Users`** (header: `username | password | nama | role | status`), isi minimal 1 akun, misalnya:
     `admin | rahasia123 | Pemilik Warung | admin | aktif`
     *(Kolom `password` mendukung plain text maupun hash SHA-256 64-karakter hex. Untuk memblokir akun sementara, ubah `status` menjadi `nonaktif`.)*
2. Buka menu **Extensions → Apps Script**.
3. Salin seluruh isi file [`gas/Code.gs`](./gas/Code.gs) ke editor Apps Script dan simpan.
4. Deploy Web App:
   - **Deploy baru:** klik **Deploy → New deployment** → pilih **Web app** (**Execute as:** `Me`, **Who has access:** `Anyone`).
   - **Update dari versi sebelumnya:** klik **Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy** agar URL `/exec` tetap sama.
5. Buka file `.env.local` dan pastikan dua variabel ini terisi:
   ```env
   NEXT_PUBLIC_GAS_URL="https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec"
   SESSION_SECRET="isi_dengan_string_acak_minimal_32_karakter"
   ```
6. Restart server `npm run dev`.

## Deploy ke Vercel

1. Push repository ke GitHub.
2. Import project di [Vercel](https://vercel.com).
3. Tambahkan Environment Variables di pengaturan project Vercel:
   - `NEXT_PUBLIC_GAS_URL`
   - `SESSION_SECRET` (string acak minimal 32 karakter)
4. Klik **Deploy**.
