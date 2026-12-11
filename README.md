# Langkah

Langkah membantu mengelola rutinitas harian dan memantau target finansial pribadi. Tujuh menu mencakup Hari ini, Impian, Langkah, Keuangan, Simulasi, Peta Hidup, dan Refleksi.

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
- Saldo Brankas Impian terdiri dari saldo awal dan alokasi. Alokasi memindahkan dana dari Operasional Hidup dan tidak dihitung sebagai pengeluaran atau pemasukan baru. Saving rate dihitung dari pemasukan dikurangi pengeluaran, dibagi pemasukan.
- Estimasi milestone memakai rata-rata alokasi bulanan dalam riwayat. Simulasi memakai setoran bulanan dan imbal hasil tahunan efektif yang dimasukkan. Tanggal simulasi mengikuti jadwal setoran bulanan.

## Struktur

- `src/main.jsx` menyiapkan navigasi, penyimpanan, dan cadangan.
- `src/pages.jsx` menyusun tujuh halaman.
- `src/model.js` menangani migrasi, tanggal, dan perhitungan.
- `src/editors.jsx` dan `src/ui.jsx` berisi formulir dan komponen antarmuka.
- `api/access.js` dan `lib/app-shell.mjs` menangani akses produksi.
