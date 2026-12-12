import { loanCashIn } from './loan-model.js';
import { dayCount } from './dates.js';
import { budgetFor, categorizeTransaction, isCreditWallet, materializeBudget, periodFor, summarizeFinance } from './finance-model.js';

export const walletLabels = { bank: 'Bank', ewallet: 'E-Wallet', cash: 'Tunai', other: 'Lainnya', credit: 'Kartu kredit', paylater: 'PayLater' };
export const transactionLabels = { income: 'Pemasukan', expense: 'Pengeluaran', transfer: 'Transfer',
  adjustment: 'Penyesuaian saldo', allocation: 'Alokasi', loan: 'Utang-piutang' };

export const orderedWallets = wallets => [...wallets].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
export const needsReconciliation = (wallet, date) => !wallet.lastReconciledOn || dayCount(wallet.lastReconciledOn, date) > 14;
const replace = (items, entry) => items.some(item => item.id === entry.id)
  ? items.map(item => item.id === entry.id ? entry : item) : [...items, entry];

function walletById(finance, id) {
  const wallet = finance.wallets.find(item => item.id === id);
  if (!wallet) throw new Error('Dompet sudah tidak tersedia.');
  return wallet;
}

export function saveWallet(finance, draft, original, id) {
  const current = original && walletById(finance, original.id);
  if (!original && finance.wallets.some(item => item.id === id)) throw new Error('ID dompet sudah digunakan.');
  if (current && JSON.stringify(current) !== JSON.stringify(original)) {
    throw new Error('Dompet berubah sejak formulir dibuka. Buka kembali untuk melanjutkan.');
  }
  if (current && isCreditWallet(current) !== isCreditWallet(draft)
      && (current.openingBalance || walletReferences(finance,current.id).length)) {
    throw new Error('Jenis kredit hanya bisa diubah sebelum ada saldo awal atau transaksi.');
  }
  if (isCreditWallet(draft) && draft.openingBalance > 0) throw new Error('Masukkan tagihan awal untuk dompet kredit.');
  const name = draft.name.trim();
  if (!name) throw new Error('Masukkan nama dompet.');
  const nextOrder = finance.wallets.reduce((max, item) => Math.max(max, item.sortOrder), -1) + 1;
  const wallet = {
    id: current?.id || id, name, kind: draft.kind, color: draft.color, openingBalance: draft.openingBalance,
    sortOrder: current?.kind === draft.kind ? current.sortOrder : nextOrder,
    lastReconciledOn: current?.lastReconciledOn || '', archivedOn: current?.archivedOn || ''
  };
  return { ...finance, wallets: replace(finance.wallets, wallet) };
}

export function moveWalletOrder(finance, id, offset) {
  const wallet = walletById(finance, id);
  const group = orderedWallets(finance.wallets.filter(item => item.kind === wallet.kind && !item.archivedOn));
  const index = group.findIndex(item => item.id === id);
  const target = index + offset;
  if (index < 0 || target < 0 || target >= group.length) return finance;
  [group[index], group[target]] = [group[target], group[index]];
  const positions = new Map(group.map((item, order) => [item.id, order]));
  return { ...finance, wallets: finance.wallets.map(item =>
    positions.has(item.id) ? { ...item, sortOrder: positions.get(item.id) } : item) };
}

export const walletReferences = (finance, id) => finance.transactions.filter(tx => tx.walletId === id || tx.toWalletId === id);
export function setWalletArchived(finance, id, date) {
  return { ...finance, wallets: replace(finance.wallets, { ...walletById(finance, id), archivedOn: date }) };
}
export function deleteWallet(finance, id) {
  const wallet = walletById(finance, id);
  if (wallet.openingBalance || walletReferences(finance, id).length) {
    throw new Error('Dompet memiliki saldo awal atau riwayat. Pindahkan atau arsipkan dompet.');
  }
  return { ...finance, wallets: finance.wallets.filter(item => item.id !== id) };
}

export function moveWalletHistory(finance, sourceId, targetId) {
  const source = walletById(finance, sourceId), target = walletById(finance, targetId);
  if (sourceId === targetId || target.archivedOn) throw new Error('Pilih dompet tujuan aktif yang berbeda.');
  if (isCreditWallet(source) || isCreditWallet(target)) throw new Error('Riwayat kredit tetap terhubung ke dompet asal. Arsipkan jika diperlukan.');
  const collision = walletReferences(finance, sourceId).some(tx =>
    tx.type === 'transfer' && (tx.walletId === targetId || tx.toWalletId === targetId));
  if (collision) throw new Error('Ada transfer antara kedua dompet. Pilih dompet lain atau arsipkan dompet.');
  const openingBalance = target.openingBalance + source.openingBalance;
  if (!Number.isSafeInteger(openingBalance)) throw new Error('Saldo awal gabungan melebihi batas yang didukung.');
  return {
    ...finance,
    wallets: finance.wallets.filter(wallet => wallet.id !== sourceId).map(wallet =>
      wallet.id === targetId ? { ...wallet, openingBalance, lastReconciledOn: '' } : wallet),
    transactions: finance.transactions.map(tx => {
      if (tx.walletId === sourceId) return { ...tx, walletId: targetId };
      if (tx.toWalletId === sourceId) return { ...tx, toWalletId: targetId };
      return tx;
    })
  };
}

export function reconcileWallet(finance, id, date, actual, expected, metadata) {
  const wallet = walletById(finance, id);
  if (isCreditWallet(wallet)) throw new Error('Catat belanja atau bayar tagihan lewat transfer.');
  if (wallet.archivedOn) throw new Error('Aktifkan dompet sebelum mencocokkan saldo.');
  const current = summarizeFinance(finance, date).wallets.get(id);
  if (current !== expected) throw new Error('Saldo tercatat berubah. Buka kembali formulir untuk memeriksa selisih.');
  const change = actual - current;
  if (!Number.isSafeInteger(actual) || !Number.isSafeInteger(change)) throw new Error('Nominal di luar batas rupiah.');
  const transactions = change ? [...finance.transactions, {
    ...metadata, type: 'adjustment', direction: change < 0 ? 'decrease' : 'increase',
    amount: Math.abs(change), walletId: id, date, note: 'Pencocokan saldo', tags: []
  }] : finance.transactions;
  return { ...finance, transactions, wallets: replace(finance.wallets, { ...wallet, lastReconciledOn: date }) };
}

export function linkedDestination(finance, subcategoryId, date) {
  if (!subcategoryId || !date) return undefined;
  return budgetFor(finance, periodFor(finance.periodRules, date).start)
    .subcategories.find(row => row.subcategoryId === subcategoryId)?.destination;
}

function ensureWalletAvailable(finance, id, previousId) {
  const wallet = walletById(finance, id);
  if (wallet.archivedOn && previousId !== id) throw new Error('Pilih dompet yang masih aktif.');
}

export function saveTransaction(finance, draft, original, metadata) {
  const previous = original && finance.transactions.find(tx => tx.id === original.id);
  if (original && !previous) throw new Error('Transaksi sudah dihapus.');
  if (!original && finance.transactions.some(tx => tx.id === metadata.id)) throw new Error('ID transaksi sudah digunakan.');
  if (previous && JSON.stringify(previous) !== JSON.stringify(original)) {
    throw new Error('Transaksi berubah sejak formulir dibuka. Buka kembali untuk melanjutkan.');
  }
  ensureWalletAvailable(finance, draft.walletId, previous?.walletId);
  const creditSource = isCreditWallet(walletById(finance,draft.walletId));
  if (creditSource && draft.type !== 'expense') throw new Error('Dompet kredit hanya bisa dipakai untuk pengeluaran. Bayar tagihan melalui transfer dari dompet biasa.');
  let entry = {
    id: previous?.id || metadata.id, createdAt: previous?.createdAt || metadata.createdAt,
    type: draft.type, amount: draft.amount, date: draft.date,
    walletId: draft.walletId, note: draft.note.trim(), tags: [...new Set(draft.tags)]
  };
  if (draft.subcategoryId && ['income', 'expense', 'allocation'].includes(draft.type)) {
    const sub = finance.subcategories.find(item => item.id === draft.subcategoryId);
    if (!sub || (sub.archivedOn && previous?.subcategoryId !== sub.id)) throw new Error('Pilih subkategori yang masih aktif.');
    entry.subcategoryId = sub.id;
  }
  if (draft.type === 'transfer') {
    ensureWalletAvailable(finance, draft.toWalletId, previous?.toWalletId);
    if (draft.toWalletId === draft.walletId) throw new Error('Dompet asal dan tujuan harus berbeda.');
    entry.toWalletId = draft.toWalletId;
  }
  if (draft.type === 'adjustment') entry.direction = draft.direction;
  if (draft.type === 'allocation') {
    const target = draft.destination;
    if (!target) throw new Error('Pilih tujuan atau aset untuk alokasi.');
    const collection = target.type === 'goal' ? finance.goals : finance.assets;
    const found = collection.find(item => item.id === target.id);
    const sameTarget = previous?.destination?.type === target.type && previous.destination.id === target.id;
    if (!found || (found.archivedOn && !sameTarget)) throw new Error('Pilih tujuan atau aset yang masih aktif.');
    entry.destination = { type: target.type, id: target.id };
  }
  if (entry.type === 'expense' && !creditSource && !(previous?.type === 'expense'
    && previous.date === entry.date && previous.subcategoryId === entry.subcategoryId)) {
    entry = categorizeTransaction(finance, entry);
  }
  const next = entry.subcategoryId ? materializeBudget(finance, periodFor(finance.periodRules, entry.date).start) : finance;
  return { ...next, transactions: replace(next.transactions, entry) };
}

export function transactionImpact(entry, walletId = '', loan) {
  if (entry.type === 'loan') return loan ? (loanCashIn(loan, entry) ? entry.amount : -entry.amount) : 0;
  if (entry.type === 'transfer') return !walletId ? 0 : entry.toWalletId === walletId ? entry.amount : -entry.amount;
  return entry.type === 'income' || (entry.type === 'adjustment' && entry.direction === 'increase')
    ? entry.amount : -entry.amount;
}

export function filteredTransactions(rows, filters, period) {
  const term = filters.search.toLocaleLowerCase('id-ID').trim();
  return rows.filter(tx => (!term || tx.note.toLocaleLowerCase('id-ID').includes(term))
    && (!filters.wallet || tx.walletId === filters.wallet || tx.toWalletId === filters.wallet)
    && (!filters.type || (filters.type === 'loan' ? Boolean(tx.loanId) : tx.type === filters.type))
    && (!filters.subcategory || tx.subcategoryId === filters.subcategory)
    && (!filters.tag || tx.tags.includes(filters.tag))
    && (filters.time !== 'current' || (tx.date >= period.start && tx.date < period.end))
    && (filters.time !== 'custom' || ((!filters.from || tx.date >= filters.from) && (!filters.to || tx.date <= filters.to))));
}
