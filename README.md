<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark) and (prefers-reduced-motion: reduce)" srcset="docs/assets/readme/hero-dark.svg">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/readme/hero-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/hero-dark.gif">
  <img src="docs/assets/readme/hero-light.gif" width="100%" alt="RiasKu — Platform E-Commerce Kosmetik &amp; Layanan Tata Rias Surabaya (Vue 3.5 PWA + Laravel 13 REST API)">
</picture>

<br/><br/>

[![Live Website](https://img.shields.io/badge/LIVE-riasku.web.id-7a2e4d?style=for-the-badge)](https://riasku.web.id)
[![Release](https://img.shields.io/badge/Release-v1.0.1-9c4a63?style=for-the-badge)](https://github.com/zeovarince/RiasKu/releases)
[![Laravel](https://img.shields.io/badge/Laravel-13.17-FF2D20?style=for-the-badge&logo=laravel&logoColor=white)](backend-api/composer.json)
[![Vue.js](https://img.shields.io/badge/Vue-3.5_PWA-4FC08D?style=for-the-badge&logo=vuedotjs&logoColor=white)](frontend/package.json)
[![Pest Tests](https://img.shields.io/badge/Pest_Tests-166_Passed-2f7a55?style=for-the-badge&logo=php&logoColor=white)](backend-api/tests)
[![Lighthouse PWA](https://img.shields.io/badge/Lighthouse_Mobile-94%20|%20100%20|%20100%20|%20100-6c3346?style=for-the-badge&logo=lighthouse&logoColor=white)](frontend/public/manifest.webmanifest)

<br/>

[**🌐 Live Website (riasku.web.id)**](https://riasku.web.id) &bull;
[Ekosistem 3D](#-ekosistem-3d-riasku) &bull;
[Fitur Utama](#-fitur-utama) &bull;
[Arsitektur](#-arsitektur--aliran-data) &bull;
[Quick Start](#-quick-start) &bull;
[Dokumentasi Sprint](#-dokumentasi--indeks-sprint-ppl) &bull;
[Tim Pengembang](#-tim-pengembang)

</div>

---

**RiasKu** adalah platform e-commerce kosmetik dan layanan tata rias Surabaya berbasis **Monorepo** yang memisahkan frontend **Vue 3.5 + Vite 8 (Mobile-First PWA)** dan backend **Laravel 13 REST API** dalam satu repositori. Seluruh alur belanja dan operasional toko berjalan *end-to-end* terhadap API dan database relasional nyata—mulai dari etalase katalog WebP, keranjang sinkronisasi dua arah, ongkir otomatis 85 zona, pembayaran **Midtrans Core API** & **COD khusus Kota Surabaya**, **Pre-Order 1–6 hari**, **Asisten AI multi-sesi**, hingga panel admin dengan **scan barcode BPOM 2D/EAN-13**.

> [!TIP]
> **Website Sudah Live:** RiasKu aktif di produksi dan dapat langsung diakses melalui [**https://riasku.web.id**](https://riasku.web.id).
>
> **Status Proyek (`Release v1.0.1`):** Seluruh modul Sprint 2–5 telah terintegrasi penuh ke `main` dengan **20 migrasi database**, **24 API controller**, **25 halaman Vue**, **166 automated Pest tests**, dan **0 error/warning** pada *production build*. Untuk panduan penguji QA & sinkronisasi lokal, buka [`docs/PANDUAN-SPRINT-PPL.md`](docs/PANDUAN-SPRINT-PPL.md).

---

## ✨ Ekosistem 3D RiasKu

<div align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/readme/studio-3d-showcase.svg">
    <img src="docs/assets/readme/studio-3d-showcase.gif" width="100%" alt="Tampilan 3D isometrik ekosistem RiasKu: Storefront Mobile PWA, katalog produk HD, Midtrans &amp; COD Surabaya, Asisten AI, dan scan barcode BPOM admin">
  </picture>
</div>

---

## 🛍️ Fitur Utama

### Sisi Pelanggan & Mobile-First PWA

| Modul | Kemampuan Terverifikasi di Kode |
| :--- | :--- |
| **Katalog & Detail Produk** | 10 produk berfoto HD (`.webp` + fallback `.jpg`), filter kategori (`id`/`slug`), pencarian real-time, sorting harga/rating, paginasi server, pemilih varian/shade, serta label stok 3 status (*Tersedia*, *Pre-Order 1–6 Hari*, *Stok Habis*). |
| **Keranjang & Checkout Server-Side** | Sinkronisasi dua arah Pinia + API (`/api/cart*`), kalkulasi harga di server, *atomic stock lock*, serta estimasi ongkir otomatis JNE & J&T untuk **85 zona / 340 tarif**. |
| **Pembayaran Midtrans & COD Surabaya** | Midtrans Core API (**QRIS**, **VA BCA/BNI/BRI**, **Mandiri Bill**, **GoPay/ShopeePay/DANA**) dengan verifikasi webhook **SHA-512** & auto-polling, plus validasi ketat **COD khusus Kota Surabaya** (frontend & backend `422`). |
| **Pelacakan Pesanan & Ulasan** | Cek status pesanan publik berbasis kode `RSK-*`, stepper progres, nomor resi siap salin, timeline log, serta rating & ulasan pembeli terverifikasi. |
| **Asisten AI & Konsultasi Rias** | Chat AI multi-sesi dengan **3-LLM failover**, grounding langsung ke data katalog & pesanan nyata, input suara (`Speech-to-Text id-ID`), serta formulir konsultasi rias & tombol WhatsApp toko dinamis. |
| **Pengalaman Mobile & PWA** | Header HP `56 px`, bottom tab bar 5 menu, grid katalog 2 kolom di layar pertama, sticky buy/checkout bar, `manifest.webmanifest`, `sw.js` aman (tanpa cache endpoint privat/auth/pembayaran), dan halaman `offline.html`. |

### Sisi Panel Admin & Operasional Toko

| Modul | Kemampuan Terverifikasi di Kode |
| :--- | :--- |
| **Dashboard KPI Live API** | Grafik pendapatan, distribusi kategori, ringkasan KPI harian, dan daftar pesanan terbaru langsung dari `GET /api/admin/dashboard`. |
| **Katalog, Scan Barcode & Auto-SKU** | CRUD kategori & produk multi-varian/foto, validasi margin modal–eceran, **Scan Barcode Kamera / Upload Foto / USB-Bluetooth HID** (`barcode-detector`), deteksi otomatis **BPOM 2D & EAN-13** (lookup lokal + Open Beauty Facts), dan generator SKU `RSK-XXXX-01`. |
| **Manajemen Pesanan & COD** | State machine transisi status pesanan, input resi & kurir anti-duplikasi, serta konfirmasi pelunasan COD oleh admin. |
| **Inventaris, Best Seller & Keuangan** | Pencatatan barang masuk (*restock*) dengan peringatan stok minimum, scoring otomatis produk *Best Seller*, rekap keuangan bulanan (omzet, modal, estimasi laba), moderasi ulasan, dan pengaturan profil/WhatsApp toko. |

---

<div align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/readme/divider-wave.svg">
    <img src="docs/assets/readme/divider-wave.gif" width="100%" alt="Pemisah gelombang sutra RiasKu">
  </picture>
</div>

## 🏗️ Arsitektur & Aliran Data

<div align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/readme/architecture-3d-flow.svg">
    <img src="docs/assets/readme/architecture-3d-flow.gif" width="100%" alt="Diagram arsitektur 3D monorepo RiasKu: Vue 3.5 PWA dan Panel Admin terhubung ke Laravel 13 Sanctum REST API, PostgreSQL/MySQL, Midtrans Core API, Asisten AI, Google OAuth, dan Barcode BPOM">
  </picture>
</div>

<details>
<summary><strong>Lihat Diagram Arsitektur Interaktif (Mermaid) &amp; Struktur Monorepo</strong></summary>

```mermaid
flowchart LR
    subgraph Client["Frontend — Vue 3.5 + Vite 8 + Pinia 4 (PWA)"]
        direction TB
        C1["Storefront Pelanggan<br/>Katalog · Cart · Checkout · Cek Resi · AI"]
        C2["Panel Admin<br/>Dashboard · Barcode BPOM · Pesanan · Rekap"]
        SW["Manual Service Worker<br/>Cache Shell/Publik · Offline Page"]
    end

    subgraph API["Backend — Laravel 13.17 + Sanctum 4"]
        direction TB
        AUTH["Auth & Role Guard<br/>EnsurePelanggan · EnsureAdmin"]
        CORE["24 API Controllers<br/>Catalog · Order State Machine · Stock Lock"]
        AI["AI Chat Service<br/>3-LLM Failover · Catalog Grounding"]
    end

    subgraph Data["Database & Integrasi Eksternal"]
        direction TB
        DB[("PostgreSQL / MySQL<br/>20 Migrasi · 85 Zona")]
        MID["Midtrans Core API<br/>QRIS · VA · E-Wallet · SHA-512"]
        GOOG["Google OAuth 2.0<br/>ID Token Verification"]
        BC["Barcode Lookup<br/>BPOM 2D & Open Beauty Facts"]
    end

    C1 <-->|HTTPS JSON| AUTH
    C2 <-->|Bearer Sanctum| AUTH
    C1 --- SW
    AUTH --> CORE
    AUTH --> AI
    CORE <--> DB
    CORE <--> MID
    AUTH <--> GOOG
    CORE <--> BC
    AI <--> DB
```

```text
RiasKu/
├── backend-api/                    # Laravel 13 REST API + Sanctum + Pest 5
│   ├── app/Http/Controllers/       # 24 API Controllers (Publik, Pelanggan, Admin, Webhook)
│   ├── app/Services/               # Midtrans, OrderStatus, BestSeller, BarcodeLookup, AI
│   ├── database/migrations/        # 20 migrasi (PostgreSQL, MySQL, SQLite)
│   ├── database/seeders/           # Katalog 10 produk HD, 85 zona ongkir, akun & store settings
│   └── tests/                      # 21 file test (166 automated Pest tests)
├── frontend/                       # Vue 3.5 + Vue Router 5 + Pinia 4 + Vite 8 (CSS murni)
│   ├── public/                     # manifest.webmanifest, sw.js, offline.html, icons/, images/products/
│   └── src/
│       ├── assets/                 # tokens.css (design token tunggal), main.css, admin.css, auth-login.css
│       ├── components/             # 26 komponen modular (AppIcon, ProductCard, AiChatPanel, BarcodeScanner)
│       ├── layouts/                # CustomerLayout (bottom nav), AdminLayout, AuthLayout
│       ├── stores/                 # Pinia stores (auth, cart, aiChat, storeSettings, ui)
│       └── views/                  # 25 halaman (customer/, auth/, admin/)
├── docs/                           # Dokumentasi Sprint PPL, Kontrak API, OpenAPI, ERD & aset README
└── README.md
```

</details>

### Ringkasan Tech Stack

| Lapisan | Teknologi & Versi Terpasang |
| :--- | :--- |
| **Backend** | PHP `^8.3` · Laravel `^13.17` · Laravel Sanctum `^4.0` · `google/apiclient ^2.20` |
| **Frontend** | Vue `^3.5.42` · Vue Router `^5.5.0` · Pinia `^4.1.0` · Vite `^8.2.2` · Axios `^1.21.1` · CSS murni (tanpa Tailwind) |
| **PWA & Utilitas** | Manual Service Worker (`public/sw.js`) · Web App Manifest · `barcode-detector ^3.2.5` · `qrcode ^1.5.4` |
| **Database & Pengujian** | PostgreSQL / MySQL (SQLite untuk test) · Pest PHP `^5.3` (`166 tests`) · Laravel Pint `^1.27` |

---

<div align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/readme/divider-wave.svg">
    <img src="docs/assets/readme/divider-wave.gif" width="100%" alt="Pemisah gelombang sutra RiasKu">
  </picture>
</div>

## 🚀 Quick Start

**Prasyarat:** PHP `>= 8.3`, Composer `2.x`, Node.js `^22.18.0` atau `>= 24.12.0`, dan PostgreSQL (`5432`) atau MySQL (`3306`) dengan database `riasku`.

### 1. Jalankan Backend API (`http://127.0.0.1:8000`)

```bash
cd backend-api
composer install
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
php artisan key:generate
php artisan migrate:fresh --seed
php artisan serve
```

### 2. Jalankan Frontend PWA (`http://localhost:5173`)

```bash
cd frontend
npm ci
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
npm run dev
```

<details>
<summary><strong>Konfigurasi <code>.env</code>, Akun Default Seeder &amp; Perintah Verifikasi</strong></summary>

#### Variabel Lingkungan Utama

**`backend-api/.env`** (sesuaikan kredensial lokal Anda; jangan pernah commit `.env`):
```env
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=riasku
DB_USERNAME=postgres
DB_PASSWORD=your_local_password

GOOGLE_CLIENT_ID=<GOOGLE_CLIENT_ID>
GOOGLE_CLIENT_SECRET=<GOOGLE_CLIENT_SECRET>

MIDTRANS_SERVER_KEY=<MIDTRANS_SANDBOX_SERVER_KEY>
MIDTRANS_IS_PRODUCTION=false
MIDTRANS_ALLOW_SANDBOX_SIMULATOR=true
MIDTRANS_BASE_URL=https://api.sandbox.midtrans.com
```

**`frontend/.env`**:
```env
VITE_API_URL=http://127.0.0.1:8000/api
VITE_API_BASE_URL=http://127.0.0.1:8000/api
VITE_DASHBOARD_API_URL=http://127.0.0.1:8000/api/admin
VITE_GOOGLE_CLIENT_ID=<GOOGLE_CLIENT_ID>
VITE_GOOGLE_AUTH_URL=http://localhost:8000/auth/google/redirect
VITE_USE_MOCK_DATA=false
VITE_CART_API_ENABLED=true
```

#### Kredensial Akun Pengujian (Default Seeder)

| Peran | Email | Kata Sandi | Kegunaan |
| :--- | :--- | :--- | :--- |
| **Pelanggan Utama** | `surya@riasku.com` | `password123` | Uji katalog, keranjang, checkout COD Surabaya & Midtrans Sandbox |
| **Pelanggan Kedua** | `pelanggan@riasku.com` | `password123` | Uji transaksi & isolasi kepemilikan pesanan antar akun |
| **Admin Toko** | `admin@riasku.com` | `password123` | Login via `/admin/login` atau form login umum (auto-redirect ke `/admin/dashboard`) |

#### Pengujian Otomatis & Build Produksi

```bash
# Backend test suite (166 tests)
cd backend-api && php artisan test

# Frontend production build (0 error, 0 warning)
cd frontend && npm run build
```

</details>

---

## 📚 Dokumentasi & Indeks Sprint PPL

| Dokumen | Deskripsi |
| :--- | :--- |
| [`docs/PANDUAN-SPRINT-PPL.md`](docs/PANDUAN-SPRINT-PPL.md) | Panduan lengkap setup lokal, troubleshooting, kredensial seeder, dan rekap sprint |
| [`frontend/README.md`](frontend/README.md) | Dokumentasi arsitektur, struktur folder, dan environment variabel frontend Vue 3 |
| [`docs/API-CONTRACT-FRONTEND.md`](docs/API-CONTRACT-FRONTEND.md) | Kontrak endpoint REST API antara frontend dan backend |
| [`docs/riasku-openapi.json`](docs/riasku-openapi.json) | Spesifikasi OpenAPI 3.x lengkap untuk seluruh rute RiasKu |
| [`docs/riasku-erd-full.png`](docs/riasku-erd-full.png) | Diagram Entity-Relationship (ERD) skema database lengkap |

<details>
<summary><strong>Lihat Daftar 9 Dokumentasi Fitur per Issue (PPL-15 s.d. PPL-29)</strong></summary>

| Kode | Dokumen | Cakupan |
| :---: | :--- | :--- |
| **PPL-15** | [`PPL-15-katalog-pencarian-dan-detail-produk.md`](docs/PPL-15-katalog-pencarian-dan-detail-produk.md) | Katalog, filter kategori, pencarian, sorting, paginasi & detail varian |
| **PPL-16** | [`PPL-16-keranjang-belanja.md`](docs/PPL-16-keranjang-belanja.md) | API keranjang `/api/cart*` & Smart Bidirectional Sync |
| **PPL-19** | [`PPL-19-pembayaran-online-midtrans.md`](docs/PPL-19-pembayaran-online-midtrans.md) | Midtrans Core API (QRIS, VA, E-Wallet) & webhook SHA-512 |
| **PPL-20** | [`PPL-20-pembayaran-cod-surabaya.md`](docs/PPL-20-pembayaran-cod-surabaya.md) | Validasi ketat COD khusus Kota Surabaya & pelunasan admin |
| **PPL-23** | [`PPL-23-barang-masuk-dan-peringatan-restock.md`](docs/PPL-23-barang-masuk-dan-peringatan-restock.md) | Pencatatan barang masuk & peringatan stok minimum |
| **PPL-24** | [`PPL-24-best-seller-scoring.md`](docs/PPL-24-best-seller-scoring.md) | Perhitungan skor otomatis produk Best Seller |
| **PPL-26** | [`PPL-26-rekap-keuangan-bulanan.md`](docs/PPL-26-rekap-keuangan-bulanan.md) | Laporan omzet, modal, dan estimasi laba bulanan |
| **PPL-27** | [`PPL-27-pengaturan-toko-dan-tombol-whatsapp.md`](docs/PPL-27-pengaturan-toko-dan-tombol-whatsapp.md) | Pengaturan profil toko & integrasi tombol WhatsApp dinamis |
| **PPL-29** | [`PPL-29-qa-fungsional-dan-bugfix-sprint5.md`](docs/PPL-29-qa-fungsional-dan-bugfix-sprint5.md) | Pengujian QA E2E, live dashboard admin, barcode BPOM & bugfix Sprint 5 |

</details>

---

## 👥 Tim Pengembang

Proyek Mata Kuliah **Proyek Perangkat Lunak (PPL)** — Teknik Informatika, Universitas Trunojoyo Madura.

| Anggota | GitHub | Fokus Kontribusi Utama |
| :--- | :--- | :--- |
| **A. Choiril Anwar El-Asfihani Risydan** | [`@zeovarince`](https://github.com/zeovarince) | Tech Lead, Autentikasi & Google OAuth (`PPL-13`), Manajemen Produk Admin (`PPL-14`), Integrasi Repo |
| **Surya Maulana Akhmad** | [`@suryamaulana98`](https://github.com/suryamaulana98) | Frontend Lead, Katalog & Cart (`PPL-15/16`), Midtrans & COD (`PPL-19/20`), Barcode BPOM & QA Sprint 5 (`PPL-29`) |
| **Firdausi Nuzula** | [`@firdanuzula`](https://github.com/firdanuzula) | Checkout Server-Side (`PPL-17`), Logistik Ongkir 85 Zona (`PPL-18`), Pengujian QA |
| **Reno Syaelendra** | [`@Renoslendra`](https://github.com/Renoslendra) | Manajemen Pesanan & Resi (`PPL-21`), Pre-Order & Stok (`PPL-22`), Asisten AI (`PPL-28`), Poles UI/UX & PWA |
| **Evan Alifian** | [`@evanalifian`](https://github.com/evanalifian) | Barang Masuk (`PPL-23`), Best Seller (`PPL-24`), Rekap Keuangan (`PPL-26`), Pengaturan Toko (`PPL-27`) |
| **Nurhabibatul Umah** | [`@NURHABIBATULUMAH`](https://github.com/NURHABIBATULUMAH) | Desain UI/UX & Modul Rating/Ulasan Pembeli (`PPL-25`) |

---

## 🌿 Alur Kerja Branch

- `main`: rilis stabil (`Release v1.0.1`).
- `development`: cabang integrasi hasil kerja seluruh tim.
- `feature/...`, `fix/...`, `docs/...`: cabang pengerjaan per issue atau perbaikan.

> [!IMPORTANT]
> Mulai setiap pekerjaan baru dari `development` terbaru, buat branch terpisah, lalu ajukan **Pull Request** kembali ke `development`. Jangan commit langsung ke `main` atau `development`.

---

<div align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/readme/footer-wave.svg">
    <img src="docs/assets/readme/footer-wave.gif" width="100%" alt="RiasKu — Studio Rias Surabaya, Release v1.0.1">
  </picture>
</div>
