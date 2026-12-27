# Product Requirements Document (PRD)

## Aplikasi Web CRUD Pencatatan Stok Barang (Google Sheets + Google Apps Script)

**Versi:** 1.0 (MVP)\
**Tanggal:** 27 Desember 2026\
**Status:** Siap Dikembangkan

---

## 1. Ringkasan Proyek & Tujuan

Membangun aplikasi web manajemen stok barang jualan yang ringan, cepat, dan responsif (nyaman digunakan di desktop maupun HP) dengan **Google Sheets** sebagai database utama melalui perantara **Google Apps Script (GAS)** Web App (`doGet` & `doPost`).

### Tujuan Utama (MVP):

1. Memungkinkan pemilik usaha/admin melihat ketersediaan stok barang secara real-time.
2. Memudahkan proses tambah barang baru, edit data/harga, update stok cepat (`+`/`-`), dan hapus barang.
3. Menyajikan antarmuka yang jauh lebih rapi dan minim _human error_ dibandingkan mengedit langsung di Google Sheets.

---

## 2. Tech Stack & Library yang Digunakan

### 2.1 Core Stack

- **Framework:** Next.js 14/15 (App Router) atau Vite + React _(direkomendasikan Next.js untuk kemudahan deploy ke Vercel dan manajemen `.env`)_.
- **Bahasa:** TypeScript (untuk keamanan tipe data barang & response API).
- **Styling:** Tailwind CSS.

### 2.2 Library UI & Pendukung (Wajib / Direkomendasikan)

Jalankan perintah berikut di terminal setelah project Next.js diinisialisasi:

```bash
# Ikon modern & ringan
npm install lucide-react

# Notifikasi toast yang rapi (sukses/gagal CRUD)
npm install sonner

# Validasi form & pengelolaan state form
npm install react-hook-form zod @hookform/resolvers

# Utilitas penggabungan class Tailwind
npm install clsx tailwind-merge
```

_(Opsional jika ingin komponen modal/dialog aksesibel siap pakai)_:

```bash
# Jika menggunakan shadcn/ui
npx shadcn@latest init
npx shadcn@latest add button input table dialog badge label select
```

---

## 3. Arsitektur Data & Kontrak API (Google Apps Script)

### 3.1 Environment Variable

Buat file `.env.local` di root project:

```env
NEXT_PUBLIC_GAS_URL="https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec"
```

### 3.2 Struktur Data (`Barang`)

Sesuai dengan header tab `Master_Barang` di Google Sheets:

| Field         | Tipe Data | Keterangan                                            |
| :------------ | :-------- | :---------------------------------------------------- |
| `id`          | `string`  | Primary key unik (auto-generate `BRG-<timestamp>`)    |
| `nama_barang` | `string`  | Wajib diisi                                           |
| `kategori`    | `string`  | Contoh: Sembako, Minuman, ATK, Lainnya                |
| `stok`        | `number`  | Jumlah stok tersedia (minimal `0`)                    |
| `satuan`      | `string`  | Contoh: `pcs`, `kg`, `sak`, `dus`, `botol`            |
| `harga_beli`  | `number`  | Harga modal (opsional / default `0`)                  |
| `harga_jual`  | `number`  | Harga jual ke pembeli                                 |
| `updated_at`  | `string`  | Format `yyyy-MM-dd HH:mm:ss` (WIB), otomatis dari GAS |

### 3.3 Endpoint & Penanganan CORS

- **GET (Read All):** `GET ${NEXT_PUBLIC_GAS_URL}`
- **GET (Read One):** `GET ${NEXT_PUBLIC_GAS_URL}?id=BRG-...`
- **POST (Create / Update / Delete):** `POST ${NEXT_PUBLIC_GAS_URL}`
  - **Header Wajib:** `Content-Type: text/plain;charset=utf-8` _(penting agar browser tidak mengirim preflight `OPTIONS` yang ditolak oleh Google Apps Script)._
  - **Body:** `JSON.stringify({ action: 'create' | 'update' | 'delete', ...payload })`

---

## 4. Spesifikasi Fitur (Functional Requirements)

### 4.1 Dashboard Ringkas (Summary Cards)

Tampil di bagian atas halaman untuk ringkasan cepat:

- **Total Jenis Barang:** Jumlah total item di `Master_Barang`.
- **Stok Menipis:** Jumlah item dengan `stok > 0 && stok <= 5`.
- **Stok Habis:** Jumlah item dengan `stok === 0`.
- **Estimasi Nilai Stok (Opsional):** Total `stok * harga_jual`.

### 4.2 Daftar Stok Barang (Read, Search & Filter)

- **Search Bar:** Pencarian real-time berdasarkan `nama_barang` atau `id`.
- **Filter Kategori:** Dropdown untuk menyaring barang berdasarkan kategori unik yang ada.
- **Filter Status Stok:** Chip/dropdown untuk _Semua_, _Tersedia_, _Menipis_, _Habis_.
- **Tabel Data (Desktop) / Card List (Mobile):**
  - Menampilkan: Nama & ID, Kategori, Stok (dengan tombol cepat `-` / `+`), Satuan, Harga Beli, Harga Jual (format Rupiah `Rp`), Badge Status, Terakhir Diubah, dan Aksi (Edit / Hapus).
- **Logika Badge Status Otomatis:**
  - `stok === 0` → **Habis** (Merah)
  - `stok <= 5` → **Menipis** (Kuning/Amber)
  - `stok > 5` → **Tersedia** (Hijau)
- **Tombol Refresh:** Untuk menarik ulang data terbaru dari Spreadsheet jika ada perubahan manual di Sheets.

### 4.3 Tambah & Edit Barang (Create & Update)

- Menggunakan **Modal Dialog** yang sama (`BarangFormModal`) untuk mode _Tambah_ maupun _Edit_.
- Validasi form menggunakan `zod`:
  - `nama_barang`: Wajib, minimal 2 karakter.
  - `stok`, `harga_beli`, `harga_jual`: Harus angka $\ge 0$.
  - `satuan`: Default `'pcs'`.
- Tombol submit menampilkan _loading spinner_ (`Menyimpan...`) dan dinonaktifkan selama request ke GAS berlangsung (\~1–2 detik).

### 4.4 Quick Update Stok (`+` / `-`)

- Tombol `+` dan `-` langsung di samping angka stok pada tabel untuk mempercepat penyesuaian stok tanpa membuka modal edit.
- Mencegah nilai stok menjadi negatif (`< 0`).

### 4.5 Hapus Barang (Delete)

- Klik ikon hapus memunculkan **Dialog Konfirmasi** (_"Yakin ingin menghapus \[Nama Barang\]?"_).
- Setelah berhasil, tampilkan notifikasi toast _"Barang berhasil dihapus"_ dan perbarui tampilan tabel.

---

## 5. Panduan Styling & UI/UX

- **Tema & Nuansa:** _Clean Minimalist Dashboard_ (latar belakang abu-abu sangat terang `bg-slate-50`, permukaan kartu/tabel putih `bg-white` dengan border halus `border-slate-200`).
- **Palet Warna:**
  - **Primary Action:** Slate/Indigo (`bg-indigo-600 hover:bg-indigo-700 text-white`).
  - **Status Tersedia:** `bg-emerald-50 text-emerald-700 border-emerald-200`.
  - **Status Menipis:** `bg-amber-50 text-amber-700 border-amber-200`.
  - **Status Habis / Destructive:** `bg-rose-50 text-rose-700 border-rose-200`.
- **Tipografi:** Font sans-serif default (`Inter` atau `Geist`). Gunakan kelas `tabular-nums` pada kolom **Stok**, **Harga Beli**, dan **Harga Jual** agar angka sejajar rapi.
- **Responsivitas:**
  - Desktop ($\ge 768px$): Tampilan tabel penuh.
  - Mobile ($< 768px$): Baris tabel berubah menjadi tumpukan kartu (_card layout_) agar tidak perlu scroll horizontal.
- **UX State:**
  - Sediakan _skeleton loading_ atau indikator loading yang jelas saat pertama kali mengambil data.
  - Sediakan _empty state_ yang ramah jika data masih kosong atau hasil pencarian tidak ditemukan.

---

## 6. Rekomendasi Struktur Folder (Next.js App Router)

```text
src/
├── app/
│   ├── layout.tsx          # Root layout + <Toaster /> dari sonner
│   ├── page.tsx            # Halaman utama Dashboard Stok Barang
│   └── globals.css         # Konfigurasi Tailwind
├── components/
│   ├── SummaryCards.tsx    # 3-4 kartu ringkasan stok
│   ├── BarangTable.tsx     # Tabel desktop & card mobile + search/filter
│   ├── BarangFormModal.tsx # Modal tambah & edit barang (React Hook Form + Zod)
│   └── DeleteDialog.tsx    # Modal konfirmasi hapus
├── lib/
│   ├── api.ts              # Helper fetch ke Google Apps Script (CRUD)
│   ├── format.ts           # Helper formatRupiah() & getStatusStok()
│   └── utils.ts            # Helper cn() (clsx + tailwind-merge)
└── types/
    └── barang.ts           # Interface TypeScript Barang & ApiResponse
```

---

## 7. Checklist Pengembangan & Deployment

- \[ \] Inisialisasi project Next.js + Tailwind CSS + install library pendukung.
- \[ \] Tambahkan `NEXT_PUBLIC_GAS_URL` ke `.env.local`.
- \[ \] Buat tipe data `src/types/barang.ts` dan helper `src/lib/api.ts`.
- \[ \] Bangun UI Dashboard (`SummaryCards`, `BarangTable`, `BarangFormModal`, `DeleteDialog`).
- \[ \] Uji semua alur CRUD (Create, Read, Update, Quick +/-, Delete) dan cek perubahan langsung di Google Sheets.
- \[ \] Uji tampilan di ukuran layar HP (_mobile responsive_).
- \[ \] Push ke GitHub, deploy ke Vercel, dan pastikan `NEXT_PUBLIC_GAS_URL` ditambahkan di Environment Variables Vercel.
