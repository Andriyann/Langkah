import { MAIN_GOAL_ID } from './finance-model.js';

export function completedGoals(state, balances) {
  return state.finance.goals.filter(goal => {
    const target = goal.id === MAIN_GOAL_ID ? state.profile.target : goal.target;
    return balances.get(goal.id) >= target;
  }).map(goal => ({ id: goal.id, name: goal.id === MAIN_GOAL_ID ? state.profile.name : goal.name, archived: Boolean(goal.archivedOn) }));
}

export function allocationPath(state, id, today) {
  const { finance } = state;
  const item = finance.transactions.find(row => row.id === id);
  if (item?.type !== 'allocation' || item.date > today) return null;
  const { destination } = item;
  const target = destination.type === 'asset'
    ? finance.assets.find(asset => asset.id === destination.id)?.name
    : destination.id === MAIN_GOAL_ID ? state.profile.name : finance.goals.find(goal => goal.id === destination.id)?.name;
  return {
    id, amount: item.amount,
    wallet: finance.wallets.find(wallet => wallet.id === item.walletId)?.name,
    category: finance.subcategories.find(subcategory => subcategory.id === item.subcategoryId)?.name ?? 'Alokasi langsung',
    target, kind: destination.type
  };
}
