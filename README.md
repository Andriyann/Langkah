# Langkah

Langkah membantu mengelola rutinitas harian dan memantau target finansial pribadi. Gunakan Hari ini untuk rutinitas dan Impian, Keuangan, serta Simulasi untuk memantau target.

## Jalankan lokal

```sh
npm ci
npm run dev
```

Buka alamat yang dicetak Vite. Preview lokal menggunakan penyimpanan browser tersendiri. Gunakan `npm run build` untuk menghasilkan aset produksi di `dist/`.

## Akses produksi

Buka [Langkah](https://langkah-chi.vercel.app) dan pilih **Masuk dengan Google**. Pemilik `andriyann81@gmail.com` dapat membuka **Kelola akses** untuk menyetujui atau mencabut akses Gmail dan Google Workspace.

Vercel menjalankan fungsi login di `api/access.js` dan menyajikan dashboard React setelah sesi diverifikasi. Login membutuhkan `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `KV_REST_API_URL`, dan `KV_REST_API_TOKEN` di Production. Redirect URI Google adalah `https://langkah-chi.vercel.app/api/access?action=callback`. Saat consent screen Google dalam mode Testing, akun penguji juga perlu ditambahkan di Google Cloud. Push ke `main` menjalankan deploy produksi Vercel.

## Data dan perhitungan

- Data catatan, transaksi, dan pengaturan tersimpan per akun di browser. **Cadangan data** menyediakan ekspor, impor, data contoh, dan pengosongan catatan. Cadangan versi lama dapat diimpor dan dimigrasikan.
- Tanggal target mengikuti ulang tahun ke-24 bila tanggal lahir sudah diisi. Tenggat khusus dapat diatur di Impian.
- Keuangan v3 memuat Ringkasan, Dompet, Transaksi, Budget, Tujuan & Aset, dan Laporan. Saldo dompet dihitung dari saldo awal dan transaksi. Impian utama memakai profil yang sama dengan Hari ini, Impian, dan Simulasi.
- Alokasi memindahkan dana dompet ke tujuan atau aset. Rasio menabung dihitung dari alokasi dibagi pemasukan. Transfer dan penyesuaian saldo dicatat terpisah dari pemasukan, pengeluaran, dan alokasi.
- **Laporan** mengekspor CSV sesuai periode yang dipilih. Cadangan JSON berisi seluruh data akun, termasuk catatan di luar Keuangan.
- Estimasi milestone memakai rata-rata alokasi bulanan dalam riwayat. Simulasi memakai setoran bulanan dan imbal hasil tahunan efektif yang dimasukkan. Tanggal simulasi mengikuti jadwal setoran bulanan.

## Verifikasi Keuangan v3

```sh
node scripts/verify-keuangan.mjs
npm run build
```

Lihat [rancangan](docs/keuangan-v3.md) dan [checklist penerimaan](docs/keuangan-v3-checklist.md).

## Struktur

- `src/main.jsx` menyiapkan navigasi, penyimpanan, dan cadangan.
- `src/pages.jsx` menyusun halaman utama dan navigasi subtab Keuangan.
- `src/model.js` menangani format state, migrasi, dan hubungan progres tujuan utama.
- `src/finance-model.js` menghitung saldo, budget, dan total per periode.
- `src/finance-report.js` menghitung laporan dan menyusun CSV.
- `src/editors.jsx` dan `src/ui.jsx` berisi formulir dan komponen antarmuka.
- `api/access.js` dan `lib/app-shell.mjs` menangani akses produksi.
