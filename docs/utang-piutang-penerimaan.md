# Penerimaan Utang & Piutang

Gunakan branch lokal `feat/utang-piutang`. Jalankan `npm run build`, `npm run verify`, lalu `npm run dev`. Buka alamat yang dicetak Vite dan pilih **Pengaturan → Cadangan data → Muat data contoh** dalam profil browser uji. Cadangan JSON sebelum mulai berguna bila profil tersebut berisi data pribadi. Fixture contoh mencakup utang bank, utang teman, dan piutang yang sudah dibayar sebagian.

Periksa **Keuangan → Utang & Piutang** di desktop dan pada lebar 360 px, masing-masing dalam tema terang dan gelap. Untuk pemeriksaan gestur, getar, kalender dan WhatsApp, gunakan juga perangkat dan aplikasi tujuan sungguhan.

| Cek | Langkah dan hasil yang diharapkan |
| --- | --- |
| Migrasi saat membuka aplikasi | Dengan profil uji terpisah, muat data v3 dari build lama dan buka aplikasi v4 pada origin yang sama. Kunci akun berisi v4, dan kunci berakhiran `.pre-v4` berisi data v3 asli. Muat ulang dan pastikan salinan sama. |
| Impor cadangan v3 | Dari Cadangan data, pilih JSON v3 dan konfirmasi pemulihan. Bandingkan transaksi, saldo, langkah, dan pengaturan dengan cadangan asli. Ulangi dengan JSON rusak dan pastikan data sebelum impor tetap tersedia. |
| Pinjaman dan pembukuan | Buat utang baru dan piutang baru dengan nominal yang sama, lalu buat posisi awal. Utang menambah kas, piutang mengurangi kas, dan posisi awal tidak menggerakkan kas. Pastikan pemasukan, pengeluaran, budget, dan rasio menabung mengikuti angka sebelum pencairan. |
| Pembayaran | Bayar sebagian pokok beserta bunga dan biaya. Cocokkan sisa pokok dan saldo dengan pratinjau, periksa bunga/biaya di kategori Kebutuhan, lalu gunakan Urungkan. Coba juga penerimaan piutang dan kelebihan bayar. |
| Pengingat dan penagihan | Buat jatuh tempo hari ini atau besok dan cek kartu Hari Ini serta penanda subtab. Sunting tiga nada pesan dan uji Salin. Isi nomor contoh yang kamu kuasai untuk memeriksa tautan WhatsApp, tanpa mengirim pesan. |
| Kalender | Unduh .ics untuk jatuh tempo tunggal dan jadwal bulanan tanggal 31. Impor ke kalender uji. Periksa acara sehari penuh, akhir Februari, dan kembalinya tanggal 31 pada Maret. |
| Laporan dan privasi | Filter Utang-piutang, buka detail dari transaksi, lalu bandingkan Ringkasan, Budget, dan Laporan. Periksa bahwa opsi cicilan pada Budget mati secara default. Nomor WhatsApp harus tersedia di cadangan JSON dan absen dari CSV. |
| Strategi lunas | Bandingkan jadwal dengan Avalanche dan Snowball menggunakan tambahan per bulan. Telusuri grafik dengan keyboard, terapkan prioritas, lalu muat ulang dan periksa urutannya. |
| Kartu Kredit dan PayLater | Buat dompet kredit, catat belanja, dan bayar lewat transfer. Pengeluaran bertambah saat belanja. Saat bayar, saldo kas dan tagihan turun. Coba bayar lebih dari tagihan untuk memeriksa penolakan. |
| Aksesibilitas dan sentuhan | Gunakan Tab, panah pada subtab, Enter, dan Esc tanpa mouse. Cek akses aksi di bottom-sheet, geser kartu ke kiri di layar sentuh, dan coba dengan Mode tenang serta reduced motion. Dalam kedua pengaturan, animasi dekoratif berhenti. |

Cakupan yang masih terbuka mencakup top-up, perubahan syarat dan jadwal dari detail, koreksi atau penghapusan kelompok pembayaran lewat UI, penutupan non-kas dan arsip pinjaman lewat UI, serta penjadwalan ulang otomatis setelah pembayaran lebih awal. Simulator memakai jadwal dan saldo yang tercatat sebagai perkiraan. Dompet kredit belum mempunyai jadwal tagihan, retur, atau simulator tersendiri.
