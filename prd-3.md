# Product Requirements Document (PRD) — Fase 3

## Arsitektur Multi-Warung (Beda File Spreadsheet) & Auto-Generate Spreadsheet Baru

**Versi:** 3.0\
**Tanggal:** 27 Desember 2026\
**Basis Proyek:** `warung-stock-app` (Next.js App Router + Tailwind CSS + Google Sheets via GAS)\
**Prasyarat:** Fase 1 (CRUD MVP) dan Fase 2 (Autentikasi Login-Only via tab `Users`) sudah berjalan\
**Status:** Siap Dikembangkan

---

## 1. Latar Belakang & Tujuan

Pada Fase 2, aplikasi sudah memiliki halaman Login-Only untuk membatasi akses. Namun, seluruh data barang masih mengarah ke satu tab `Master_Barang` yang sama. Jika ada pemilik warung baru yang ingin menggunakan aplikasi, data berisiko tercampur dan pemilik warung tidak bisa diberikan akses langsung ke file rekap Google Sheets miliknya.

### Solusi & Prinsip Desain Fase 3 (Strategi 3):

- **1 File Pusat (Master Registry) + 1 Web App GAS Pusat:** Hanya ada satu file Google Sheets utama (berisi tab `Users`) dan satu kode Google Apps Script (`gas/Code.gs`) untuk melayani semua warung. Pembaruan fitur/bug cukup dilakukan di satu tempat.
- **1 File Spreadsheet Data per Warung:** Setiap warung mendapatkan file Google Sheets sendiri (hasil duplikasi otomatis dari template) tanpa kode GAS di dalamnya.
- **Auto-Generate Spreadsheet:** Admin dapat membuat akun warung baru beserta file Spreadsheet-nya secara otomatis melalui handler `action: 'create_warung'` (menggunakan `DriveApp`).
- **Isolasi Data Ketat (Zero Cross-Tenant Leak):** `spreadsheet_id` **tidak pernah** diambil dari input/body frontend, melainkan selalu dibaca dari HTTP-only cookie sesi (JWT) yang terenkripsi di server Next.js.

---

## 2. Arsitektur Google Drive & Google Sheets

### 2.1 Struktur Folder Google Drive

1. **Folder `App_Warung_System`:**
   - `DB_Master_Users` _(File Spreadsheet utama — tempat memasang `gas/Code.gs`)_
   - `Template_Stok_Warung` _(File Spreadsheet template murni dengan tab `Master_Barang` & header kolom rapi)_
2. **Folder `Database_Warung`:**
   - Tempat menampung seluruh file Spreadsheet baru yang di-generate otomatis untuk tiap warung (contoh: `Stok - Warung Wage`, `Stok - Warung Maju`).

### 2.2 Perubahan Struktur Tab `Users` (di `DB_Master_Users`)

Perbarui header baris pertama menjadi:

| Kolom             | Contoh Isi                    | Keterangan                                                   |
| :---------------- | :---------------------------- | :----------------------------------------------------------- |
| `user_id`         | `USR-1735290000000`           | ID unik akun                                                 |
| `username`        | `warung_wage`                 | Unik, dipakai saat login                                     |
| `password`        | `rahasia123`                  | Diisi manual / via handler create_warung                     |
| `nama_warung`     | `Warung Wage`                 | Nama toko yang tampil di header dashboard                    |
| `role`            | `owner`                       | `superadmin` (pemilik aplikasi) / `owner` (pemilik warung)   |
| `spreadsheet_id`  | `1AbC...xYz`                  | ID file Spreadsheet khusus milik warung tersebut             |
| `spreadsheet_url` | `https://docs.google.com/...` | Link cepat ke file Spreadsheet (opsional, untuk admin/owner) |
| `owner_email`     | `wage@gmail.com`              | Opsional, untuk auto-share akses _Viewer_                    |
| `status`          | `aktif`                       | `aktif` / `nonaktif`                                         |

> **Catatan:** Untuk akun dengan `role: 'superadmin'`, `spreadsheet_id` boleh kosong atau diarahkan ke salah satu file uji coba.

### 2.3 Struktur File `Template_Stok_Warung`

- Nama tab pertama: **`Master_Barang`**
- Baris 1 (Header): `id | nama_barang | kategori | stok | satuan | harga_beli | harga_jual | updated_at`
- Tidak berisi kode Apps Script agar tetap ringan dan bersih.

---

## 3. Perubahan Backend: Google Apps Script Pusat (`gas/Code.gs`)

### 3.1 Konfigurasi Script Properties (atau Konstanta)

Simpan ID berikut di **Project Settings → Script Properties** di editor GAS:

- `TEMPLATE_SPREADSHEET_ID`: ID file `Template_Stok_Warung`
- `TARGET_FOLDER_ID`: ID folder `Database_Warung`
- `ADMIN_SECRET`: Kunci rahasia acak (wajib cocok saat Next.js memanggil `create_warung`)

### 3.2 Perubahan Fungsi Akses Sheet

Ganti penggunaan `SpreadsheetApp.getActiveSpreadsheet()` untuk data barang menjadi fungsi dinamis:

```javascript
function getWarungSheet(spreadsheetId) {
  if (!spreadsheetId) {
    throw new Error("spreadsheet_id wajib disertakan.");
  }
  const ss = SpreadsheetApp.openById(spreadsheetId);
  const sheet = ss.getSheetByName("Master_Barang");
  if (!sheet) {
    throw new Error("Tab Master_Barang tidak ditemukan pada file warung.");
  }
  return sheet;
}
```

### 3.3 Endpoint / Action yang Didukung

1. **`GET ?spreadsheet_id=<ID>` (Read All Barang)**
   - Membuka file sesuai `spreadsheet_id` dan mengembalikan seluruh isi `Master_Barang`.
   - Opsional tambahkan `&id=BRG-...` untuk mengambil satu barang.
2. **`POST { action: 'login', username, password }`**
   - Mengecek tab `Users` di `DB_Master_Users`.
   - Jika valid & `status === 'aktif'`, kembalikan `{ user_id, username, nama_warung, role, spreadsheet_id, spreadsheet_url }`.
3. **`POST { action: 'create' | 'update' | 'delete', spreadsheet_id, ...payload }`**
   - Menjalankan CRUD ke file `spreadsheet_id` terkait (dilindungi `LockService`).
4. **`POST { action: 'create_warung', admin_secret, username, password, nama_warung, owner_email? }`**
   - Validasi `admin_secret` harus sama dengan `Script Properties` (`ADMIN_SECRET`).
   - Pastikan `username` belum terdaftar di tab `Users`.
   - Duplikasi `Template_Stok_Warung` ke folder `Database_Warung` dengan nama `Stok - ${nama_warung}`.
   - Jika `owner_email` diisi, jalankan `newFile.addViewer(ownerEmail)`.
   - Catat baris baru di tab `Users` lengkap dengan `spreadsheet_id` & `spreadsheet_url`.
   - Kembalikan respons sukses berisi detail warung & link file baru.

> **Penting:** Saat pertama kali menambahkan `DriveApp`, Google akan meminta **re-authorize (izin akses Google Drive)** ketika membuat versi deployment baru (**Deploy → Manage deployments → Edit → New version**).

---

## 4. Arsitektur Keamanan & Perubahan Next.js

### 4.1 Environment Variables (`.env.local` & Vercel)

```env
# Hapus prefix NEXT_PUBLIC_ agar URL GAS hanya diakses dari server Next.js
GAS_URL="https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec"
SESSION_SECRET="string_acak_minimal_32_karakter"
ADMIN_SECRET="kunci_rahasia_sama_dengan_script_properties_gas"
```

### 4.2 Penyimpanan Session JWT (`src/lib/auth.ts`)

Perbarui payload JWT yang disimpan di HTTP-only cookie (`session_token`) agar memuat:

```typescript
export interface SessionPayload {
  user_id: string;
  username: string;
  nama_warung: string;
  role: "superadmin" | "owner";
  spreadsheet_id: string;
  spreadsheet_url?: string;
}
```

### 4.3 API Routes Proxy (Server-Side)

Seluruh request CRUD barang dari frontend **wajib** melewati API Route Next.js (bukan `fetch` langsung ke URL GAS dari browser):

| Method & Route           | Fungsi                                     | Sumber `spreadsheet_id`                                          |
| :----------------------- | :----------------------------------------- | :--------------------------------------------------------------- |
| `GET /api/barang`        | Ambil semua barang milik warung yang login | Cookie sesi (`getSession()`)                                     |
| `POST /api/barang`       | Tambah barang baru                         | Cookie sesi (`getSession()`)                                     |
| `PATCH /api/barang`      | Update barang / quick `+` `-` stok         | Cookie sesi (`getSession()`)                                     |
| `DELETE /api/barang`     | Hapus barang                               | Cookie sesi (`getSession()`)                                     |
| `POST /api/admin/warung` | Auto-generate warung & spreadsheet baru    | Cek `session.role === 'superadmin'`, kirim `ADMIN_SECRET` ke GAS |

> **Aturan Keamanan:** Jika tidak ada sesi valid, seluruh `/api/barang` mengembalikan HTTP `401 Unauthorized`. Jika bukan `superadmin`, `/api/admin/warung` mengembalikan HTTP `403 Forbidden`.

---

## 5. Penyesuaian UI

1. **Header Dashboard (`/`):**
   - Tampilkan nama warung yang sedang login (`nama_warung`, misal: _Warung Wage_).
   - _(Opsional)_ Tambahkan tombol ikon tautan **"Buka Spreadsheet"** (`spreadsheet_url`) agar pemilik warung bisa langsung membuka file rekapnya di tab baru.
   - Jika user adalah `superadmin`, tampilkan tombol **"Kelola Warung"** menuju halaman `/admin/warung`.
2. **Halaman Admin Tambah Warung (`/admin/warung`) — Khusus `superadmin`:**
   - Form sederhana: **Nama Warung**, **Username**, **Password**, dan **Email Pemilik (opsional untuk auto-share akses lihat)**.
   - Saat disubmit, tampilkan loading state _"Membuat spreadsheet & akun..."_ (\~3–5 detik karena proses duplikasi file di Google Drive).
   - Setelah sukses, tampilkan notifikasi sukses beserta tombol salin kredensial & link Spreadsheet baru.

---

## 6. Checklist Implementasi

- \[ \] Buat folder `Database_Warung` dan file `Template_Stok_Warung` di Google Drive.
- \[ \] Perbarui header tab `Users` di `DB_Master_Users` sesuai tabel Bagian 2.2.
- \[ \] Tambahkan `TEMPLATE_SPREADSHEET_ID`, `TARGET_FOLDER_ID`, dan `ADMIN_SECRET` di **Script Properties** Apps Script.
- \[ \] Perbarui `gas/Code.gs` (tambah `getWarungSheet`, `handleCreateWarung`, dan update CRUD untuk membaca `spreadsheet_id`).
- \[ \] Deploy ulang GAS sebagai _New version_ dan setujui izin akses Google Drive.
- \[ \] Pindahkan `NEXT_PUBLIC_GAS_URL` menjadi `GAS_URL` (server-only) dan tambahkan `ADMIN_SECRET` di `.env.local` & Vercel.
- \[ \] Perbarui payload JWT di `src/lib/auth.ts` agar menyimpan `spreadsheet_id` dan `role`.
- \[ \] Buat API Routes proxy `/api/barang` dan arahkan `src/lib/api.ts` agar memanggil `/api/barang`.
- \[ \] Buat API Route `/api/admin/warung` dan halaman UI `/admin/warung` khusus `superadmin`.
- \[ \] Uji isolasi data: buat 2 warung berbeda (A & B), tambah barang di Warung A, pastikan tidak muncul di Warung B.
