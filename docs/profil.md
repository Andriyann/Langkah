# Rancangan Profil Langkah

## Informasi dan navigasi

**Profil** menggantikan nama menu Pengaturan dan mempertahankan pintu masuk yang sudah dikenal. Kartu identitas memuat avatar, nama tampilan, email Google baca-saja, peran Pemilik/Akun disetujui, streak, hari aktif dan aksi Ganti foto atau avatar. Identitas akun dibaca dari shell yang sudah ada. Mode lokal menampilkan “Profil perangkat”. Judul impian tetap memakai `state.profile.name`.

| Bagian | Isi dan tindakan |
| --- | --- |
| Identitas | Avatar dengan cincin tema dan statistik aktivitas. Chip di sidebar/header menautkan ke Profil. |
| Preferensi | Nama tampilan dan sapaan disimpan dengan tombol Simpan. Tanggal lahir memakai alur yang sudah ada. Rupiah tetap terkunci, dengan penjelasan ketika ada dompet. Bahasa Indonesia aktif, pilihan lain diberi label Segera. |
| Tema | Lima kartu dengan pratinjau token, serta Terang, Gelap dan Ikuti sistem. Pilihan langsung berlaku dan bisa diurungkan. |
| Pengingat | Jadwal harian dan mingguan, pilihan hari/jam, unduhan kalender, dan izin notifikasi opsional. |
| Tampilan dan interaksi | Mode tenang, Getar, dan Suara. |
| Bantuan | Tur yang bisa diulang, Yang Baru dengan titik sebelum dibaca, Pasang aplikasi, dan Tentang. |
| Data dan akun | Cadangan data, Kelola akses untuk pemilik, dan Keluar dengan formulir POST yang sudah ada. |

Desktop menempatkan [identitas] di atas [preferensi dan tema | pengingat dan interaksi], diikuti [bantuan | data dan akun]. Sidebar memuat [avatar · nama]. Mobile 360 px memakai [header · chip profil], [identitas], [preferensi], [tema], [pengingat], [interaksi], [bantuan], [data dan akun] dalam satu kolom. Foto, avatar, inisial, dan pilihan jam memakai sheet bawah. Form dan sheet menjaga fokus, memulihkannya saat ditutup, dan punya target sentuh 44 px, dengan aksi utama mobile minimal 48 px. Hari Ini, Refleksi, Simulasi, dan Impian tetap memakai bentuk badge Langkah dengan simbol yang sesuai isi masing-masing.

## Data per akun

- `langkah.ui.<akun>` menyimpan `displayName` (40 karakter), `nickname` (20), `profileIntroSeen`, `theme` (Tunas, Samudra, Senja, Anggur, Grafit), `appearance?` (light/dark/system), konfigurasi pengingat, status harian dan timestamp ekspor cadangan, status izin pilihan, penanda tutorial, dan versi Yang Baru yang dibaca. Defaults dan decoder memvalidasi semua field baru dan melestarikan preferensi lama. Penulisan gagal tetap berlaku di memori selama sesi dan memberi pesan yang bisa dipahami.
- Nama dibersihkan dari karakter kontrol, dirapikan spasinya, dibatasi tanpa memecah karakter Unicode, lalu dirender sebagai teks. Sapaan kosong memakai kata pertama nama tampilan. Tanpa nama, gunakan sapaan lama. Batasnya 04.00, 11.00, 15.00, dan 19.00 waktu perangkat. Chip dan sapaan panjang mendapat elipsis. Satu sheet “Mau dipanggil apa?” dapat dilewati, tanpa menebak nama dari email. Sapaan personal pada Tunas dipakai sesekali.
- `langkah.avatar.<akun>` menyimpan `{kind,dataUrl?,style?,seed?,color?,updatedAt}` dengan plafon payload 100 KB. Baca dan tulis lewat try/catch. Data invalid kembali ke inisial dan memberi keterangan. Avatar dan preferensi UI berada di luar cadangan keuangan. Tanggal lahir tetap mengikuti perilaku cadangan saat ini.
- Resolusi mode awal berjalan sinkron sebelum React dirender. Jika `appearance` belum tersimpan, gunakan `state.dark` lama. Mode eksplisit menyinkronkan `state.dark` sebagai pilihan kompatibilitas cadangan. Mode sistem mengikuti media query lewat class `dark` tanpa menulis balik setiap perubahan OS. `data-theme` memilih token. Perbarui meta theme-color saat tema atau mode berubah dengan menyelaraskan kedua tag yang dirender shell. Basis data dan format cadangan tetap sama.

## Avatar dan privasi

- Inisial diturunkan dari kata pertama dan terakhir nama, dengan delapan latar pilihan dan fallback lambang Langkah. Ukuran slot tetap agar layout stabil. Avatar tunggal punya label bermakna, avatar di samping nama bersifat dekoratif.
- Foto menerima JPEG, PNG, WebP hingga 10 MB dan mendukung kamera lewat input capture. Gunakan decode berorientasi EXIF, pangkas dengan geser/zoom/cubit dan putar 90°, tambah padanan keyboard, lalu gambar ulang ke canvas 256×256. Turunkan kualitas WebP atau JPEG hingga sekitar 60 KB dan tolak hasil yang melampaui batas. Metadata EXIF/GPS tidak ikut hasil. Foto tetap lokal. Penghapusan kembali ke inisial dan menyimpan snapshot avatar sebelumnya untuk Urungkan.
- DiceBear HTTP API `11.x` dipilih dari versi aktif terbaru. Empat gaya CC0 adalah **Lorelei** (Lisa Wischofsky), **Notionists** (Zoish), **Open Peeps** (Pablo Stanley), dan **Pixel Art** (DiceBear). Literatur sumber tersedia di bagian Tentang. [Versi resmi](https://www.dicebear.com/understand/supported-versions/) · [Lisensi gaya](https://www.dicebear.com/licenses/)
- Buka tab Avatar untuk memulai permintaan setelah membaca pemberitahuan privasi. Dua belas thumbnail memakai seed acak kriptografis, tanpa nama atau email, dengan `referrerPolicy=no-referrer`. Kontrol gaya dan Acak lagi dibatasi frekuensinya, dengan skeleton, retry dan jalur inisial saat offline. Dukungan `backgroundColor` diverifikasi per gaya. Permintaan contoh Lorelei merespons SVG dengan CORS wildcard. [Dokumentasi HTTP API](https://www.dicebear.com/how-to-use/http-api/)
- Ambil SVG terpilih sekali dengan fetch CORS, credentials omit dan no-referrer. Batasi 50 KB sebelum parsing. Tolak DTD, entitas, script, foreignObject, atribut event, referensi non-lokal serta import atau URL eksternal. Validasi XML dan namespace akar, lalu simpan sebagai data URI. Render selalu lewat img. Jika fetch/validasi gagal, avatar lama tetap dipakai. Pemeriksaan kode menemukan Referrer-Policy same-origin dan belum menemukan CSP di shell/handler. Jika CSP diperkenalkan, izinkan host DiceBear hanya untuk img/connect yang diperlukan.

## Mesin pengingat

Konfigurasi per jenis `{id,enabled,time,days,skipIfDone?}`. Mesin murni menerima jam/tanggal kalender lokal, aktivitas, riwayat ekspor, dan status per jenis `{localDate,dismissed,snoozeUntil,lastSystemDate}`. Evaluasi saat membuka aplikasi, kembali terlihat/fokus, dan selama tab aktif melintasi jam jadwal. Snooze menunggu satu jam hingga batas hari lokal. Lewati mengakhiri pengingat pada hari itu. Tengah malam mereset status harian; izin sistem diminta lewat aksi pengguna. Prioritaskan satu kartu agar beberapa jadwal tidak menumpuk. Notifikasi sistem dideduplikasi per hari, termasuk saat tab aktif kembali.

| Jenis | Awal | Syarat dan tujuan |
| --- | --- | --- |
| Transaksi | Aktif, 20.00 tiap hari | Lewati bila ada transaksi yang dibuat pada tanggal lokal hari ini. Buka Catat Transaksi. |
| Langkah | Mati, 18.00 tiap hari | Hanya bila belum ada langkah selesai. Buka Langkah. |
| Refleksi | Mati, Minggu 19.00 | Buka Refleksi. |
| Cadangan | Aktif, ambang 14 hari | Sekali per hari ketika cadangan lebih lama dari ambang. Bila belum pernah ekspor, hitung dari penggunaan pertama yang dicatat lokal. |

Pengingat aplikasi tampil di Hari Ini dan Keuangan. Jadwal kalender memakai DTSTART jam lokal mengambang, RRULE/BYDAY, VALARM, UID stabil, DTSTAMP UTC, CRLF, folding 75 oktet dan escaping. URL transaksi mengarah ke `/?aksi=catat-transaksi`. Kanal lain menuju halaman yang sesuai setelah membuka Langkah. Notifikasi opt-in memakai service worker yang sudah ada. Satu handler notificationclick memfokuskan atau membuka rute yang dikenal. Tanpa izin, tawarkan kalender. Untuk saat aplikasi tertutup, kalender perangkat yang mengatur pengingat. Notifikasi sistem dari Langkah bergantung pada aplikasi masih berjalan; iOS memerlukan pemasangan ke layar utama. Web Push menunggu pekerjaan terpisah. Tahap 5 hanya menyediakan konfigurasi serializable melalui `reminderConfigForServer()`.

## Tema dan kontras

Tunas memakai nilai yang sudah ada. Alias token tetap mengikuti nama CSS aplikasi, termasuk forest, lime, teks di atas lime, progress, fokus, dan warna semantik. Palet hero memakai teks hero dan fokus kontekstual. Pratinjau kartu memakai token terisolasi untuk kedua mode. Sorotan, Tunas, dan Celebration memakai aksen aktif. Utamakan View Transitions dengan reveal berbasis transform/opacity, fallback fade singkat, serta perubahan instan pada Mode tenang atau reduced motion.

| Tema | Mode | Kanvas / panel / lembut | Teks / sekunder | Aksen / tinta | Border kontrol / hero / progres | Teks min. | Tinta | UI min. | Semantik min. |
|---|---|---|---|---|---|---:|---:|---:|---:|
| Tunas | Terang | `#f6f7f2` / `#ffffff` / `#edf2e7` | `#17231c` / `#526159` | `#d9f27e` / `#182b11` | `#7b897f` / `#143628` / `#5f8c1e` | 5.74 | 12.17 | 3.22 | 4.69 |
| Tunas | Gelap | `#0b130f` / `#111c16` / `#1e3027` | `#eef4ee` / `#a9b8ae` | `#d9f27e` / `#10250f` | `#788e80` / `#203b2c` / `#b8dc68` | 6.74 | 13.11 | 3.97 | 6.08 |
| Samudra | Terang | `#edf7f8` / `#f8fdfd` / `#e0eff2` | `#132b35` / `#3e5863` | `#8cf0e9` / `#102c33` | `#597783` / `#103c4d` / `#187672` | 6.40 | 11.02 | 4.05 | 4.86 |
| Samudra | Gelap | `#0b171d` / `#102329` / `#19333b` | `#eaf8fa` / `#accbd3` | `#8cf0e9` / `#102c33` | `#7dabb3` / `#164153` / `#6ed8d0` | 7.75 | 11.02 | 5.29 | 5.81 |
| Senja | Terang | `#fcf4eb` / `#fffaf4` / `#f4e6d6` | `#342017` / `#64483b` | `#ffcb85` / `#332012` | `#8b6552` / `#522b20` / `#9a4827` | 6.77 | 10.42 | 4.20 | 4.68 |
| Senja | Gelap | `#1b130f` / `#281c16` / `#3a2a21` | `#fff2e5` / `#d8bfa9` | `#ffcb85` / `#332012` | `#b49680` / `#573223` / `#f4a46d` | 7.79 | 10.42 | 4.97 | 5.98 |
| Anggur | Terang | `#faf1f7` / `#fffaff` / `#f1e4ef` | `#331e32` / `#63485e` | `#f6bbdf` / `#34172e` | `#866380` / `#48253f` / `#99457c` | 6.52 | 10.01 | 4.16 | 4.67 |
| Anggur | Gelap | `#1b121c` / `#291d2b` / `#39283b` | `#faedf8` / `#d3bcd0` | `#f6bbdf` / `#34172e` | `#af92ad` / `#522d48` / `#e9a3cf` | 7.71 | 10.01 | 4.89 | 5.95 |
| Grafit | Terang | `#f2f4f5` / `#fcfcfd` / `#e5e9ed` | `#202428` / `#4d555e` | `#deef78` / `#222814` | `#697681` / `#2b323b` / `#576f25` | 6.20 | 12.10 | 3.82 | 4.70 |
| Grafit | Gelap | `#14171a` / `#20252a` / `#303740` | `#f1f4f7` / `#b9c4d0` | `#deef78` / `#222814` | `#96a4b2` / `#313a44` / `#d0e366` | 6.80 | 12.10 | 4.72 | 5.25 |

Kolom teks memakai rasio minimum teks utama dan sekunder di ketiga permukaan. UI memakai minimum border kontrol dan progres. Semantik memakai warna ikon pemasukan, pengeluaran, peringatan, info dan tabungan di permukaan polos. Untuk palet baru, gunakan pasangan hero putih dan teks sekunder berdasarkan tint terang dengan verifikasi tambahan. Padankan permukaan naik dengan panel dan permukaan lembut bertema. Validasi kontras tint badge aktual, hero, ring fokus, dan kondisi terpilih saat token masuk kode di Tahap 2. Rasio tabel ini memakai luminans relatif sRGB dan menjadi acuan rancangan awal.

## Mikrokopi dan interaksi

- “Mau dipanggil apa?” diikuti “Kamu bisa mengubahnya kapan saja di Profil.”
- “Foto ini hanya ada di perangkatmu.” dan “Avatar dan preferensi Profil tersimpan di perangkat ini.”
- “Avatar diambil dari DiceBear saat kamu membuka tab Avatar. Yang dikirim hanya kode acak, tanpa nama atau email.”
- “Belum ada pengingat aktif. Mau mulai dari catat transaksi malam?”
- “Tema Samudra diterapkan” dengan aksi Urungkan. Batasi gerak cincin, kartu, dan dadu pada transform/opacity. Kontrol fokus dan status dipertahankan pada kedua tema serta saat animasi dimatikan.
- Tutorial menyorot Hari Ini, Catat Transaksi, Budget, Tujuan, dan Profil. Pindahkan fokus ke langkah aktif dan kembalikan saat tur ditutup. Yang Baru dibaca dari berkas statis. Tentang menampilkan versi build, atribusi dan ringkasan privasi.

## Keputusan terbuka

| Keputusan | Rekomendasi |
| --- | --- |
| Nama, tema, dan pengingat | Prefs UI lokal per akun. |
| Penyertaan ke cadangan | Avatar dan prefs baru tetap terpisah. Keterangan tersedia di Profil. |
| Nama menu | **Profil**, dengan Pengaturan menjadi bagian dalam halaman. |
| Ikuti sistem | Simpan appearance di prefs. Pertahankan state.dark untuk pilihan eksplisit dan kompatibilitas cadangan. |
| DiceBear | Mulai dengan empat gaya CC0 yang sudah diverifikasi di API 11.x. |
| Generator lokal | Tunda sampai diminta. Ukur tambahan gzip per gaya sebelum mengaktifkannya. |
| PIN lokal | Tunda dan minta persetujuan eksplisit di Tahap 8. Jika diaktifkan, jelaskan PIN sebagai pencegah intip biasa. |
| Web Push | Lanjutkan di tugas terpisah setelah Profil. Tahap pengingat hanya menyiapkan konfigurasi yang dapat diserialisasi. |

Tahap implementasi menambah verifikasi prefs, nama dan batas sapaan, penolakan media dan SVG, matematika crop, penulisan gagal, jadwal lokal dan iCalendar, serta kontras lima tema. Target tambahan bundle 20 KB gzip diukur terhadap build dasar branch.
