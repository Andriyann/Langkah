# Penerimaan Profil

Gunakan branch `feat/profil`. Jalankan `npm run build`, kemudian `npm run verify` dan `npm run dev`. Buka alamat yang dicetak Vite dalam profil browser uji. Fitur izin dan service worker perlu diuji di HTTPS atau pada build produksi yang disajikan dari origin HTTPS yang berwenang.

| Skenario | Hasil yang perlu diperiksa |
|---|---|
| Nama dan sapaan | Simpan nama dengan spasi berlebih dan sapaan opsional. Periksa Hari Ini dan avatar di sidebar/header. Impian tetap memakai judulnya sendiri. |
| Inisial dan foto | Ganti warna, unggah foto, geser/zoom/putar, lalu simpan. Uji foto EXIF, kamera dan cubit di iOS/Android. Coba SVG, HEIC dan berkas melebihi 10 MB. Hapus lalu Urungkan. |
| Avatar DiceBear | Gunakan tab Avatar setelah membaca pemberitahuan. Coba gaya, Acak lagi, koneksi putus dan penyimpanan satu pilihan. Muat ulang saat offline dengan aplikasi yang masih terbuka, atau periksa avatar dari data URI tanpa request ulang pada shell yang sudah dimuat. |
| Lima tema | Periksa tiap tema dalam mode terang, gelap dan sistem pada desktop serta 360 px. Lihat kontras badge dan teks, dialog, grafik, meta theme-color, Urungkan dan muat ulang. Periksa Mode tenang serta reduced motion. |
| Pengingat | Jadwalkan pengingat dekat waktu sekarang. Coba lewati hari ini, snooze, kembali ke tab, pergantian hari, serta ekspor cadangan. Impor .ics di kalender perangkat, lalu periksa alarm dan tautannya. |
| Notifikasi sistem | Uji izin diberi dan ditolak, fokus tab saat notifikasi diketuk, serta PWA iOS yang dipasang ke Layar Utama. Untuk pengingat saat aplikasi tertutup, uji lewat kalender perangkat. |
| PIN | Aktifkan PIN, salah tiga kali, tunggu jeda, buka dengan PIN benar, lalu biarkan lima menit tanpa aktivitas. Uji muat ulang dan logout. PIN hanya mencegah intip biasa. |
| Tutorial dan akun | Ulang tur, tutup dengan Esc, buka Yang Baru dan Tentang. Verifikasi Pasang aplikasi, cadangan JSON, Kelola akses khusus pemilik, dan formulir Keluar. |
