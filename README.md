# Warung Wage — Aplikasi Web Pencatatan Stok Multi-Warung

Aplikasi web CRUD pencatatan stok barang multi-warung yang ringan, aman, dan responsif (desktop & mobile) menggunakan **Next.js (App Router)**, **TypeScript**, dan **Tailwind CSS**, dengan arsitektur **1 GAS Pusat + 1 File Spreadsheet per Warung**.

## Fitur Utama

- **Arsitektur Multi-Warung & Auto-Generate Spreadsheet (Fase 3):**
  - 1 file Master Registry (`DB_Master_Users`) dan 1 Web App Google Apps Script (`gas/Code.gs`) melayani semua warung.
  - Setiap warung mendapatkan file Spreadsheet sendiri (duplikasi otomatis dari `Template_Stok_Warung` ke folder `Database_Warung`).
  - **Isolasi Data Ketat:** Seluruh operasi CRUD (`/api/barang`) diproksi lewat server Next.js dan selalu membaca `spreadsheet_id` dari HTTP-only JWT cookie (`session_token`), bukan dari input browser.
  - Halaman **Kelola Warung (`/admin/warung`)** khusus `superadmin` untuk membuat akun warung + Spreadsheet baru sekaligus, lengkap dengan auto-share Viewer ke email pemilik dan tombol salin kredensial.
- **Autentikasi Login-Only (Fase 2):** Proteksi halaman dengan Next.js Middleware (`src/middleware.ts`) dan cookie JWT HTTP-only (`jose`).
- **Dashboard Stok Barang (Fase 1):** Summary cards, pencarian real-time, filter kategori & status, quick update stok `+`/`-`, modal tambah/edit (Zod), konfirmasi hapus, dan tampilan kartu mobile.

## Setup Google Drive & Google Sheets (Fase 3)

1. Siapkan struktur folder di Google Drive:
   - Folder **`App_Warung_System`**:
     - **`DB_Master_Users`** (file Spreadsheet utama tempat memasang `gas/Code.gs`)
     - **`Template_Stok_Warung`** (file Spreadsheet murni berisi tab **`Master_Barang`** dengan header: `id | nama_barang | kategori | stok | satuan | harga_beli | harga_jual | updated_at`)
   - Folder **`Database_Warung`** (tujuan penyimpanan file Spreadsheet yang di-generate otomatis)
2. Di **`DB_Master_Users`**, pastikan tab **`Users`** memiliki header baris 1:
   ```text
   user_id | username | password | nama_warung | role | spreadsheet_id | spreadsheet_url | owner_email | status
   ```
   Tambahkan minimal 1 akun `superadmin` (misalnya `USR-1 | superadmin | rahasia123 | Admin Pusat | superadmin | <opsional_id_sheet_uji> | | | aktif`).
3. Buka **Extensions → Apps Script** di `DB_Master_Users`, tempel seluruh isi [`gas/Code.gs`](./gas/Code.gs), lalu simpan.
4. Masuk ke **Project Settings → Script Properties** di editor Apps Script dan tambahkan 3 properti:
   - `TEMPLATE_SPREADSHEET_ID`: ID file `Template_Stok_Warung`
   - `TARGET_FOLDER_ID`: ID folder `Database_Warung`
   - `ADMIN_SECRET`: samakan persis dengan nilai `ADMIN_SECRET` di `.env.local` / Vercel
5. Deploy ulang: **Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy**, lalu setujui izin akses **Google Drive** saat diminta *re-authorize*.

## Environment Variables (`.env.local` & Vercel)

```env
GAS_URL="https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec"
SESSION_SECRET="string_acak_minimal_32_karakter"
ADMIN_SECRET="kunci_rahasia_sama_dengan_script_properties_gas"
```

> URL GAS kini disimpan di `GAS_URL` (server-only, tanpa prefix `NEXT_PUBLIC_`) sehingga tidak pernah terekspos ke browser.

## Menjalankan Lokal

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).
