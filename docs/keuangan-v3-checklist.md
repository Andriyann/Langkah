# Checklist penerimaan Keuangan v3

Gunakan branch `keuangan-v3` dan alamat Vite yang dicetak terminal. Jalankan `npm run build` dan `node scripts/verify-keuangan.mjs` sebelum uji antarmuka. Untuk data contoh, buka **Pengaturan → Cadangan data → Muat data contoh** di profil browser khusus pengujian. Cadangan JSON menyertakan data non-keuangan. Pakai profil uji juga untuk skenario impor dan reset.

## Alur utama

| Skenario | Langkah uji | Lulus jika |
|---|---|---|
| Ringkasan | Buka Keuangan dengan data contoh. Periksa saldo dompet, budget harian, kategori, tujuan, dan kartu Keinginan. Ketuk tanggal dengan aktivitas. | Angka sesuai transaksi dan budget. Riwayat mengikuti tanggal yang dipilih. Tanggal setelah hari ini tidak bisa dipilih. |
| Dompet dan pencocokan | Buat dua dompet dengan saldo awal berbeda. Ubah nama/urutan. Cocokkan salah satu dompet dengan saldo aktual yang berbeda, lalu cocokkan ulang tanpa selisih. | Saldo berubah sebesar selisih, tanggal pencocokan diperbarui, dan pencocokan kedua tidak membuat transaksi. Penyesuaian tidak menaikkan pemasukan atau pengeluaran. |
| Pindah/arsip dompet | Catat transfer antar kedua dompet. Dari Hapus dompet, coba pindahkan riwayat ke dompet lawan transfer. Lalu pilih Arsipkan dan klik Urungkan. | Pemindahan yang membuat transfer ke diri sendiri diblokir. Arsip mempertahankan riwayat dan saldo total. Urungkan mengembalikan dompet aktif. |
| Transaksi dan filter | Catat pemasukan, pengeluaran, dan transfer. Uji pencarian catatan, rentang tanggal, dompet, tipe, subkategori, dan tag. Ubah transaksi, lalu hapus dan urungkan. | Hasil daftar dan total harian sesuai filter. Transfer netral untuk seluruh dompet. Dompet terakhir terisi otomatis pada form berikutnya. Riwayat kembali setelah Urungkan. |
| Budget dan periode | Ubah total serta persentase. Pilih hari mulai ke-24, lalu telusuri periode sekarang, periode transisi, dan periode berikutnya. Ubah satu nominal di periode berikutnya. | Periode berjalan tetap. Rencana sebelumnya disalin sebagai awal periode berikutnya. Perubahan salinan tidak mengubah periode asal. Sisa dan nilai belum dialokasikan terlihat. |
| Alokasi tertaut | Buat subkategori Tabungan yang tertaut ke Tujuan atau Aset. Pada form transaksi, pilih Pengeluaran dan subkategori itu. Ubah tautan, lalu ulangi dengan transaksi baru. | Form menunjukkan jalur alokasi. Dompet berkurang, tujuan/aset bertambah, dan alokasi masuk Yang ditabung. Transaksi lama tetap memakai tautan pertamanya. |
| Impian utama | Ubah nama dan target dari Tujuan & Aset. Buka Hari ini, Impian, dan Simulasi. Ubah profil lagi dari Impian. | Nama dan saldo tujuan utama konsisten di semua tampilan terkait. Perubahan dari Impian langsung muncul pada Tujuan & Aset. |
| Penilaian aset | Tambah aset dengan modal awal, lakukan alokasi, lalu simpan penilaian manual. Hapus penilaian, lalu urungkan. | Modal masuk terpisah dari modal awal. Untung/rugi muncul setelah ada penilaian. Hapus dan Urungkan menghitung ulang nilai berdasarkan riwayat yang tersisa. |
| Laporan dan ekspor | Bandingkan dua periode. Pilih segmen grafik dengan mouse atau daftar grafik dengan keyboard. Ekspor CSV dan Cadangan JSON. | Tren menampilkan enam periode. Tooltip menunjukkan angka pilihan. CSV terbatas pada periode yang dipilih. JSON mencakup semua data. |
| Cadangan dan migrasi | Pulihkan cadangan v2 atau v1 sintetis, lalu unduh JSON v3. Di profil uji, coba impor satu salinan yang referensi dompetnya sengaja dirusak. | Transaksi lama dan data non-keuangan tetap tersedia setelah migrasi. Hasil ekspor versi 3. Impor rusak ditolak, dan catatan awal tetap sama. |

## Aksesibilitas dan regresi

- **Desktop dan 360 px.** Buka keenam subtab Keuangan. Baris subtab tetap bisa digeser, halaman tidak meluber horizontal, tombol Catat transaksi tetap di viewport, dan panel Dompet, Transaksi, serta Aset menjadi bottom sheet di mobile.
- **Keyboard.** Gunakan Tab dan Shift+Tab pada form, kalender, serta daftar grafik. Escape menutup dialog, dan fokus tetap dapat dilanjutkan dari kontrol yang masuk akal. Coba simpan form yang belum lengkap untuk memastikan error dapat dibaca.
- **Tema dan gerakan.** Uji Mode tampilan terang/gelap, Reduced Motion, dan Mode tenang. Status alokasi serta pencapaian target tetap terbaca pada mode tanpa gerakan. Grafik tetap bisa dipakai tanpa membedakan warna.
- **Fitur di luar Keuangan.** Tambah dan centang langkah, buka Tunas, buat refleksi dan pelajaran, lalu ubah satu setelan. Pastikan tindakan ini tidak mengubah transaksi.
- **Akses produksi saat tersedia.** Dalam alur produksi yang diotorisasi, masuk lewat Google, pastikan Kelola akses khusus pemilik, uji Keluar, lalu buka ulang Langkah dan periksa data akun. Preview Vite memakai penyimpanan tersendiri dan tidak menguji sesi Google asli.

Untuk pengujian penerimaan, catat tanggal, perangkat, versi browser, hasil, dan langkah reproduksi untuk setiap kegagalan. Commit branch ini tetap lokal sesuai alur pekerjaan.
