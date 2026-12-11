// The original Keuangan screen stays usable until the dedicated Dompet and Transaksi UI lands.
import { MAIN_GOAL_ID, materializeBudget, periodFor } from './finance-model.js';
import { buckets, expenseCategories, streams } from './model.js';

const legacyWallet = finance => finance.wallets.find(wallet => wallet.id === 'operational');
const legacyAsset = finance => finance.assets.find(asset => asset.id === 'working-capital');

export function legacyOpening(finance) {
  return [
    finance.goals.find(goal => goal.id === MAIN_GOAL_ID).openingBalance,
    legacyWallet(finance)?.openingBalance ?? 0,
    legacyAsset(finance)?.openingCapital ?? 0
  ];
}

function operationalWallet(finance, amount = 0) {
  return {
    id: 'operational', name: 'Operasional', kind: 'other', color: 'forest',
    openingBalance: amount, sortOrder: finance.wallets.length, lastReconciledOn: '', archivedOn: ''
  };
}

export function writeLegacyOpening(finance, [goal, wallet, asset]) {
  const existingWallet = legacyWallet(finance);
  const existingAsset = legacyAsset(finance);
  return {
    ...finance,
    goals: finance.goals.map(item => item.id === MAIN_GOAL_ID ? { ...item, openingBalance: goal } : item),
    wallets: existingWallet ? finance.wallets.map(item => item === existingWallet ? { ...item, openingBalance: wallet } : item)
      : wallet ? [...finance.wallets, operationalWallet(finance, wallet)] : finance.wallets,
    assets: existingAsset ? finance.assets.map(item => item === existingAsset ? { ...item, openingCapital: asset } : item)
      : asset ? [...finance.assets, { id: 'working-capital', name: buckets[2], kind: 'business-capital',
        openingCapital: asset, archivedOn: '', valuations: [] }] : finance.assets
  };
}

export function legacyTransactionRows(finance) {
  const labels = new Map(finance.subcategories.map(item => [item.id, item.name]));
  return finance.transactions.map(item => {
    const label = labels.get(item.subcategoryId);
    const editable = item.type === 'income' ? streams.includes(label)
      : item.type === 'expense' ? expenseCategories.includes(label)
      : item.type === 'allocation' && !item.subcategoryId && item.destination.type === 'goal' && item.destination.id === MAIN_GOAL_ID;
    const category = label || ({
      transfer: 'Transfer dompet', adjustment: 'Penyesuaian saldo',
      allocation: editable ? buckets[0] : 'Alokasi'
    })[item.type] || 'Tanpa kategori';
    return { ...item, category, editable };
  });
}

export function writeLegacyTransaction(finance, item) {
  const previous = finance.transactions.find(entry => entry.id === item.id);
  const wallet = finance.wallets.find(wallet => wallet.id === previous?.walletId)
    || finance.wallets.find(wallet => !wallet.archivedOn);
  // Preserve all archived wallets when a new active wallet is required.
  let next = wallet ? finance : {
    ...finance,
    wallets: [...finance.wallets, { ...operationalWallet(finance), id: legacyWallet(finance) ? crypto.randomUUID() : 'operational' }]
  };
  const entry = {
    id: previous?.id || crypto.randomUUID(), type: item.type, amount: item.amount, date: item.date,
    note: item.note, tags: previous?.tags || [], createdAt: previous?.createdAt || new Date().toISOString(),
    walletId: wallet?.id || next.wallets.at(-1).id
  };
  if (item.type === 'allocation') entry.destination = { type: 'goal', id: MAIN_GOAL_ID };
  else {
    const options = item.type === 'income' ? streams : expenseCategories;
    const oldSub = previous?.type === item.type && next.subcategories.find(row => row.id === previous.subcategoryId);
    const sub = oldSub?.name === item.category ? oldSub : options.includes(item.category)
      && next.subcategories.find(row => row.name === item.category && !row.archivedOn
        && (row.categoryId === 'income') === (item.type === 'income'));
    if (!sub) throw new Error('Kategori ini tidak tersedia pada formulir transaksi sementara.');
    entry.subcategoryId = sub.id;
    next = materializeBudget(next, periodFor(next.periodRules, entry.date).start);
  }
  const transactions = previous ? next.transactions.map(tx => tx.id === previous.id ? entry : tx) : [...next.transactions, entry];
  return { ...next, transactions };
}
