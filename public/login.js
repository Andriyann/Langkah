const tips = `Mulai dari langkah yang bisa selesai dalam dua menit.
Pilih satu tindakan yang ingin kamu selesaikan sebelum membuka notifikasi.
Kaitkan langkah baru dengan kebiasaan yang sudah kamu lakukan.
Catat satu transaksi selagi rinciannya masih kamu ingat.
Tulis langkah pertama besok sebelum menutup kegiatan hari ini.
Saat tugas terasa kabur, tulis hasil terkecil yang ingin kamu lihat.
Sisakan jeda singkat sebelum berpindah tugas.
Siapkan alat yang kamu perlukan di tempat yang mudah terlihat.
Tinjau satu pengeluaran yang ingin kamu pahami lebih baik.
Sebutkan satu hal yang berjalan baik hari ini.
Kalau kemarin terlewat, pilih satu langkah kecil untuk hari ini.
Saat sudah larut, simpan satu catatan untuk besok dan akhiri harimu.
Lihat kembali alasan awalmu saat target terasa jauh.
Beri nama pada kemajuan kecil yang ingin kamu ulang.`.split('\n');
const find = s => document.querySelector(s);
const date = new Date(), hour = date.getHours();
const tunas = find('[data-tip-next]'), tip = find('#login-tip');
const google = find('[data-google]'), label = find('[data-google-label]');
let index = Math.floor((+date - date.getTimezoneOffset() * 6e4) / 864e5) % 14;

find('[data-greeting]').textContent = 'Selamat ' + (hour < 4 || hour >= 19 ? 'malam'
  : hour < 11 ? 'pagi' : hour < 15 ? 'siang' : 'sore');
tip.textContent = tips[index];
tunas.disabled = false;
tunas.addEventListener('click', () => {
  tip.textContent = tips[index = (index + 1) % 14];
  tunas.dataset.hop = index % 2;
});
google.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  google.dataset.connecting = '';
  label.textContent = 'Menghubungkan…';
});
window.onpageshow = () => {
  delete google.dataset.connecting;
  label.textContent = 'Masuk dengan Google';
};
const visibility = () => document.body.toggleAttribute('data-paused', document.hidden);
document.addEventListener('visibilitychange', visibility);
visibility();

// Preserve only recognized PWA shortcuts across Google sign-in.
try {
  const action = new URL(location.href).searchParams.get('aksi');
  if (['tambah-langkah', 'catat-transaksi'].includes(action)) sessionStorage.setItem('langkah.pending-action', action);
} catch {}
