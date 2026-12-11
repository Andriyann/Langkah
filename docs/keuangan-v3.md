# Langkah · Rancangan Keuangan v3

Tahap 1 menetapkan skema, alur, migrasi, dan tampilan. Implementasi dimulai setelah keputusan di bagian akhir disetujui.

## 1. Struktur aplikasi

Keuangan tetap satu menu dengan enam subtab: **Ringkasan · Dompet · Transaksi · Budget · Tujuan & Aset · Laporan**. Referensi visual dipakai untuk navigasi antarfitur, panel detail, dan hierarki angka. Tampilan mengikuti komponen, warna forest/lime, mode terang–gelap, dan aksesibilitas Langkah. Login, Pengaturan, Tunas, dan fitur non-keuangan dipertahankan. Data tetap lokal tanpa integrasi bank, layanan AI, paket berbayar, atau menu baru untuk utang, investasi, dan automasi.

**Komponen yang terdampak.** Saat ini `src/model.js` menyimpan `opening` dan `transactions` v2. `src/main.jsx` memakai hasil `finances()` untuk menghitung profil target dan mengelola cadangan. `src/pages.jsx` memakai saldo utama di Hari ini, Impian, dan Simulasi, serta alokasi utama di Refleksi. `src/engagement.js` membaca transaksi untuk lencana tabungan dan memakai saldo utama untuk milestone Tunas. `src/editors.jsx` menangani form transaksi dan saldo lama. Komponen dialog, form, grafik, dan pergerakan yang sudah ada menjadi dasar UI baru.

## 2. Skema data

Root tetap disimpan di `langkah.v1.<akun>`, dengan `version: 3` dan kelompok `finance` sebagai sumber pencatatan keuangan. `profile`, `dark`, `steps`, `supporting`, `reviews`, `lessons`, `phases`, `principles`, `focus`, dan `simulation` dipertahankan. Preferensi UI tetap di kunci terpisah yang sudah ada. Tanggal memakai `YYYY-MM-DD`, timestamp memakai ISO, dan uang memakai bilangan bulat rupiah yang aman. Saldo aktual dompet, progres tujuan, modal aset, serta sisa budget dihitung saat dibaca.

| Entitas | Field utama | Relasi dan aturan |
|---|---|---|
| `wallets[]` | `id, name, kind, color, openingBalance, sortOrder, lastReconciledOn, archivedOn` | `kind`: bank, e-wallet, tunai, lainnya. Warna dan ikon generik dari pilihan lokal. Saldo awal bertanda agar saldo kurang dari nol dapat direkam bila diperlukan. Tanggal pencocokan dapat kosong. |
| `transactions[]` | `id, type, amount, date, createdAt, walletId, subcategoryId?, note, tags[]` dan field menurut tipe | `amount` selalu positif. Transfer memakai `toWalletId`, penyesuaian memakai `direction: increase\|decrease`, dan alokasi memakai `destination: { type: goal\|asset, id }`. Catatan dan tag adalah teks bebas. |
| `categories[]` | `id, name, role, defaultShareBps, archivedOn` | Tiga peran bawaan tetap: `needs`, `wants`, `savings`. Nama dan persentase dapat diubah. Persentase memakai basis poin, sehingga 10.000 berarti 100%. |
| `subcategories[]` | `id, categoryId, name, icon, archivedOn` | Satu kategori induk. Penautan Tujuan/Aset ditetapkan di anggaran subkategori per periode. Sumber pemasukan juga menggunakan daftar subkategori tersendiri dengan peran internal `income`, di luar tiga pos Budget. |
| `periodRules[]` | `effectiveFrom, startDay` | Hari mulai 1–28. Aturan bertanggal efektif agar periode yang telah ditutup tetap bisa dihitung dari batas yang sama. |
| `budgets[]` | `periodStart, total, categories[{ categoryId, shareBps }], subcategories[{ subcategoryId, amount, destination? }]` | Satu rencana per tanggal awal periode. Penautan hanya tersedia pada subkategori Tabungan. Satu subkategori menunjuk paling banyak satu tujuan atau aset pada periode tersebut. |
| `goals[]` | `id, openingBalance, archivedOn` dan untuk tujuan tambahan `name, target, due, why` | Satu rekaman khusus ber-ID tetap `main-goal`. Nama, target, tenggat, dan alasannya dibaca langsung dari `profile`. `profile.birth` tetap menjadi fallback tenggat sesuai aturan Langkah, dan `profile.next` tetap sebagai target lanjutan yang sudah ada. |
| `assets[]` | `id, name, kind, openingCapital, archivedOn, valuations[{ id, date, value, createdAt }]` | Jenis mengikuti brief, termasuk dana darurat dan modal usaha. `value` adalah hasil penilaian manual dan `openingCapital` adalah modal awal. Riwayat penilaian memungkinkan menghitung nilai pada tanggal tertentu. |
| `legacyArchive` | `goals[], balances[]`, jika ada | Arsip hasil migrasi riwayat lebih lama. Bisa dibaca tanpa ikut dijumlahkan lagi ke saldo v3. |

Anggaran kategori diturunkan dari total dan persentasenya. Pembulatan ke rupiah memakai urutan sisa pecahan terbesar dengan urutan kategori sebagai pemecah seri. Jika persentase ditetapkan berjumlah 100%, penjumlahan anggaran kategori harus tepat sama dengan total periode. Anggaran subkategori dan saldo awal merupakan input pengguna. Periode baru mengambil rencana terakhir sebagai titik awal dan menyimpan salinan mandiri saat rencana pertama disimpan atau transaksi berkategori pertama dicatat. Arsip tetap bisa dipakai untuk menampilkan riwayat.

### Validasi dan penyimpanan

- Setiap koleksi memerlukan ID unik dan tidak kosong. Referensi dompet, dompet tujuan transfer, kategori, subkategori, tujuan, aset, dan anggaran harus ditemukan dalam jenis entitas yang sesuai. ID khusus `main-goal` harus muncul tepat sekali. Validasi menyeluruh dilakukan sebelum mengganti state.
- Transfer wajib memiliki dua dompet yang berbeda. Penyesuaian wajib berarah naik atau turun. Pemasukan hanya dapat memakai subkategori pemasukan, sementara pengeluaran dan alokasi memakai subkategori yang sesuai bila ada. Alokasi wajib memiliki satu tujuan efektif yang tersimpan. Alokasi tanpa subkategori disediakan untuk catatan migrasi dan tindakan alokasi langsung.
- Arsip mencegah pemilihan pada transaksi baru sambil mempertahankan referensi laporan. Hapus permanen hanya tersedia bila tidak ada transaksi atau rujukan lain. Hapus transaksi memakai dialog dan opsi Urungkan yang memulihkan catatan yang sama.
- Tanggal diperiksa sebagai tanggal kalender nyata. Nominal memerlukan `Number.isSafeInteger`, dengan batas berdasarkan tipe field. Nilai turunan yang melampaui rentang aman ditolak sebelum disimpan. Pemeriksaan mencakup anggaran duplikat, tanggal efektif yang tumpang tindih, ikon/jenis di luar pilihan, dan format tag.
- Impor memakai pola baca → validasi → pratinjau/konfirmasi → simpan. Saat penyimpanan penuh, perubahan tetap tersedia pada form dan pengguna bisa mengunduh cadangan tersimpan. Saat migrasi gagal disimpan, sumber lama tetap ada dan dapat diekspor. Penggantian state lintas tab mengikuti pembaruan penyimpanan yang sudah ada.
- Satu indeks `Map` per jenis ID dan satu lintasan untuk saldo serta agregat periodik, dengan memo berdasarkan data dan tanggal. Urutkan transaksi untuk tampilan saat sumber berubah, indeks kata pencarian satu kali per himpunan data, lalu tampilkan hasil per 50 baris. Total filter dihitung dari seluruh hasil. Uji dengan ribuan transaksi, termasuk setelah edit dan hapus.

## 3. Alur uang dan perhitungan

```mermaid
flowchart LR
  I[Pemasukan] -->|tambah saldo| W[Dompet sumber]
  W -->|pengeluaran| E[Subkategori belanja]
  W -->|transfer| D[Dompet tujuan]
  R[Penyesuaian saldo] -->|selisih naik atau turun| W
  W -->|alokasi| S[Subkategori Tabungan]
  S -->|destination goal| G[Tujuan]
  S -->|destination asset| A[Aset]
  U[Penilaian manual] -->|nilai per tanggal| A
```

| Kejadian | Dampak buku kas | Dampak budget dan laporan |
|---|---|---|
| Pemasukan | Dompet bertambah | Pemasukan bertambah dan dikelompokkan menurut sumber. |
| Pengeluaran | Dompet berkurang | Pengeluaran dan pemakaian subkategori belanja bertambah. |
| Transfer | Dompet sumber berkurang dan dompet penerima bertambah | Satu catatan. Total saldo seluruh dompet, pemasukan, pengeluaran, dan tabungan tidak berubah. |
| Penyesuaian | Dompet berubah sebesar selisih antara saldo terhitung dan saldo yang dicocokkan | Tampil pada riwayat penyesuaian. Pencocokan tanpa selisih cukup memperbarui tanggal. |
| Alokasi | Dompet berkurang dan dana tercatat pada tujuan atau modal aset | Pemakaian Budget Tabungan serta **Yang ditabung** bertambah. Saat pengguna mencatat lewat subkategori Tabungan tertaut, form memperlihatkan jalur dan menyimpan tipe alokasi secara otomatis. |
| Penilaian aset | Dompet tidak berubah | Memperbarui nilai aset dan laba/rugi yang dihitung. |

Destinasi alokasi disimpan pada transaksi ketika dibuat. Mengganti tautan anggaran berlaku bagi transaksi baru. Transaksi lama hanya berpindah tujuan jika pengguna mengubah transaksi tersebut secara eksplisit dan form menunjukkan efeknya.

- **Saldo dompet** = saldo awal + pemasukan − pengeluaran − alokasi ± transfer ± penyesuaian hingga tanggal laporan. Dompet arsip yang masih memiliki saldo termasuk total, dengan rincian terpisah. Dana tujuan dan nilai aset ditampilkan terpisah dari uang di dompet.
- **Saldo tujuan** = saldo awal + alokasi ke tujuan itu. **Modal aset** = modal awal + alokasi. Untuk nilai aset, gunakan penilaian manual terakhir sampai tanggal laporan ditambah alokasi setelah tanggal penilaian. Penilaian berlaku pada akhir tanggal tersebut. **Untung/rugi** = nilai aset terhitung − modal, ditampilkan setelah ada penilaian manual.
- **Sisa per kategori/subkategori** = anggaran dikurangi pemakaian. **Belum dialokasikan** = anggaran kategori dikurangi anggaran seluruh subkategorinya. Usulan status: aman di bawah 80%, waspada mulai 80%, lewat jika pemakaian melebihi anggaran. Pemakaian pada anggaran nol langsung berstatus lewat. Nilai sisa negatif tetap terlihat.
- **Budget harian yang tersisa** = sisa anggaran Kebutuhan + Keinginan, tanpa sisa Tabungan, dibagi jumlah hari tersisa termasuk hari ini dan dibulatkan ke bawah. Jika sudah lewat anggaran, ringkasan menunjukkan kekurangannya dan budget harian Rp0. Untuk periode selesai, tampilkan sisa akhir.
- **Rasio menabung** = alokasi Tujuan dan Aset ÷ pemasukan periode. Bila pemasukan nol, tampilkan “—”. **Arus kas bersih** = pemasukan − pengeluaran, tersaji terpisah. Laporan memakai periode budget dan menghitung perbandingan nominal dengan periode sebelumnya. Persentase perubahan muncul ketika nilai pembanding positif.
- **Lifestyle Creep Guard** membandingkan pengeluaran peran Keinginan sampai hari ke-n periode aktif dengan hari ke-n periode pembanding, dibatasi panjang periode pembanding. Peringatan mulai kenaikan di atas 10%. Bila periode pembanding bernilai nol, tampilkan kondisi “belum ada pembanding”.
- **Skor kesehatan** merupakan ringkasan internal 0–100. Usulan bobot: hingga 40 poin dari rasio menabung terhadap target 50%, hingga 30 dari dana darurat terhadap tiga kali rata-rata pengeluaran pada maksimal tiga periode tertutup, dan 30 dikalikan proporsi kategori beranggaran yang tidak melampaui anggaran. UI menampilkan rumus dan sumber tiap komponen. Jika ada data dasar yang belum cukup, tampilkan “Belum cukup data” untuk skor total dan alasan komponennya.

### Periode dan keterkaitan halaman

Periode menggunakan rentang `[awal, awalBerikutnya)` dalam tanggal lokal. Tombol sebelumnya/berikutnya menelusuri rentang tersebut, termasuk lintas tahun. Usulan perubahan hari mulai: selesaikan periode aktif dengan batas lama, lalu buat periode transisi hingga kemunculan hari mulai baru berikutnya jika diperlukan. Periode yang sudah tertutup mempertahankan batasnya. Budget periode transisi disalin sebagai titik awal yang bisa ditinjau pengguna.

Hari ini, Impian, dan Simulasi mengambil `mainGoalBalance` serta rata-rata alokasi ke `main-goal` per bulan kalender sejak alokasi pertama, termasuk bulan yang kosong. Rata-rata tidak menghitung saldo awal. Refleksi bulanan memisahkan alokasi ke tujuan utama dari alokasi aset. Estimasi target memakai sumber saldo baru tanpa mengubah rumus proyeksi yang sudah ada. Tunas menggunakan progres tujuan utama. Lencana tabungan memakai definisi rasio v3 pada bulan kalender yang sudah ditutup.

## 4. Migrasi v2 → v3 dan cadangan

1. Baca sumber dari kunci akun yang sama. Validasi v2 sebelum konversi. Salin seluruh bagian non-keuangan tanpa transformasi. Pertahankan jalur fallback akun lama yang sudah didukung.
2. Jika transaksi dan saldo awal v2 kosong, bentuk struktur awal v3 dengan kategori bawaan, aturan awal hari 1, dan tujuan utama bersaldo awal Rp0. Buat dompet ketika pengguna memasukkan dompet pertama.
3. Bila ada catatan, `opening[0]` menjadi saldo awal tujuan utama, `opening[1]` menjadi saldo awal dompet “Operasional”, dan `opening[2]` menjadi modal awal aset “Modal Kerja & Pengembangan”. Buat dompet jika ada saldo atau transaksi lama yang membutuhkannya. Petakan pemasukan dan pengeluaran ke subkategori berdasarkan label lama, serta `allocation` ke tujuan utama. Pertahankan ID, nominal, tanggal, dan catatan transaksi. Buat urutan timestamp yang deterministis untuk catatan v2. Arsip historis v1 yang sudah berada di v2 tetap dapat dibaca.
4. Validasi hasil v3 dan uji kesetaraan saldo dompet operasional, saldo impian, pemasukan, pengeluaran, dan total alokasi pada tanggal yang sama. Baru kemudian tulis v3 ke kunci akun. Membaca v3 kembali tidak menjalankan migrasi ulang. Jika jalur v1 dipertahankan, lewatkan v1 melalui konversi v2 yang sudah ada sebelum masuk v3.
5. Ekspor JSON menulis v3 tanpa saldo turunan. Impor v3 melewati validator yang sama. Data contoh v3 memuat beberapa dompet, transfer, penyesuaian, budget lintas periode, tujuan utama, tujuan tambahan, serta aset dengan alokasi dan penilaian. Reset memakai struktur awal v3 melalui konfirmasi yang sudah ada.

Contoh pemeriksaan migrasi: saldo awal Operasional Rp4.500.000, pemasukan Rp13.000.000, pengeluaran Rp5.000.000, dan alokasi Rp7.000.000 menghasilkan saldo Operasional Rp5.500.000. Tujuan dengan saldo awal Rp42.000.000 menjadi Rp49.000.000. Modal awal Rp6.000.000 tetap Rp6.000.000.

## 5. Peta layar

Header Keuangan menampilkan periode saat relevan. Subtab tetap di area konten. Desktop memakai kolom daftar dan detail sesuai kebutuhan. Pada 360 px, subtab digeser horizontal, kartu disusun satu kolom, detail memakai bottom sheet, dan **Catat transaksi** tetap terjangkau di atas navigasi bawah. Kontrol memiliki area sentuh ≥44 px, fokus yang terlihat, serta status yang selalu ditulis dalam teks. Animasi mengikuti reduced motion dan Mode tenang.

| Subtab | Desktop | Mobile |
|---|---|---|
| **Ringkasan** | Total saldo, pemasukan, pengeluaran, dan budget harian. Di bawahnya progres tiga kategori, kalender aktivitas, transaksi terbaru, progres tujuan, dan perbandingan Keinginan. | Total saldo dan budget harian lebih dulu. Ringkasan kategori berlanjut ke kalender atau daftar hari, transaksi terbaru, serta tujuan. |
| **Dompet** | Total dan jumlah dompet, daftar per jenis, panel detail terpilih dengan saldo, status pencocokan, urutan, Ubah, Hapus, dan Sesuaikan. | Ketuk baris untuk membuka detail dalam bottom sheet. Arus Sesuaikan meminta saldo yang ditemukan dan menunjukkan selisih sebelum konfirmasi. |
| **Transaksi** | Pencarian, filter periode/dompet/tipe/subkategori/tag, daftar per tanggal dengan total harian, detail terpilih, dan aksi Ubah/Hapus. | Tombol filter membuka ringkasan pilihan. Form catat transaksi dimulai dari nominal ber-keypad numerik. Tanggal hari ini dan dompet terakhir yang masih aktif terisi awal. Detail dan form memakai bottom sheet. |
| **Budget** | Pemilih periode, sisa total, tiga kategori dengan progress, daftar subkategori, dan panel detail yang menampilkan nilai belum dialokasikan. | Pemilih periode di atas, kategori bisa dibuka-tutup. Kelola subkategori, anggaran, dan tautan tujuan/aset lewat bottom sheet. |
| **Tujuan & Aset** | Tujuan utama dan tujuan lain, diikuti aset. Detail menampilkan alokasi, saldo/modal, nilai dan riwayat penilaian. | Tujuan utama menjadi kartu pertama. Pemilih Tujuan/Aset mengurangi panjang halaman. Detail dan penilaian menggunakan bottom sheet. |
| **Laporan** | Empat metrik dengan pembanding, grafik sumber/tujuan pengeluaran, hari terboros, tren enam periode, rincian skor, dan ekspor. | Metrik dalam grid dua kolom. Grafik dapat diketuk dan memiliki daftar angka yang juga bisa dipakai dengan keyboard. Ekspor dari menu tindakan. |

Dialog catat transaksi menampilkan jalur **Dompet → Subkategori Budget → Tujuan/Aset** sebelum Simpan. Untuk dompet bertransaksi, dialog Hapus menawarkan **Pindahkan riwayat** atau **Arsipkan**. Usulan pemindahan adalah menulis ulang semua referensi dompet asal dan menggabungkan saldo awal secara atomik, dengan pratinjau saldo dan jumlah catatan. Jika hasilnya akan menjadikan transfer antar kedua dompet sebagai transfer ke diri sendiri, pemindahan ditolak dan opsi arsip tetap tersedia. Aturan hapus memakai dialog yang sudah ada agar fokus keyboard dan Konfirmasi/Batal tetap konsisten.

## 6. Urutan verifikasi setelah persetujuan rancangan

| Tahap | Hasil dan bukti yang direncanakan |
|---|---|
| **2 · Model** | Validator, migrasi, data contoh, dan skrip `scripts/verify-keuangan.mjs`. Uji saldo, transfer, penyesuaian kedua arah, alokasi dua destinasi, pembulatan budget, rasio nol, referensi rusak, bulan lintas tahun, dan preservasi data non-keuangan. Rencanakan adaptor baca sementara agar tampilan lama masih bisa dibuka selama transisi. |
| **3 · Dompet dan Transaksi** | Uji form, pencocokan termasuk nol selisih, pindah/arsip, hapus/urungkan, pencarian/filter, dan daftar panjang. |
| **4 · Budget** | Uji periode 1–28, salin rencana, perubahan hari mulai, sisa kategori, dan pencegahan tautan yang tidak valid. |
| **5 · Tujuan dan Aset** | Uji sinkronisasi profil tujuan utama, alokasi, penggantian tautan, riwayat penilaian, dan pembacaan saldo di seluruh halaman yang memakai progres. |
| **6 · Ringkasan dan Laporan** | Uji total, perbandingan, kalender, tooltip, trik keyboard, CSV dengan kutip/koma/baris baru dan nilai teks yang aman dibuka di spreadsheet, serta cadangan JSON. |
| **7–8 · Polish dan penerimaan** | Uji 360 px dan desktop, mode terang/gelap, reduced motion dan Mode tenang, fokus dialog, serta regresi login, Pengaturan dan non-keuangan. |

Tahap 2–8 memakai branch `keuangan-v3` dan berhenti untuk persetujuan pada akhir tiap tahap.

## 7. Keputusan terbuka

| Keputusan | Usulan |
|---|---|
| **Hari mulai awal dan perubahannya** | Mulai dari tanggal 1 setelah migrasi. Pengguna bisa memilih 1–28. Perubahan berlaku setelah periode berjalan, dengan periode pendek bila batas baru belum sejajar. |
| **Pembagian budget bawaan** | 50% Kebutuhan, 30% Keinginan, 20% Tabungan dengan nominal Rp0 sampai pengguna memasukkan total anggaran. Persentase dapat diubah. |
| **Rasio menabung** | Alokasi nyata ÷ pemasukan. Selisih pemasukan dan pengeluaran tetap terlihat sebagai arus kas bersih. Rasio ini juga dipakai untuk lencana tabungan v3. |
| **Dompet bertransaksi** | Arsip sebagai pilihan pertama. Pindah riwayat hanya jika tidak menghasilkan transfer ke dompet yang sama dan setelah pengguna melihat pratinjau. |
| **Nilai aset manual** | Anggap penilaian mencakup alokasi sampai akhir hari penilaian. Alokasi pada hari-hari berikutnya menambah estimasi nilai sampai penilaian berikutnya. |
| **Pengeluaran melebihi saldo** | Izinkan saldo negatif dengan peringatan agar pencatatan mundur atau saldo yang belum dicocokkan tetap dapat direkam. Transfer tetap mensyaratkan dua dompet berbeda. |
| **Ambang status dan skor** | Waspada pada 80%, lewat di atas 100%, Lifestyle Creep Guard di atas 10%, dan skor internal dengan bobot 40/30/30 seperti di atas. |

Persetujuan atas usulan ini cukup untuk mulai Tahap 2. Jika ada pilihan yang berbeda, sebutkan keputusan mana yang perlu diubah.
