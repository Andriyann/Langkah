export function preserveMigration(storage, key, loaded) {
  if (!loaded.migrate) return;
  const source = loaded.legacySource ? 'langkah.v1' : key;
  if (storage.getItem(source) !== loaded.raw || (loaded.legacySource && storage.getItem(key) !== null)) {
    throw new Error('Data berubah selama migrasi.');
  }
  if (!loaded.v3) return;
  const backupKey = key + '.pre-v4';
  if (storage.getItem(backupKey) === null) {
    storage.setItem(backupKey, loaded.raw);
    if (storage.getItem(backupKey) !== loaded.raw) throw new Error('Salinan versi 3 belum tersedia.');
  }
  if (storage.getItem(source) !== loaded.raw || (loaded.legacySource && storage.getItem(key) !== null)) {
    throw new Error('Data berubah selama migrasi.');
  }
}
