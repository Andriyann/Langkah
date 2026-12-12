const categories = {
  habit: [
    'Mulai dari versi dua menit. Berhenti setelah itu juga boleh.',
    'Kaitkan langkah baru dengan sesuatu yang sudah rutin, seperti setelah membuat kopi.',
    'Letakkan alat yang kamu butuhkan di tempat yang mudah terlihat.',
    'Kalau kemarin terlewat, pilih satu langkah kecil yang bisa kamu mulai hari ini.',
    'Pakai pemicu yang jelas: setelah sarapan, buka catatan Langkah.',
    'Pilih satu langkah yang bisa kamu ulang bahkan pada hari sibuk.',
    'Tuliskan kapan dan di mana kamu akan mulai.',
    'Siapkan tempat untuk langkah besok sebelum mengakhiri hari ini.',
    'Ganti target satu jam dengan satu sesi singkat yang mudah dimulai.',
    'Coba kerjakan langkah penting sebelum membuka notifikasi.',
    'Tandai langkah setelah selesai supaya riwayatnya lebih mudah diingat.',
    'Kurangi satu penghalang: buka dokumen, siapkan buku, atau isi botol air.',
    'Mulai dengan tindakan yang hasilnya bisa kamu lihat dalam beberapa menit.',
    'Sisipkan kebiasaan baru pada jeda yang sudah ada di jadwalmu.',
    'Tentukan versi minimum dari rutinitas untuk hari yang penuh.'
  ],
  productivity: [
    'Tulis tindakan pertama dengan kata kerja yang jelas: buka, kirim, baca, atau catat.',
    'Sebelum menutup pekerjaan, tulis langkah pertama untuk besok.',
    'Jika satu tugas terasa kabur, tulis hasil terkecil yang ingin kamu lihat.',
    'Saat fokus dua menit, letakkan satu tugas saja di depanmu.',
    'Pisahkan tugas yang perlu dikerjakan dari hal yang masih perlu diputuskan.',
    'Tutup satu tab yang tidak membantu tugas di depanmu.',
    'Tentukan arti selesai sebelum mulai mengerjakan tugas.',
    'Jika menunggu balasan, catat siapa yang perlu dihubungi dan kapan.',
    'Simpan tugas baru di daftar, lalu kembali ke pekerjaan yang sedang berjalan.',
    'Kerjakan satu bagian yang bisa diselesaikan tanpa menunggu orang lain.',
    'Kerjakan draf pembuka sebelum memikirkan seluruh isi dokumen.',
    'Sisakan sedikit waktu untuk merapikan meja dan catatan setelah bekerja.',
    'Ubah tugas besar menjadi satu pertanyaan yang bisa dijawab sekarang.',
    'Jika tugas selalu tertunda, coba jadwalkan versi yang lebih pendek.',
    'Saat jadwal penuh, pilih satu hal yang boleh dipindahkan ke hari lain.'
  ],
  loan: [
    'Kalau jatuh tempo terasa berat, pilih satu hal yang bisa dilakukan hari ini: cek sisa, bayar, atau hubungi orangnya.',
    'Mencatat satu pembayaran sudah cukup untuk melihat kemajuanmu.',
    'Saat perlu waktu tambahan, jadwal baru yang jelas bisa membantu kedua pihak.'
  ],
  finance: [
    'Catat satu transaksi hari ini selagi kamu masih ingat rinciannya.',
    'Tandai pengeluaran berulang agar lebih mudah ditemukan saat meninjau bulan ini.',
    'Sebelum membeli, catat harga dan alasanmu. Baca lagi saat kamu siap memutuskan.',
    'Saat meninjau pos dana, pilih satu pengeluaran yang ingin kamu pahami lebih baik.',
    'Cocokkan satu catatan transaksi dengan mutasi rekeningmu.',
    'Beri kategori pada transaksi yang belum tercatat rapi.',
    'Tulis tanggal jatuh tempo tagihan yang perlu kamu ingat.',
    'Periksa apakah alokasi ke impian sudah tercatat agar saldo mudah ditelusuri.',
    'Pisahkan catatan biaya yang rutin dari biaya yang hanya terjadi sekali.',
    'Tinjau satu langganan dan catat kapan kamu terakhir menggunakannya.',
    'Tambahkan catatan singkat pada transaksi yang mungkin sulit kamu ingat nanti.',
    'Bandingkan dua bulan dengan kategori transaksi yang sama.',
    'Jika pemasukan berubah, perbarui catatan sebelum membaca rasio tabungan.',
    'Lihat pos dana mana yang paling sering dipakai minggu ini.',
    'Simpan salinan cadangan sebelum memindahkan catatan ke perangkat lain.'
  ],
  rest: [
    'Kalau sudah larut, tulis satu hal untuk besok dan akhiri kegiatan hari ini.',
    'Ambil jeda sejenak dari layar sebelum berpindah tugas.',
    'Kalau sudah lama duduk, berdiri dan bergerak sebentar jika nyaman.',
    'Siapkan air minum di tempat yang mudah dijangkau.',
    'Coba sisakan jeda singkat di antara dua agenda.',
    'Pilih satu pekerjaan yang bisa menunggu hingga besok.',
    'Saat mengakhiri hari, rapikan satu hal yang ingin kamu temukan besok pagi.',
    'Setel pengingat istirahat jika kamu sering lupa waktu saat bekerja.',
    'Taruh ponsel di luar jangkauan ketika kamu siap beristirahat.',
    'Ambil jeda untuk melihat ke luar jendela jika tersedia.',
    'Coba makan tanpa membuka daftar tugas untuk beberapa menit.',
    'Jika masih memikirkan pekerjaan, tulis satu catatan sebelum menutup layar.',
    'Beri ruang untuk jeda saat menyusun daftar langkah berikutnya.',
    'Pilih waktu berhenti yang realistis untuk kegiatan malam ini.',
    'Matikan satu notifikasi yang sering mengganggu waktu istirahatmu.'
  ],
  mindset: [
    'Saat hari terasa berat, perkecil langkah sampai terasa mungkin dilakukan.',
    'Catat satu hal yang membantu hari ini agar bisa kamu ulang besok.',
    'Sebelum menambah target, lihat mana yang masih berarti bagimu.',
    'Tanyakan pada diri sendiri: apa yang akan membuat besok sedikit lebih mudah?',
    'Bandingkan hari ini dengan awal perjalananmu sendiri.',
    'Satu langkah yang selesai bisa memberimu informasi untuk memilih langkah berikutnya.',
    'Tulis hambatan yang muncul tanpa menilai diri sendiri.',
    'Jika rencana berubah, pilih langkah yang masih masuk akal untuk hari ini.',
    'Beri nama hal yang membuatmu bangga minggu ini, sekecil apa pun.',
    'Putuskan satu hal yang bisa kamu lepaskan agar punya ruang untuk prioritasmu.',
    'Saat melihat target besar, lihat juga langkah yang sudah kamu selesaikan.',
    'Ubah penyesalan menjadi satu pertanyaan untuk refleksi berikutnya.',
    'Tinjau alasan awalmu saat sebuah target terasa jauh.',
    'Beri diri sendiri kesempatan mencoba langkah yang lebih sederhana.',
    'Rayakan konsistensi dengan mencatat apa yang membuatnya lebih mudah.'
  ]
};

export const tips = Object.entries(categories).flatMap(([category, entries]) =>
  entries.map((text, index) => ({ id: `${category}-${index + 1}`, category, text })));

export const surprises = [
  'Kejutan dari Tunas: langkah pertama hari ini layak mendapat ruang di kalender.',
  'Kejutan dari Tunas: coba beri nama sederhana pada kemajuanmu hari ini.',
  'Kejutan dari Tunas: hari yang penuh masih bisa menyisakan dua menit untukmu.',
  'Kejutan dari Tunas: tarik satu pelajaran dari langkah yang paling mudah hari ini.',
  'Kejutan dari Tunas: bayangkan apa yang ingin kamu temukan di catatanmu sebulan lagi.',
  'Kejutan dari Tunas: pilih satu hal yang ingin kamu pertahankan minggu ini.',
  'Kejutan dari Tunas: beri jeda sebentar sebelum memilih langkah berikutnya.'
].map((text, index) => ({ id: `surprise-${index + 1}`, category: 'surprise', text }));
