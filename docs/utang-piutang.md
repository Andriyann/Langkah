# Utang & Piutang di Langkah

Subtab ketujuh Keuangan membantu pengguna melihat siapa, sisa pokok, dan tanggal berikutnya. Utang memakai warna netral hangat, piutang teal, dan status lunas lime. Amber menandai tanggal dekat dan koral lembut menandai keterlambatan. Status selalu memakai teks dan ikon.

## Skema v4

- `finance.counterparties[]`: `id, name, whatsapp?`. Nama bisa diganti tanpa memutus riwayat. Nomor opsional disimpan di perangkat dan cadangan JSON. CSV hanya memuat nama, tanpa nomor.
- `finance.loans[]`: `id, direction` (utang/piutang), `counterpartyId, title, kind, startedOn, openingPrincipal, terms[], note, tags, archivedOn`. `openingPrincipal` adalah sisa pokok saat pencatatan pinjaman lama. Pinjaman baru mulai dari nol dan pencairan menambah pokok.
- `terms[]`: revisi berisi tanggal efektif, jatuh tempo pertama, tanggal akhir, skema, tenor, hari bayar, bunga tahunan dalam basis poin, cicilan kustom bila berlaku, dan kebijakan pelunasan awal. Penggantian syarat berlaku ke depan. Riwayat angsuran sebelum revisi tetap memakai syarat sebelumnya.
- `finance.transactions[]`: tambah tipe `loan` untuk kas pokok, dengan field transaksi umum + `loanId, loanEventId, loanRole` (pencairan/pembayaran). `amount` adalah pokok. Bunga, biaya, dan denda memakai baris expense/income dengan `loanEventId` dan label komponen yang tervalidasi. Satu penyimpanan menggabungkan semua baris dengan ID kejadian yang sama. Pembayaran bunga tanpa pokok cukup memakai baris pendamping. Biaya masuk hanya berupa bunga piutang. Arus biaya keluar tetap expense jika pengguna memang membayar biaya, termasuk biaya penagihan piutang.
- `finance.loanClosures[]`: `id, loanId, date, createdAt, principal, reason` untuk penutupan non-kas (ikhlaskan/hapuskan). Pokok tercatat menutup seluruh sisa saat kejadian. Koreksi mengubah sumber dan menghitung ulang posisi. Lunas karena pembayaran tetap diturunkan dari sisa nol, tanpa flag tersimpan. Pinjaman tanpa transaksi atau penutupan boleh dihapus dengan dialog dan Urungkan.

`loanEventId` mengikat operasi buat, ubah, hapus, dan urungkan secara atomik. Kelompok harus punya pinjaman, tanggal, dan dompet konsisten. Validator menolak kunci asing, referensi putus, tanggal mustahil, komponen ilegal, dan angka di luar integer aman. Urutkan kejadian menurut tanggal, waktu pembuatan dan ID; periksa bahwa sisa berjalan tidak negatif pada setiap kejadian, termasuk setelah edit, hapus, atau impor. Validasi total lintas pinjaman dan saldo dompet dengan agregasi aman. Arsip memengaruhi visibilitas daftar, sementara posisi dan riwayat tetap memperhitungkan kewajiban terbuka.

## Dampak pembukuan

| Kejadian | Dompet | Pemasukan | Pengeluaran | Budget | Rasio menabung | Laporan utang-piutang |
|---|---:|---:|---:|---|---|---|
| Terima pinjaman | +pokok | — | — | — | tetap | utang bertambah |
| Beri pinjaman | −pokok | — | — | — | tetap | piutang bertambah |
| Bayar pokok utang | −pokok | — | — | info cicilan | tetap | utang berkurang |
| Terima pokok piutang | +pokok | — | — | — | tetap | piutang berkurang |
| Bayar bunga, denda, atau biaya | −nominal | — | +nominal | Kebutuhan | hitung ulang | rincian bunga/biaya |
| Terima bunga piutang | +nominal | +nominal | — | — | hitung ulang | bunga diterima |
| Catat posisi awal | — | — | — | — | tetap | posisi awal naik |
| Ikhlaskan atau hapuskan | — | — | — | — | tetap | penutupan non-kas |

Pokok juga dikecualikan dari Lifestyle Creep Guard, alokasi, pendapatan/pengeluaran dan input skor kesehatan. Kategori bunga pakai ID yang tetap, dibuat saat pertama dipakai, agar data tanpa pinjaman identik. Arus kas bersih periode yang lama tetap mengikuti definisinya. Bagian laporan baru menunjukkan arus pokok tersendiri.

## Jadwal dan pembulatan

- Tanpa bunga, bagi pokok menjadi bagian bulat dan pindahkan selisih pembulatan ke cicilan terakhir. Flat menghitung bunga total dari pokok awal revisi × basis poin tahunan × bulan ÷ 120.000, kemudian membaginya ke cicilan. Anuitas menghitung cicilan dari rasio bulanan yang sama. Bunga tiap cicilan berasal dari sisa pokok sebelum cicilan. Bunga nol memakai rumus tanpa bunga.
- Gunakan BigInt untuk rasio dan perkalian, pembulatan setengah naik untuk bunga, batas tenor yang terdokumentasi, serta konversi ke Number sesudah pemeriksaan batas aman. Jika pembagian menghasilkan cicilan nol, gabungkan slot kosong atau tolak kombinasi tenor dengan pesan yang jelas. Cicilan terakhir menyerap sisa dan tidak boleh membuat pokok negatif. Untuk skema kustom pengguna menetapkan nominal cicilan, dengan bunga nol pada versi awal dan cicilan terakhir maksimum sebesar sisa.
- Tanggal pembayaran bulanan dihitung dari bulan target dan hari pilihan asli. Tanggal 31 menjadi 28/29 Februari dan kembali 31 pada Maret. Gunakan aritmetika kalender, termasuk lintas tahun. Pinjaman tanpa jadwal memakai satu jatuh tempo. Pembayaran lebih awal menghitung ulang jadwal ke depan. Rekomendasi awal adalah mengurangi tenor dengan aturan bunga yang dijelaskan sebelum konfirmasi. Pelunasan penuh menampilkan pokok dan bunga yang sudah jatuh tempo, tanpa membebankan bunga masa depan.
- Simulator memakai salinan jadwal dengan anggaran ekstra dan urutan prioritas stabil. Bila pembayaran tidak cukup atau horizon tercapai, tampilkan batas perkiraan. Perubahan strategi hanya menyimpan urutan prioritas.

## Migrasi dan regresi

Baca dan validasi v3 sebelum migrasi. Salin teks v3 asli ke `langkah.v1.<akun>.pre-v4` jika kuncinya belum ada. Verifikasi salinan sebelum mengganti data utama. Pada kegagalan kuota atau penulisan, pertahankan sumber dan tampilkan pesan dengan jalur unduh cadangan. Periksa sumber sekali lagi sebelum menulis untuk menghindari menimpa perubahan tab lain. Pembacaan v4 tidak mengulang migrasi. Impor v3 memakai migrasi dalam memori dan validasi v4 sebelum commit. Reset mengikuti alur aplikasi yang ada. Tambahkan contoh utang bank, utang teman, dan piutang terbayar sebagian, dengan fixture v3 terpisah untuk regresi.

Bekukan keluaran ringkasan, laporan dan CSV sebelum menambah fixture baru. Di Tahap 2, uji semua dampak pembukuan, koreksi historis, penutupan, batas integer, impor cacat, pembulatan, Februari, performa dan round-trip. Simulator mendapat fixture avalanche/snowball paling lambat Tahap 6. Periksa jalur agregasi arah di validator, filter/impact/label, ikon/nada, CSV dan engagement secara eksplisit.

## Peta layar

- Desktop: [Posisi utang-piutang: utang | piutang | neto | berikutnya] → [Utang · Piutang · Lunas] → [Cari · Filter · Urutkan] → [Kartu pinjaman | Panel detail]. Kartu memuat monogram, nama, sisa, progres, tanggal dan Catat pembayaran. Panel memuat pokok, terbayar, sisa, bunga, status, Jalan Lunas, grafik serta tabel alternatif, riwayat, dan menu tindakan.
- Mobile 360 px: hero satu kolom dengan fokus sisa tab aktif, filter dapat digeser, daftar satu kolom, tombol Catat terjangkau. Detail dan pembayaran dibuka sebagai bottom-sheet. Aksi geser kartu memiliki tombol setara untuk keyboard.
- Buat pinjaman: arah → orang dan jenis → nominal/dompet atau sisa awal → tanggal → syarat dan jadwal pratinjau → dampak saldo. Catatan, tag, dan nomor opsional berada di bagian lanjutan.
- Pembayaran: Cicilan · Lunasi semua · Sebagian → pokok/bunga/biaya → dompet → pratinjau sisa dan saldo. Tindakan lain mencakup top-up, ubah syarat, jadwal ulang, tandai lunas melalui pembayaran atau penutupan non-kas, arsip dan hapus.
- Jalan Lunas: satu batu per cicilan atau 25/50/75/100% tanpa jadwal. Batu selesai menampilkan centang, batu berikutnya menampilkan tanggal. Deretan bisa digeser dan punya daftar angka alternatif. Gunakan gerak transform/opacity, hormati Mode tenang dan reduced motion. Perayaan sekali saat transisi ke lunas dan getar mengikuti preferensi.
- Hari ini menampilkan jatuh tempo yang relevan. Pengingat .ics dihasilkan lokal dengan tanggal sehari penuh, CRLF dan escaping, plus RRULE bulanan sesuai jadwal. Sediakan pesan penagihan Halus, Mengingatkan, dan Tegas tapi sopan yang bisa disunting, disalin, atau dibuka di WhatsApp oleh pengguna.
- Ringkasan mendapat kartu menuju subtab. Budget menampilkan cicilan di luar kategori. Laporan menampilkan tren enam periode, bunga, piutang tertagih/tertunggak, serta rasio cicilan sebagai patokan umum. Tunas menambahkan respons dan lencana berbasis data.

## Mikrokopi

- Utang kosong: “Tidak ada utang. Mantap.” Piutang kosong: “Belum ada piutang yang dicatat.” Lunas kosong: “Pembayaran yang sudah selesai akan tampil di sini.”
- Awal: “Aku punya utang”, “Ada yang berutang padaku”, “Lewati”.
- Lewat tanggal: “Jatuh tempo kemarin. Mau bayar sekarang atau jadwalkan ulang?”
- Lebih bayar: “Jumlah pokok melebihi sisa. Mau lunasi sebesar sisa saja?”
- Halus: “Hai {nama}, aku mau mengingatkan soal sisa {sisa} yang jatuh tempo {tanggal}. Kalau perlu jadwal baru, kabari aku ya.”
- Mengingatkan: “Hai {nama}, boleh kabari kapan pembayaran {sisa} bisa dilakukan? Jatuh temponya {tanggal}.”
- Tegas: “Hai {nama}, pembayaran {sisa} dijadwalkan pada {tanggal}. Mohon konfirmasi tanggal pembayaran yang bisa kamu penuhi.”

## Keputusan terbuka

| Topik | Rekomendasi |
|---|---|
| Representasi | Tipe `loan` untuk pokok, baris biasa untuk bunga dan biaya, satu ID kejadian. |
| Kartu kredit/PayLater | Dompet kredit pada Tahap 8 jika disetujui. Belanja dicatat saat terjadi dan pembayaran tagihan sebagai transfer. Posisi kredit masuk utang, terpisah dari total dompet. |
| Pelunasan awal | Kurangi tenor sebagai default. Pilihan kurangi cicilan berlaku per pinjaman. |
| Penghapusan | Catat sebagai non-kas di riwayat dan laporan. |
| Budget harian | Opsi kurangi cicilan belum dibayar default mati. |
| Kekayaan bersih | Opsional setelah memeriksa alokasi yang juga tercermin di dompet. Tambahkan komponen tujuan atau aset hanya sejauh belum terhitung, tampilkan rumusnya. |
| Skor kesehatan | Pertahankan skor saat ini dan tampilkan rasio cicilan terpisah. |
| Denda | Catat manual sesuai kejadian. |
| Kontak | Entitas minimal dengan saran nama, agar pencarian dan penggantian nama konsisten. |

## Tahap 8 — Dompet kredit

Kartu kredit dan PayLater memakai tipe dompet tersendiri. Tagihan awal disimpan sebagai saldo pembuka negatif. Belanja mengurangi saldo kredit dan masuk pengeluaran serta budget pada tanggal belanja. Transfer dari dompet biasa mengurangi saldo dompet asal dan tagihan tanpa menggandakan pengeluaran. Pembayaran yang membuat saldo kredit positif ditolak. Kewajiban kredit masuk posisi utang dan terpisah dari saldo dompet. Jadwal tagihan, bunga otomatis, retur, dan simulator pelunasan kartu terpisah dari cakupan ini. Bunga atau biaya yang sudah tercantum pada tagihan dapat dicatat sebagai pengeluaran kartu.
