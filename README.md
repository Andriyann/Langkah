# Langkah

Web app pribadi berbahasa Indonesia untuk mengejar impian lewat tindakan kecil.

## Jalankan

Ekstrak ZIP, lalu buka index.html di browser. Untuk penyimpanan yang konsisten atau akses dari perangkat lain, jalankan folder ini lewat server lokal atau host statis. Contoh lokal: jalankan `python3 -m http.server 8000` dari folder Langkah, lalu buka http://localhost:8000. Tidak perlu instal paket atau build.

## Mulai dari satu tindakan

1. Di Impian, ubah target bawaan Rp200 juta dan isi tenggatmu.
2. Jika ingin memakai kekayaan bersih, tambahkan aset dan utang di Keuangan. Masukkan saldo terbaru secara manual, misalnya dari ringkasan Budggt. Dana darurat yang ada di rekening yang sama cukup dihitung sekali.
3. Buat satu langkah, misalnya “catat satu pengeluaran setelah makan malam”. Pilih harian atau sekali, lalu tandai selesai di Hari ini.
4. Lihat aktivitas tujuh hari terakhir dan tulis apa yang ingin kamu teruskan di Refleksi.

Target bisa memakai kekayaan bersih, nominal rupiah manual, atau jumlah manual. Estimasi per bulan membagi selisih target dengan sisa hari yang dikonversi ke bulan rata-rata. Perhitungan tidak memasukkan imbal hasil.

Data tersimpan di penyimpanan lokal browser pada alamat yang kamu buka. Tidak ada akun, backend, sinkronisasi Budggt, atau pengiriman data. Ekspor cadangan JSON sebelum berpindah browser, alamat web, atau perangkat. Pemulihan mengganti seluruh data setempat.

## Source code

- index.html: struktur halaman dan dialog
- style.css: desain responsif dan tema gelap
- app.js: fitur, perhitungan, dan penyimpanan
