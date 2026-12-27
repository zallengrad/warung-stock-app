# Product Requirements Document (PRD) — Fase 2

## Fitur Autentikasi Login-Only (Google Sheets + Apps Script)

**Versi:** 2.0\
**Tanggal:** 27 Desember 2026\
**Basis Proyek:** `warung-stock-app` (Next.js App Router + Tailwind CSS + Google Sheets via GAS)\
**Status:** Siap Dikembangkan

---

## 1. Latar Belakang & Tujuan

Pada versi MVP (`v1`), aplikasi pencatatan stok barang dapat langsung diakses tanpa autentikasi. Untuk penggunaan terbatas (beberapa pengguna internal/admin), dibutuhkan **halaman Login** agar tidak sembarang orang bisa melihat atau mengubah data stok barang.

### Prinsip Desain Fase 2:

* **Login-Only (Tanpa Register/Sign Up):** Akun dibuat dan dikelola secara manual oleh pemilik aplikasi langsung melalui Google Sheets.
* **Tetap Menggunakan Spreadsheet:** Tidak perlu menambah database eksternal; cukup tambahkan satu tab baru bernama `Users` di file Spreadsheet yang sama.
* **Praktis & Aman untuk Skala Kecil:** Password tetap dicek di sisi server/GAS dan sesi login disimpan menggunakan *HTTP-only cookie* di Next.js agar aman dari manipulasi sederhana di browser.

---

## 2. Library Tambahan yang Diperlukan

Tidak perlu install framework auth berat. Cukup tambahkan utilitas pembuatan token sesi ringan (JWT):

```bash
npm install jose
```

*(Library `jose` kompatibel penuh dengan Next.js App Router & Middleware/Edge Runtime).*

---

## 3. Perubahan Struktur Google Sheets

Tambahkan satu tab baru di Spreadsheet bernama **`Users`** dengan header di baris pertama (huruf kecil, tanpa spasi):

| Kolom | Contoh Isi | Keterangan |
| :--- | :--- | :--- |
| `username` | `admin` | Unik, digunakan untuk login |
| `password` | `rahasia123` | Diisi manual oleh owner (bisa plain text untuk internal sederhana, atau SHA-256 jika ingin lebih aman) |
| `nama` | `Pemilik Warung` | Nama yang ditampilkan di header dashboard |
| `role` | `admin` | Opsional (`admin` / `kasir`) untuk pengembangan izin nanti |
| `status` | `aktif` | Nilai: `aktif` / `nonaktif` (jika ingin memblokir user tanpa menghapus baris) |

> **Catatan Operasional:** Untuk menonaktifkan akun sementara, cukup ubah kolom `status` menjadi `nonaktif`. Tidak perlu menghapus barisnya.

---

## 4. Perubahan Backend: Google Apps Script (`gas/Code.gs`)

Tambahkan dukungan **`action: 'login'`** di dalam fungsi `doPost(e)` pada file `gas/Code.gs`:

1. Baca sheet `Users`.
2. Cari baris yang cocok berdasarkan `username` (case-insensitive, di-*trim*).
3. Pastikan `status === 'aktif'`.
4. Cocokkan `password` yang dikirim dengan yang ada di Spreadsheet.
5. Jika valid, kembalikan respons JSON:

   ```json
   {
     "success": true,
     "message": "Login berhasil",
     "data": {
       "username": "admin",
       "nama": "Pemilik Warung",
       "role": "admin"
     }
   }
   ```
6. Jika gagal (username tidak ditemukan, password salah, atau akun nonaktif), kembalikan:

   ```json
   {
     "success": false,
     "message": "Username atau password salah."
   }
   ```

> **Penting:** Setelah memperbarui `gas/Code.gs`, lakukan **Deploy → Manage deployments → Edit → New version** agar perubahan aktif di URL `/exec` yang sama.

---

## 5. Arsitektur Keamanan & Session (Next.js)

### 5.1 Environment Variables (`.env.local`)

Tambahkan variabel berikut (dan masukkan juga di **Vercel Environment Variables** saat deploy):

```env
NEXT_PUBLIC_GAS_URL="https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec"
SESSION_SECRET="isi_dengan_string_acak_minimal_32_karakter"
```

### 5.2 API Routes Baru (Sisi Server)

1. **`POST /api/auth/login`**
   * Menerima `{ username, password }` dari form login.
   * Meneruskan pengecekan ke Google Apps Script (`action: 'login'`).
   * Jika sukses, membuat JWT menggunakan `jose` (`HS256`) berisi `{ username, nama, role }` dengan masa berlaku misalnya **7 hari**.
   * Menyimpan token ke **Cookie** (`session_token`) dengan opsi:
     * `httpOnly: true`
     * `sameSite: 'lax'`
     * `secure: process.env.NODE_ENV === 'production'`
     * `path: '/'`
2. **`POST /api/auth/logout`**
   * Menghapus cookie `session_token`.
3. **`GET /api/auth/me`** *(opsional)*
   * Mengembalikan data user yang sedang login untuk ditampilkan di header dashboard (`Halo, Pemilik Warung`).

### 5.3 Proteksi Halaman (`src/middleware.ts`)

* Jika user **belum login** (tidak ada cookie `session_token` atau token tidak valid/expired) dan mengakses `/` → **redirect ke `/login`**.
* Jika user **sudah login** dan mengakses `/login` → **redirect ke `/`**.
* Pastikan aset statis (`_next`, `favicon.ico`, dll.) dan endpoint `/api/auth/*` dikecualikan dari matcher middleware.

---

## 6. Spesifikasi UI Halaman Login (`/login`)

* **Layout:** Kartu terpusat di tengah layar dengan latar belakang `bg-slate-50`, senada dengan gaya *Clean Minimalist Dashboard* pada PRD v1.
* **Elemen Form:**
  * Judul/Logo aplikasi (misal: *Stok Warung*).
  * Subjudul singkat: *"Masuk dengan akun yang telah terdaftar"*.
  * Input **Username** (wajib diisi).
  * Input **Password** (wajib diisi, dilengkapi tombol ikon mata *show/hide password* dari `lucide-react`).
  * Tombol **Masuk** (menampilkan state loading *"Memeriksa..."* selama proses request ke GAS).
  * Teks info kecil di bawah tombol: *"Belum punya akun? Hubungi admin untuk pembuatan akun."* (tanpa link daftar/register).
* **Feedback Error:** Tampilkan pesan error inline berwarna merah (`bg-rose-50 text-rose-700`) atau toast `sonner` jika username/password salah.

### Penyesuaian Header Dashboard (`/`)

* Tambahkan informasi singkat user yang sedang login (misal nama user) dan tombol **Keluar (Logout)** di pojok kanan atas header.

---

## 7. Checklist Implementasi

* \[ \] Buat tab **`Users`** di Google Sheets dengan header `username | password | nama | role | status`.
* \[ \] Isi minimal 1 akun admin untuk pengujian.
* \[ \] Tambahkan handler `action: 'login'` di `gas/Code.gs` dan deploy ulang sebagai *New version*.
* \[ \] Install library `jose` (`npm install jose`).
* \[ \] Tambahkan `SESSION_SECRET` ke `.env.local` dan Environment Variables Vercel.
* \[ \] Buat helper sesi `src/lib/auth.ts` (fungsi `createSession`, `verifySession`, `getSession`).
* \[ \] Buat API Routes:
  * `src/app/api/auth/login/route.ts`
  * `src/app/api/auth/logout/route.ts`
* \[ \] Buat `src/middleware.ts` untuk proteksi rute `/` dan `/login`.
* \[ \] Buat halaman `src/app/login/page.tsx`.
* \[ \] Tambahkan tombol **Logout** & tampilan nama user di header dashboard (`src/app/page.tsx`).
* \[ \] Uji alur: akses `/` tanpa login (harus redirect ke `/login`), login dengan password salah, login dengan akun `nonaktif`, login sukses, refresh halaman, dan logout.