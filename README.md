# Langkah

Web app pribadi berbahasa Indonesia untuk mengejar impian lewat tindakan kecil.

## Masuk dan kelola akses

Buka [Langkah](https://langkah-chi.vercel.app) dan pilih **Masuk dengan Google**. Akun pemilik, `andriyann81@gmail.com`, dapat membuka **Kelola akses** untuk mengizinkan akun Gmail atau Google Workspace. Pencabutan akses berlaku saat sesi berikutnya diperiksa oleh server.

Catatan, impian, dan data keuangan tetap tersimpan di browser, terpisah per akun. Data dari versi sebelumnya di alamat yang sama dimigrasikan saat pemilik masuk.

## Konfigurasi Vercel

- Hubungkan Upstash Redis agar Vercel menyediakan `KV_REST_API_URL` dan `KV_REST_API_TOKEN`.
- Buat OAuth Client bertipe **Web application** di Google Cloud. Tambahkan redirect URI `https://langkah-chi.vercel.app/api/access?action=callback`.
- Simpan kredensial sebagai `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` di lingkungan Production, lalu deploy ulang. Untuk domain lain atau pengujian HTTPS, sesuaikan `LANGKAH_ORIGIN` dan redirect URI.
- Saat consent screen Google masih dalam mode Testing, tambahkan pemilik dan akun yang akan menguji sebagai test user. Pemilik tetap perlu menyetujui akun tambahan di dalam Langkah.
- Untuk pengembangan, pasang dependensi dengan `npm ci` dan jalankan melalui Vercel CLI. Login dengan cookie aman memerlukan konfigurasi OAuth dan alamat HTTPS yang sesuai.

## Mulai dari satu tindakan

1. Di Impian, ubah target bawaan Rp200 juta dan isi tenggatmu.
2. Jika ingin memakai kekayaan bersih, tambahkan aset dan utang di Keuangan. Masukkan saldo terbaru secara manual, misalnya dari ringkasan Budggt. Dana darurat yang ada di rekening yang sama cukup dihitung sekali.
3. Buat satu langkah, misalnya “catat satu pengeluaran setelah makan malam”. Pilih harian atau sekali, lalu tandai selesai di Hari ini.
4. Lihat aktivitas tujuh hari terakhir dan tulis apa yang ingin kamu teruskan di Refleksi.

Target bisa memakai kekayaan bersih, nominal rupiah manual, atau jumlah manual. Estimasi per bulan membagi selisih target dengan sisa hari yang dikonversi ke bulan rata-rata. Perhitungan tidak memasukkan imbal hasil.

Data tersimpan di penyimpanan lokal browser pada alamat yang kamu buka. Server menyimpan sesi login dan daftar akun yang disetujui. Data keuangan disimpan di browser. Ekspor cadangan JSON sebelum berpindah browser, alamat web, atau perangkat. Pemulihan mengganti seluruh data setempat.

## Source code

- lib/app-shell.mjs: struktur halaman dan dialog
- public/style.css: desain responsif dan tema gelap
- public/app.js: fitur, perhitungan, dan penyimpanan
- api/access.js: login Google, sesi, dan persetujuan akses
