import { isDate } from './dates.js';
import { ASSET_KINDS, MAIN_GOAL_ID } from './finance-model.js';

const moneyValue = value => Number.isSafeInteger(value) && value >= 0;
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const collectionFor = { goal: 'goals', asset: 'assets' };

function recordById(finance, collection, id) {
  const item = finance[collection].find(row => row.id === id);
  if (!item) throw new Error('Catatan sudah tidak tersedia.');
  return item;
}

function replace(finance, collection, entry, original) {
  const rows = finance[collection];
  if (original) {
    const current = recordById(finance, collection, original.id);
    if (JSON.stringify(current) !== JSON.stringify(original)) {
      throw new Error('Catatan berubah sejak formulir dibuka. Buka kembali untuk melanjutkan.');
    }
    return { ...finance, [collection]: rows.map(item => item.id === original.id ? entry : item) };
  }
  if (rows.some(item => item.id === entry.id)) throw new Error('ID sudah digunakan.');
  return { ...finance, [collection]: [...rows, entry] };
}

function checkGoal({ name, target, openingBalance, due }) {
  if (!nonempty(name)) throw new Error('Masukkan nama tujuan.');
  if (!moneyValue(target) || target < 1) throw new Error('Target harus lebih dari Rp0.');
  if (!moneyValue(openingBalance)) throw new Error('Saldo awal harus rupiah bulat yang tidak negatif.');
  if (due !== '' && !isDate(due)) throw new Error('Tenggat tidak valid.');
}

export function savePrimaryGoal(state, draft, originalProfile, originalGoal) {
  checkGoal(draft);
  if (!moneyValue(draft.next) || draft.next < draft.target) {
    throw new Error('Target lanjutan harus sama dengan atau lebih besar dari target utama.');
  }
  if (JSON.stringify(state.profile) !== JSON.stringify(originalProfile)) {
    throw new Error('Profil impian berubah sejak formulir dibuka. Buka kembali untuk melanjutkan.');
  }
  return {
    ...state,
    profile: { ...state.profile, name: draft.name.trim(), target: draft.target, due: draft.due,
      why: draft.why.trim(), next: draft.next },
    finance: replace(state.finance, 'goals', { ...originalGoal, openingBalance: draft.openingBalance }, originalGoal)
  };
}

export function saveAdditionalGoal(finance, draft, original, id) {
  checkGoal(draft);
  if (original?.id === MAIN_GOAL_ID || id === MAIN_GOAL_ID) throw new Error('Edit tujuan utama melalui formulir Impian utama.');
  const goal = {
    id: original?.id || id, name: draft.name.trim(), target: draft.target, due: draft.due,
    why: draft.why.trim(), openingBalance: draft.openingBalance, archivedOn: original?.archivedOn || ''
  };
  return replace(finance, 'goals', goal, original);
}

export function saveAsset(finance, draft, original, id) {
  if (!nonempty(draft.name) || !ASSET_KINDS.includes(draft.kind)) throw new Error('Isi nama dan jenis aset.');
  if (!moneyValue(draft.openingCapital)) throw new Error('Modal awal harus rupiah bulat yang tidak negatif.');
  const asset = {
    id: original?.id || id, name: draft.name.trim(), kind: draft.kind, openingCapital: draft.openingCapital,
    archivedOn: original?.archivedOn || '', valuations: original?.valuations || []
  };
  return replace(finance, 'assets', asset, original);
}

export function setWealthArchived(finance, type, id, date) {
  const collection = collectionFor[type];
  if (!collection || (type === 'goal' && id === MAIN_GOAL_ID)) throw new Error('Tujuan utama selalu aktif.');
  if (date && !isDate(date)) throw new Error('Tanggal arsip tidak valid.');
  const item = recordById(finance, collection, id);
  return replace(finance, collection, { ...item, archivedOn: date }, item);
}

export function addValuation(finance, id, { date, value }, asOf, metadata) {
  const asset = recordById(finance, 'assets', id);
  if (asset.archivedOn) throw new Error('Aktifkan aset sebelum mencatat penilaian.');
  if (!isDate(date) || date > asOf) throw new Error('Tanggal penilaian tidak boleh melewati hari ini.');
  if (!moneyValue(value)) throw new Error('Nilai aset harus rupiah bulat yang tidak negatif.');
  if (asset.valuations.some(row => row.id === metadata.id)) throw new Error('ID penilaian sudah digunakan.');
  const valuation = { ...metadata, date, value };
  return replace(finance, 'assets', { ...asset, valuations: [...asset.valuations, valuation] }, asset);
}

export function removeValuation(finance, id, valuationId) {
  const asset = recordById(finance, 'assets', id);
  if (asset.archivedOn) throw new Error('Aktifkan aset sebelum mengubah penilaian.');
  const valuations = asset.valuations.filter(row => row.id !== valuationId);
  return replace(finance, 'assets', { ...asset, valuations }, asset);
}
