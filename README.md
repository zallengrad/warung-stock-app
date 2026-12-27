# Warung Wage — Aplikasi Web Pencatatan Stok Barang

Aplikasi web CRUD pencatatan stok barang jualan yang ringan, cepat, dan responsif (desktop & mobile) menggunakan **Next.js (App Router)**, **TypeScript**, dan **Tailwind CSS**, dengan **Google Sheets + Google Apps Script (GAS)** sebagai database.

## Fitur Utama

- **Dashboard Ringkas (Summary Cards):** Total jenis barang, stok menipis (`1–5`), stok habis (`0`), dan estimasi nilai stok.
- **Daftar Stok Responsif:** Tabel lengkap di desktop (`>= 768px`) dan tampilan kartu rapi di HP (`< 768px`) tanpa scroll horizontal.
- **Pencarian & Filter Real-Time:** Cari berdasarkan nama barang atau ID, filter kategori, dan filter chip status stok (*Semua*, *Tersedia*, *Menipis*, *Habis*).
- **Quick Update Stok (`+` / `-`):** Penyesuaian stok cepat langsung dari tabel/kartu tanpa membuka modal, otomatis mencegah stok negatif.
- **Tambah & Edit Barang:** Modal form tervalidasi dengan `react-hook-form` + `zod` + estimasi laba otomatis.
- **Konfirmasi Hapus & Notifikasi Toast:** Dialog konfirmasi aman dan feedback toast via `sonner`.
- **Mode Demo Otomatis:** Jika `NEXT_PUBLIC_GAS_URL` belum diisi, aplikasi otomatis berjalan menggunakan `localStorage` sehingga langsung bisa dicoba.

## Cara Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser.

## Cara Menghubungkan ke Google Sheets (GAS)

1. Buat Google Spreadsheet baru.
2. Buka menu **Extensions → Apps Script**.
3. Salin seluruh isi file [`gas/Code.gs`](./gas/Code.gs) ke editor Apps Script dan simpan.
4. Klik **Deploy → New deployment**, pilih tipe **Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
5. Klik **Deploy**, berikan izin akses, lalu salin **Web App URL** yang muncul.
6. Buka file `.env.local` dan isi variabel berikut:
   ```env
   NEXT_PUBLIC_GAS_URL="https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec"
   ```
7. Restart server `npm run dev`. Tab `Master_Barang` beserta header kolom akan dibuat otomatis saat request pertama.

## Deploy ke Vercel

1. Push repository ke GitHub.
2. Import project di [Vercel](https://vercel.com).
3. Tambahkan Environment Variable `NEXT_PUBLIC_GAS_URL` di pengaturan project Vercel.
4. Klik **Deploy**.
