// The original Keuangan screen stays usable for the legacy opening balances pending Tujuan & Aset.
import { MAIN_GOAL_ID } from './finance-model.js';
import { buckets } from './model.js';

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
