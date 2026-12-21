# Product Requirements Document (PRD) — CW Coffee POS & Landing Page

---
## ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)
---

### 1. Nama Projek & Problem Statement
- **Nama Aplikasi:** CW Coffee — Aplikasi Kasir Coffeeshop & Landing Page (Open 24 Jam)
- **Target Repository GitHub:** `renmen462-lgtm/cwcoffe` (Public) — akun `renmen462@gmail.com`
- **Target Domain Production:** `https://cwcoffe.vercel.app` (dicek ulang ketersediaannya via Vercel CLI saat deploy)
- **Masalah yang Diselesaikan:**
  CW Coffee beroperasi **24 jam penuh** sehingga membutuhkan sistem digital terpadu yang menggabungkan etalase landing page modern (tempat pelanggan melihat menu, merasakan atmosfer brand, dan melakukan *self-order* dari HP/PC) dengan sistem kasir POS (*Point of Sale*) serta panel admin untuk mengubah harga, gambar menu, memproses pembayaran (Tunai/QRIS/Transfer), dan memantau transaksi 24 jam secara real-time.

---

### 2. Peran Pengguna
1. **Pelanggan (Pengunjung Umum — Tanpa Login):**
   - Menjelajahi landing page CW Coffee (Hero 24 Jam, Keunggulan, *Popular Picks*, *Full Menu* beranimasi transisi per kategori, *Our Story*, *Contact & Jam Buka 24 Jam*).
   - Mencari & memfilter menu, menambahkan item ke keranjang (*Cart Drawer*), dan mengirim pesanan (*Self-Order*) untuk diproses di meja kasir.
2. **Kasir / Admin (Wajib Login Aman):**
   - **Mode Kasir POS (`/kasir`):** Menerima pesanan masuk dari pelanggan (antrean *Pending*) atau membuat pesanan langsung di meja kasir (*Walk-in*), memilih metode pembayaran (Tunai dengan hitung kembalian otomatis, QRIS, Transfer/Debit), mencetak/mengunduh struk digital berurutan (`CW-YYYYMMDD-XXX`).
   - **Dashboard Admin (`/admin`):** Mengelola seluruh katalog menu (tambah, edit nama, deskripsi, kategori, **ubah harga**, **upload/ganti gambar menu ke Supabase Storage**, toggle status *Tersedia/Habis* dan *Popular Pick*), serta melihat rekap & ekspor laporan penjualan 24 jam.

---

### 3. Arsitektur & Lingkungan Kerja
- **Mode Eksekusi:** Mode Full Otomatis oleh Antigravity (`Mode A`).
- **Framework Full-Stack:** Next.js (App Router, TypeScript, Tailwind CSS, `src/` directory).
- **Animasi & Grafis:**
  - **Canva (`canva_canva` MCP):** Pembuatan desain aset grafis utama CW Coffee (Hero banner visual, poster promo 24 jam, dan ilustrasi/foto unggulan yang diekspor resolusi tinggi ke aplikasi).
  - **UI Motion (Framer Motion + CSS Transitions):** Animasi transisi antar kategori menu (`All`, `Coffee`, `Non-Coffee`, `Cold Drinks`, `Pastry & Food`), animasi hover kartu menu, slide drawer keranjang, dan feedback mikro pada tombol.
  - **Estetika Anti-AI:** Palet *Warm Espresso & Cream* sesuai gambar referensi (`#2B1B12` Espresso Dark, `#9E6B43` Caramel Crema, `#FBF7F2` Warm Cream, `#E8DDD0` Warm Sand Border) dengan ikon vektor SVG tajam (Lucide / inline SVG seragam, bebas emoji berlebihan).
- **Database & File Storage:** **Full Supabase — Region Singapore (`ap-southeast-1`)**
  - **PostgreSQL Database:** Terhubung via `postgres` / `drizzle-orm` (skema terkelola Drizzle ORM dengan `drizzle-kit`).
  - **Supabase Storage:** Bucket publik `menu-images` di region Singapore untuk menyimpan file gambar menu yang diunggah/diubah Admin secara aman melalui backend `/api/upload`.
- **Hosting & CI/CD:** GitHub (`renmen462-lgtm/cwcoffe`) terhubung ke Vercel (`cwcoffe.vercel.app`), dengan Environment Variables tersimpan aman di `.env.local` (lokal) & Vercel Environment Variables (Production/Preview).

---

### 4. Alur Kerja Aplikasi
1. **Alur Pelanggan (Landing Page -> Self-Order):**
   - Buka `/` -> Lihat Hero CW Coffee ("Open 24 Hours") & *Popular Picks* -> Klik *Explore Our Menu* atau tab kategori (*All, Coffee, Non-Coffee, Cold Drinks, Pastry & Food*) -> Transisi animasi menampilkan daftar menu (diambil via backend API dengan pencarian, filter, & pagination) -> Klik ikon keranjang pada menu -> Atur jumlah & catatan di *Cart Drawer* -> Isi nama pelanggan & tipe layanan (Dine-In + No. Meja / Takeaway) -> Klik *Kirim Pesanan* -> Sistem membuat nomor order `CW-YYYYMMDD-XXX` berstatus `PENDING` dan menampilkan ringkasan kode antrean untuk dibayar di kasir (atau langsung bayar QRIS/Transfer sesuai konfirmasi kasir).
2. **Alur Login Admin / Kasir (`/login`):**
   - Klik menu *Kasir / Admin* -> Jika belum login, diarahkan ke `/login` -> Input email & password -> Backend memverifikasi hash `scrypt` terhadap database `admin_users` (atau kredensial admin terkonfigurasi di `.env`) -> Menerbitkan HTTP-only signed session cookie -> Masuk ke `/kasir` atau `/admin`.
3. **Alur Kasir & Menu Pembayaran (`/kasir`):**
   - Kasir melihat 2 panel responsif: daftar menu cepat + antrean *Self-Order* (`PENDING`) di kiri, dan *Bill / Panel Pembayaran* di kanan (atau tab bawah di HP).
   - Kasir klik antrean pelanggan atau pilih menu walk-in -> Pilih metode pembayaran:
     * **Tunai:** Masukkan nominal uang diterima (atau tombol cepat: *Uang Pas*, *Rp 50.000*, *Rp 100.000*), sistem menghitung **Kembalian** secara real-time (validasi tidak boleh kurang dari total).
     * **QRIS:** Tampilkan modal kode QR CW Coffee, kasir klik *Konfirmasi Pembayaran Diterima*.
     * **Transfer / Kartu Debit:** Catat referensi/konfirmasi pembayaran.
   - Klik *Selesaikan Pembayaran* -> Backend menyimpan transaksi atomik ke Supabase PostgreSQL (`PAID`), menghasilkan struk digital CW Coffee siap cetak thermal (`window.print()`) / salin ringkasan.
4. **Alur Manajemen Harga & Gambar oleh Admin (`/admin`):**
   - Admin membuka tab **Kelola Menu** -> Klik **Edit** pada menu atau **+ Tambah Menu** -> Ubah **Harga (IDR)**, nama, kategori, status *Tersedia/Habis*, *Popular Pick*, dan **Upload Gambar Baru** (file JPG/PNG/WebP dikirim ke `/api/upload` -> tersimpan ke Supabase Storage Singapore -> URL publik baru disimpan ke database).
   - Perubahan langsung membatalkan (*invalidate*) cache in-memory frontend dan menerapkan *Optimistic UI* sehingga perubahan harga & gambar tampil seketika di Landing Page dan Kasir.
   - Admin membuka tab **Laporan 24 Jam** -> Filter tanggal/shift & metode bayar -> Lihat metrik grid 2-3 kolom + tabel transaksi responsif -> Export CSV.

---

### 5. Desain Basis Data (Supabase PostgreSQL — Singapore)

1. **Tabel `menus`** (Katalog Produk CW Coffee)
   - `id`: `serial` Primary Key
   - `name`: `text` NOT NULL (contoh: `"Caffè Latte"`)
   - `slug`: `text` UNIQUE NOT NULL (contoh: `"caffe-latte"`)
   - `category`: `text` NOT NULL (`"Coffee"` | `"Non-Coffee"` | `"Cold Drinks"` | `"Pastry & Food"`)
   - `description`: `text` NOT NULL (contoh: `"Smooth espresso dengan steamed milk segar."`)
   - `price`: `integer` NOT NULL (dalam Rupiah, contoh: `28000`)
   - `image_url`: `text` NOT NULL (URL Supabase Storage atau aset lokal Canva `/images/canva/...`)
   - `is_popular`: `boolean` DEFAULT `false` NOT NULL
   - `is_available`: `boolean` DEFAULT `true` NOT NULL
   - `sort_order`: `integer` DEFAULT `0` NOT NULL
   - `created_at`: `timestamp` DEFAULT `now()` NOT NULL
   - `updated_at`: `timestamp` DEFAULT `now()` NOT NULL

2. **Tabel `orders`** (Transaksi Kasir & Self-Order)
   - `id`: `serial` Primary Key
   - `order_code`: `text` UNIQUE NOT NULL (format: `CW-YYYYMMDD-XXX`, contoh: `CW-20261221-001`)
   - `customer_name`: `text` NOT NULL (default `"Walk-in Customer"`)
   - `order_type`: `text` NOT NULL (`"Dine-In"` | `"Takeaway"`)
   - `table_number`: `text` (opsional, contoh: `"Meja 04"`)
   - `subtotal`: `integer` NOT NULL
   - `tax_amount`: `integer` DEFAULT `0` NOT NULL
   - `total_amount`: `integer` NOT NULL
   - `payment_method`: `text` NOT NULL (`"TUNAI"` | `"QRIS"` | `"TRANSFER"` | `"BELUM_BAYAR"`)
   - `cash_received`: `integer` DEFAULT `0` NOT NULL
   - `change_amount`: `integer` DEFAULT `0` NOT NULL
   - `status`: `text` NOT NULL (`"PENDING"` | `"PAID"` | `"CANCELLED"`)
   - `cashier_name`: `text` (nama admin/kasir yang memproses bayar)
   - `notes`: `text`
   - `created_at`: `timestamp` DEFAULT `now()` NOT NULL
   - `paid_at`: `timestamp`

3. **Tabel `order_items`** (Detail Item per Transaksi)
   - `id`: `serial` Primary Key
   - `order_id`: `integer` REFERENCES `orders(id)` ON DELETE CASCADE NOT NULL
   - `menu_id`: `integer` REFERENCES `menus(id)` ON DELETE SET NULL
   - `menu_name`: `text` NOT NULL (snapshot nama menu saat transaksi)
   - `unit_price`: `integer` NOT NULL (snapshot harga saat transaksi agar perubahan harga di masa depan tidak merusak laporan historis!)
   - `quantity`: `integer` NOT NULL
   - `line_total`: `integer` NOT NULL

4. **Tabel `admin_users`** (Akun Pengelola & Kasir)
   - `id`: `serial` Primary Key
   - `email`: `text` UNIQUE NOT NULL
   - `name`: `text` NOT NULL
   - `password_hash`: `text` NOT NULL (hash `scrypt` dengan salt acak)
   - `role`: `text` DEFAULT `"ADMIN"` NOT NULL
   - `created_at`: `timestamp` DEFAULT `now()` NOT NULL

5. **Tabel `store_settings`** (Pengaturan Operasional 24 Jam & Pembayaran)
   - `id`: `serial` Primary Key
   - `store_name`: `text` DEFAULT `"CW Coffee"` NOT NULL
   - `is_open_24h`: `boolean` DEFAULT `true` NOT NULL
   - `operating_hours_label`: `text` DEFAULT `"Buka 24 Jam (Senin - Minggu)"` NOT NULL
   - `qris_image_url`: `text` (gambar QRIS toko yang bisa diganti Admin)
   - `bank_info`: `text` (info rekening transfer untuk pembayaran kasir)
   - `updated_at`: `timestamp` DEFAULT `now()` NOT NULL

---

### 6. Aturan Validasi & Logika Khusus
1. **Penomoran Kode Order Anti-Tabrakan (`CW-YYYYMMDD-XXX`):**
   - Dihitung di backend menggunakan PostgreSQL transaction berdasarkan tanggal zona waktu `Asia/Jakarta` (`YYYYMMDD`), memindai urutan tertinggi (`MAX + 1`) pada `order_code` berawalan hari berjalan — bukan `COUNT(*) + 1`, sehingga aman saat ada transaksi yang dibatalkan atau di-delete.
2. **Search, Filter & Pagination Murni di Backend:**
   - Endpoint `GET /api/menus` dan `GET /api/orders` menerima query `search`, `category`/`status`/`method`, `date`, `page`, dan `limit` (SQL `ILIKE`, `eq`, `LIMIT`, `OFFSET`) sehingga frontend tidak pernah memuat seluruh tabel sekaligus saat data membesar.
3. **Client-Side In-Memory Caching & Optimistic UI:**
   - Perpindahan antar tab kategori menu atau halaman admin/kasir menyimpan cache di memori klien agar instan (0 detik loading berulang). Setiap mutasi (tambah/edit menu, proses pembayaran, ubah status order) langsung memperbarui state UI secara optimistik dan meng-invalidate cache terkait + tersedia tombol *Refresh Data*.
4. **Integritas Snapshot Harga Transaksi:**
   - Saat order dibuat, `order_items.unit_price` menyalin harga menu pada saat itu. Perubahan harga oleh Admin di tabel `menus` hanya berlaku untuk pesanan baru dan tidak mengubah riwayat omzet masa lalu.
5. **Validasi Pembayaran Kasir:**
   - Pembayaran Tunai wajib memvalidasi `cash_received >= total_amount` di frontend dan backend sebelum status diubah menjadi `PAID`.
6. **Keamanan Kredensial & Upload Gambar:**
   - Tidak ada password, `DATABASE_URL`, atau `SUPABASE_SERVICE_ROLE_KEY` di kode frontend.
   - Upload gambar dibatasi format gambar (`image/jpeg`, `image/png`, `image/webp`) dan ukuran maksimal `5 MB`, disanitasi di API route server sebelum dikirim ke Supabase Storage bucket `menu-images`.
7. **Zona Waktu & Operasional 24 Jam:**
   - Seluruh tampilan jam transaksi dan filter laporan harian memakai zona waktu `Asia/Jakarta` dengan format 24 jam (`DD/MM/YYYY HH:mm:ss`).

---

### 7. Rencana Antarmuka (Desktop & Mobile Responsif — Gaya Referensi Gambar)
1. **Halaman Utama Landing Page (`/`):**
   - **Navbar Atas Espresso (`#2B1B12`):** Logo CW Coffee + Navigasi utama (*Home, Menu, Tentang Kami, Kasir, Kontak*), ikon pencarian cepat, tombol Keranjang dengan badge jumlah item, dan tombol CTA *Order Now* (pada HP muncul menu hamburger rapi di kanan atas).
   - **Hero Section:** Foto kopi & pastry berkualitas tinggi (aset Canva), judul besar *"Good Coffee, Better Days — Open 24 Hours"*, badge status aktif *Buka 24 Jam*, dua tombol (*Explore Our Menu* & *Pesan Sekarang*).
   - **4 Pilar Keunggulan:** *Open 24 Hours*, *Freshly Brewed Beans*, *Cozy Atmosphere*, *Fast Cash & Cashless POS*.
   - **Popular Picks:** Grid responsif 4 kolom (desktop) / 2 kolom (tablet/HP) dengan harga IDR & tombol keranjang instan.
   - **Full Menu Interaktif (`#menu`):** Tab kategori (*All, Coffee, Non-Coffee, Cold Drinks, Pastry & Food*) + Search bar dengan **animasi transisi halus** saat filter berubah + tombol *Muat Lebih Banyak* (pagination backend).
   - **Our Story & Contact 24 Jam + Footer:** Bagian cerita brand CW Coffee, informasi lokasi & jam buka *Open 24 Hours*, serta form pesan/newsletter.
   - **Cart Drawer (Slide-Over):** Daftar pesanan pelanggan, kontrol +/- jumlah, input Nama & Dine-In/Takeaway/Meja, dan tombol *Kirim Pesanan ke Kasir*.
2. **Halaman Login Admin & Kasir (`/login`):**
   - Kartu login minimalis berkelas *Warm Espresso*, form email & password dengan indikator loading anti-deadlock.
3. **Halaman Menu Pembayaran / Kasir POS (`/kasir`):**
   - Terbagi 2 area responsif:
     * **Area Kiri:** Tab *Antrean Self-Order (Pending)* & *Katalog Menu Cepat* (dengan filter kategori beranimasi transisi + pencarian backend).
     * **Area Kanan:** Panel Bill Aktif, ringkasan item, pilihan Metode Bayar (**Tunai**, **QRIS**, **Transfer/Debit**), input uang tunai + nominal cepat + kalkulasi **Kembalian**, tombol *Bayar & Cetak Struk*.
   - **Modal Struk Digital CW Coffee:** Preview struk siap cetak (`@media print` thermal 58mm/80mm) & tombol salin ringkasan.
4. **Halaman Dashboard Admin (`/admin`):**
   - **Grid Metrik 3 Kolom (Anti-Tumpuk Vertikal):** Omzet 24 Jam, Total Transaksi, Menu Aktif / Pesanan Pending.
   - **Tab Kelola Menu:** Tabel responsif dengan baris rapi (anti-ellipsis memotong harga/nama), tombol *+ Tambah Menu*, modal Edit Harga & Upload Gambar ke Supabase Storage (dengan preview instan) + kontrol Pengaturan QRIS & Rekening Toko.
   - **Tab Laporan Transaksi 24 Jam:** Filter tanggal, metode bayar, & search transaksi via backend + tombol Export CSV.

---

### 8. Kriteria Pengujian
- [ ] Landing page tampil responsif di HP dan Desktop dengan palet *Warm Espresso & Cream* dan aset grafis Canva tanpa data dummy hardcoded (100% dari database).
- [ ] Setiap perpindahan kategori menu menjalankan animasi transisi yang halus tanpa reload halaman dan memanfaatkan cache memori.
- [ ] Pelanggan dapat menambah menu ke keranjang dan mengirim *Self-Order* dengan kode berurutan `CW-YYYYMMDD-XXX` ke Supabase PostgreSQL (region Singapore).
- [ ] Halaman `/admin` dan `/kasir` terlindungi login admin; login gagal tidak membuat tombol macet dan menampilkan toast pesan jelas.
- [ ] Admin berhasil mengubah harga menu serta mengunggah/mengganti gambar menu ke Supabase Storage, dan perubahan langsung muncul di Landing Page & Kasir.
- [ ] Kasir dapat memproses pembayaran Tunai (dengan hitung kembalian akurat), QRIS, dan Transfer, serta mencetak struk digital dengan waktu 24 jam `Asia/Jakarta`.
- [ ] `npm run build` lulus tanpa error TypeScript/ESLint dan live di `https://cwcoffe.vercel.app` (atau subdomain bersih pilihan pengguna).

---
## ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)
---

### Status Arsitektur & Lingkungan Aktif
- **Status Fase:** Revisi v3.7 selesai diterapkan — Optimasi **Open Graph WhatsApp (`public/images/brand/og-cw-coffee.jpg` `800x800` JPEG `43,9 KB`)**, penambahan **`robots.ts` (`Allow: /`)**, sinkronisasi `description` = `og:description`, serta `og:image:secure_url` di `src/app/layout.tsx` bersama icon biru (`cw-logo.png`, `icon.png`, `apple-icon.png`, `favicon.ico`).
- **Akun GitHub Aktif:** `renmen462-lgtm` (`renmen462@gmail.com`), repo `cwcoffe` (`Public`).
- **Database, Storage & Edge Functions Aktif:**
  - Full Supabase `cw-coffee` (`fmdkhqbzmdfupvhtlvfp`) di **Region Singapore (`ap-southeast-1`)**.
  - Edge Function `manage-admin-users` (`ACTIVE`, `verify_jwt: true`) untuk CRUD akun `super_admin`, `admin`, dan `kasir`.
  - **Supabase Realtime** aktif pada `public.orders` untuk bel notifikasi order masuk real-time di `/kasir`.
- **Role & Autentikasi:**
  - Mendukung login memakai **username singkat** (contoh: `admin` otomatis dipetakan ke `admin@cwcoffee.id` lewat `resolveStaffLoginEmail`) maupun **email lengkap** di `/login` dan modal pembuatan akun Admin.
  - `super_admin` (`admin` / `admin@cwcoffee.id`): Hak penuh atas semua modul, termasuk manajemen akun staf/admin (dengan pengaman minimal 1 Super Admin aktif) dan hapus transaksi.
  - `admin`: Hak penuh menu, varian, stok, QR Meja, analitik 24 jam, Landing Page CMS, promo, laporan, inbox, kasir, dan layar dapur.
  - `kasir`: Akses `/kasir` & `/dapur` (pembayaran Tunai/QRIS/Transfer, antrean bayar, monitor dapur barista, dan buka/tutup shift 24 jam).
- **Desain Grafis, Performa & Sound:**
  - Aset Canva kategori menu (`DAHeVACA7t4`: `cat-all.webp`, `cat-coffee.webp`, `cat-noncoffee.webp`, `cat-cold.webp`, `cat-pastry.webp`) + Navy-Gold Hero (`DAHeVAJ4L6k`: `hero-navy.webp`) + Tunjangan Produktif (`DAHeVJ_dCCM`), semuanya dikompresi WebP teroptimasi (`33` aset total `1.79 MB`).
  - **CW Rotary Flavor Wheel (`src/components/MenuWheelSwitcher.tsx`):** Pemilih kategori menu interaktif berputar 360° dengan *shortest-path spring physics*, *counter-rotation* label & medallion foto produk resmi CW Coffee + hub tengah logo `cw-logo.png` berbingkai dial kompas SVG emas, mode lengkung responsif di HP (*Curved Wheel Dock*), kontrol Putar Kiri/Kanan, dan animasi kartu menu terarah sesuai arah putar roda.
  - **Hero Banner Clean Modern & Typing Effect (`src/components/HeroTypingText.tsx`):** Desain Hero bergaya clean modern dengan pendar cahaya radial halus di pojok kanan atas, efek ketik JavaScript otomatis bergantian antar beberapa judul fitur CW Coffee (*Better Productivity*, *Open 24 Hours Non-Stop*, *Scan QR Meja & Pesan Instan*, *Tunjangan Produktif 12K*, *Kasir POS & Barista Live*), kursor ketik berkedip emas (`cw-caret-blink`), serta daftar kalimat yang dapat diedit Admin dari tab Editor Landing Page (`landing_config.hero_typing_phrases`).
  - Region Vercel dipin ke Singapore (`sin1` via `vercel.json`) sejajar dengan Supabase `ap-southeast-1`, dipadukan dengan `src/lib/cache.ts` (`unstable_cache` + `revalidateTag` dengan `{ expire: 0 }`), `Cache-Control` HTTP header, `loading.tsx` skeletons di `/`, `/admin`, `/kasir`, fast-path `proxy.ts` tanpa network auth pada rute publik tanpa cookie, RPC `public.get_admin_dashboard_summary()`, pagination 10/halaman di Admin + 8/halaman & Load More di Landing, background prefetch, dan on-demand lazy tab fetching di `/admin`.
  - `src/lib/sound.ts` (Web Audio API Synthesizer: *click*, *cart*, *success*, *alert*, *error* dengan toggle Mute/Unmute).
- **Google Drive `lh3` Media & Keamanan Gambar:** `src/lib/image-url.ts` (`extractGoogleDriveFileId`, `normalizeProductImageUrl`) otomatis mengonversi link Google Drive (`file/d/...`, `open?id=`, `uc?id=`, `thumbnail?id=`) menjadi CDN `https://lh3.googleusercontent.com/d/<ID>=w1200`, dinormalisasi pula di server (`POST/PATCH /api/menus`, `PATCH /api/settings`, `POST /api/finance`), dilengkapi `referrerPolicy="no-referrer"` lintas komponen & preview modal dengan deteksi error izin akses Drive.
- **Target Deploy:** Vercel (`https://cwcoffe.vercel.app`).

### Skema Kolom Database Terkini yang Sedang Berjalan
- **`public.menus`**: `id`, `name`, `slug`, `category` (`Coffee | Non-Coffee | Cold Drinks | Pastry & Food | Eatery & Food`), `description`, `price`, `image_url`, `is_popular`, `is_available`, `sort_order`, `variants` (`jsonb`: `{name, price_delta}[]`), `addons` (`jsonb`: `{name, price}[]`), `stock_qty` (`integer nullable`, `null` = Unlimited), `created_at`, `updated_at`.
- **`public.orders`**: `id`, `order_code`, `customer_name`, `order_type`, `table_number`, `subtotal`, `discount_amount`, `promo_code`, `tax_amount`, `total_amount`, `payment_method`, `cash_received`, `change_amount`, `status` (`PENDING | PAID | CANCELLED`), `prep_status` (`QUEUED | PREPARING | READY`), `cashier_name`, `notes`, `created_at`, `paid_at`.
- **`public.order_items`**: `id`, `order_id`, `menu_id`, `menu_name`, `variant_label`, `unit_price`, `quantity`, `line_total`.
- **`public.finance_entries`**: `id`, `entry_code` (`FIN-YYYYMMDD-XXX`), `entry_type` (`INCOME | EXPENSE`), `category`, `title`, `amount` (`> 0`), `payment_method` (`TUNAI | QRIS | TRANSFER`), `entry_date` (`date` WIB), `receipt_url`, `notes`, `created_by`, `created_at` — **RLS strictly locked to `public.is_cw_admin()`**.
- **`public.store_settings`**: `id=1`, `store_name`, `tagline`, `is_open_24h`, `operating_hours_label`, `address`, `phone`, `email`, `qris_image_url`, `bank_info`, `landing_config` (JSONB CMS), `updated_at`.
- **`public.promos`**: `id`, `code`, `description`, `discount_type` (`PERCENT | FIXED`), `discount_value`, `min_order`, `is_active`, `created_at`.
- **`public.cashier_shifts`**: `id`, `cashier_id`, `cashier_name`, `shift_label`, `opening_cash`, `closing_cash`, `expected_cash`, `cash_variance`, `total_tunai`, `total_qris`, `total_transfer`, `orders_count`, `notes`, `status` (`OPEN | CLOSED`), `opened_at`, `closed_at`.
- **`public.contact_messages`**: `id`, `name`, `email`, `message`, `kind` (`contact | club`), `created_at`.
- **Storage Bucket**: `menu-images` (public read, admin-only upload/update/delete).

### Logika Bisnis & Formula Hitung yang Berlaku Saat Ini
- Penomoran order & catatan keuangan: `CW-YYYYMMDD-XXX` dihitung oleh `private.next_cw_order_code()` dan `FIN-YYYYMMDD-XXX` oleh `private.next_cw_finance_code(p_entry_date)` memakai `pg_advisory_xact_lock` di zona waktu `Asia/Jakarta`; pencatatan keuangan lewat RPC `public.create_cw_finance_entry(...)`.
- Integritas harga, varian & stok: `public.create_cw_order` & `public.create_and_pay_cw_order` mengunci baris `menus` berurutan (`FOR UPDATE`), memvalidasi `stock_qty` (auto-set `is_available = false` saat `0`), memverifikasi `variant_name` & `addon_names` dari tabel `menus` (bukan harga dari browser), menghitung `discount_amount` dari `public.promos`, dan mengembalikan stok via `public.cancel_cw_order` saat order `PENDING` dibatalkan.
- Formula Arus Kas Keuangan (Anti-Double-Counting): `Total Uang Masuk = Omzet Penjualan POS (orders PAID) + Uang Masuk Non-POS (finance_entries INCOME)`; `Total Uang Keluar = Pengeluaran Operasional (finance_entries EXPENSE)`; `Arus Kas Bersih = Total Uang Masuk - Total Uang Keluar`.
- Analitik & ringkasan dashboard: `public.get_admin_dashboard_summary()` (KPI dashboard) dan `public.get_cw_comprehensive_analytics(p_days)` (mengembalikan `totals`, `dailySeries`, `hourly` 00–23 WIB, `topMenus` Top 8, `paymentMethods`, `customerMetrics` incl. Dine-In/Takeaway/QR & Top Pelanggan, dan `financeBreakdown` per kategori) diproses penuh di PostgreSQL.
- Kalkulasi tunai kasir & shift 24 jam: `change_amount = cash_received - total_amount`; `expected_cash = opening_cash + total_tunai`; `cash_variance = closing_cash - expected_cash`.

### Log Pembaruan Resmi
- `2026-12-21`: Inisialisasi `ZettBOT.md` & `prd.md`, setup Supabase Singapore (`fmdkhqbzmdfupvhtlvfp`), deploy awal ke `https://cwcoffe.vercel.app`.
- `2026-12-21 (Revisi UI Brand Resmi)`: Penyesuaian ke identitas resmi **CW Coffee & Eatery** (Navy-Gold), foto outlet & produk asli, serta 6 menu *Tunjangan Produktif*.
- `2026-12-21 (Revisi v2.0 Full Control)`: Penambahan manajemen tambah/kurang/urut/duplikat menu, animasi switch kategori Canva Konsep A + Web Audio sound effect, Landing Page CMS Editor, manajemen login & role Admin/Kasir via Edge Function `manage-admin-users`, Realtime bell POS, Shift 24 Jam, Promo/Voucher, Order Tracker, & Inbox Reservasi.
- `2026-12-21 (Revisi v2.1 Performance & Caching)`: Konversi 27 aset Canva/Menu ke WebP hemat 94,5% (`27.97 MB -> 1.53 MB`), pin Vercel region `sin1`, implementasi `unstable_cache` + `revalidateTag` (`cw-menus`, `cw-settings`, `cw-promos`), `loading.tsx` route skeletons, skip auth network di `proxy.ts` publik tanpa cookie, RPC `get_admin_dashboard_summary()`, pagination 10/halaman Admin & 8/halaman Landing + Load More + background prefetch + lazy-load tab Admin.
- `2026-12-21 (Revisi v3.0 — 5 Fitur Operasional Lengkap)`: Implementasi QR Code Meja otomatis (`/?table=...` + generator SVG cetak Admin), Varian & Addon per item (validasi server + stok atomik `stock_qty` & `cancel_cw_order`), Layar Monitor Dapur / Barista (`/dapur` real-time + live timer), dan Analitik Jam Sibuk 24 Jam + Top Menu + Cetak Laporan PDF (`/api/analytics` & `get_cw_sales_analytics`).
- `2026-12-21 (Revisi v3.1 — CW Rotary Flavor Wheel)`: Upgrade pemilih kategori menu Landing Page menjadi Roda Kategori 360° interaktif (`MenuWheelSwitcher.tsx`) dengan bingkai kompas SVG Navy-Gold, medallion foto produk & logo resmi CW Coffee (*fallback setelah Nano Banana HTTP 429 quota limit*), counter-rotation animasi spring, dock lengkung responsif di HP, dan animasi grid terarah.
- `2026-12-21 (Revisi v3.2 — Hero Banner Typing Text Effect)`: Redesign Hero Landing Page bergaya clean modern dengan pendar cahaya radial di pojok kanan atas, komponen typing text effect otomatis bergantian (`HeroTypingText.tsx`), kursor berkedip (`cw-caret-blink`), serta integrasi CMS `landing_config.hero_typing_phrases` di Editor Landing Page Admin.
- `2026-12-21 (Revisi v3.3 — Username Login & Pembaruan Kredensial Uji Coba)`: Dukungan input username singkat (`admin` -> `admin@cwcoffee.id`) atau email di `/login` & modal akun `/admin` (`src/lib/auth-identifier.ts`), serta pembaruan kredensial uji coba `admin` / `admin123` sesuai konfirmasi pemilik.
- `2026-12-21 (Revisi v3.4 — Catatan Keuangan, 4 Grafik Lengkap & Link Google Drive lh3)`: Pembuatan tabel & RLS Admin `public.finance_entries` (`FIN-YYYYMMDD-XXX`), API `/api/finance` & tab **Keuangan** (`AdminFinancePanel.tsx`) untuk Uang Masuk & Uang Keluar lengkap dengan Export CSV, upgrade RPC `get_cw_comprehensive_analytics` & `AdminAnalyticsPanel.tsx` untuk menampilkan 4 grafik lengkap (Keuangan, Pelanggan, Menu Best Seller, Catatan Keuangan), serta auto-konverter URL Google Drive ke `https://lh3.googleusercontent.com/d/<ID>=w1200` (`src/lib/image-url.ts`), whitelist `remotePatterns`, preview + peringatan akses Drive di Admin, dan `referrerPolicy="no-referrer"` lintas gambar aplikasi.
- `2026-12-21 (Revisi v3.5 — Perombakan Tata Letak Panel Admin Profesional)`: Mengubah navigasi `/admin` dari strip horizontal overflow menjadi **Fixed Sidebar Kiri (3 grup modul)** + **Mobile Slide-Over Drawer**, merapikan top workspace header, memusatkan 3 KPI operasional di tab utama agar bebas penumpukan KPI di **Keuangan** & **Grafik & Analitik**, menghapus bug duplikat pagination menu dari tab `Login & Akun Admin`, menyeragamkan bingkai & `thead` tabel (`AdminClient.tsx`, `AdminFinancePanel.tsx`, `AdminAnalyticsPanel.tsx`, `AdminQrTablesPanel.tsx`), membagi `Editor Landing Page` ke 3 sub-tab ringkas, dan menambahkan preview QRIS + input Drive `lh3` pada Pengaturan Toko.
- `2026-12-21 (Revisi v3.6 — Icon Logo Biru & Preview Link WhatsApp)`: Mengganti `favicon.ico` bawaan Next.js serta menambah `icon.png` (`512x512`) dan `apple-icon.png` (`180x180`) menggunakan logo biru resmi CW Coffee (`#0A2260`), menyelaraskan `public/images/brand/cw-logo.png` (`400x400`), membuat banner Open Graph `public/images/brand/og-cw-coffee.png` (`1200x630` PNG tanpa seam), serta menambahkan `metadataBase`, `icons`, `openGraph`, dan `twitter` di `src/app/layout.tsx` agar link `https://cwcoffe.vercel.app/` menampilkan logo biru saat dikirim lewat WhatsApp.
- `2026-12-21 (Revisi v3.7 — Optimasi JPEG 800x800 & Crawler WhatsApp)`: Mengonversi `og:image` menjadi `public/images/brand/og-cw-coffee.jpg` (`800x800` persegi, JPEG `43,9 KB`), menambahkan `src/app/robots.ts` (`Allow: /`), menyamakan teks `description` dan `og:description`, serta menambahkan `og:image:secure_url` di `src/app/layout.tsx` agar pratinjau WhatsApp cepat terunduh dan kompatibel lintas client.
