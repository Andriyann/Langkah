import { loanCashIn } from './loan-model.js';
import { addDays, dayCount } from './dates.js';
import { MAIN_GOAL_ID, shiftPeriod, savingsRate, summarizeBudget } from './finance-model.js';
import { transactionLabels } from './finance-actions.js';

export function reportPeriods(rules, selected, limit = 6) {
  const periods = [selected];
  while (periods.length < limit && periods.at(-1).start > rules[0].effectiveFrom) {
    periods.push(shiftPeriod(rules, periods.at(-1), -1));
  }
  return periods;
}

const amounts = totals => ({ income: totals?.income ?? 0, expense: totals?.expense ?? 0, saved: totals?.allocated ?? 0 });
const percentDifference = (current, previous) => previous > 0 ? (current - previous) / previous * 100 : null;

export function reportFor(finance, periods, selected, asOf) {
  const history = reportPeriods(finance.periodRules, selected);
  const totals = periods.get(selected.start);
  const current = amounts(totals);
  const previous = history[1] ? amounts(periods.get(history[1].start)) : null;
  const rate = savingsRate(current.income, current.saved);
  const oldRate = previous ? savingsRate(previous.income, previous.saved) : null;
  const elapsedDays = Math.max(0, dayCount(selected.start, asOf >= selected.end ? selected.end : addDays(asOf, 1)));
  let highest = null;
  let spendingDays = 0;
  for (const [date, day] of totals?.days || []) {
    if (day.expense <= 0) continue;
    spendingDays++;
    if (!highest || day.expense > highest.amount || (day.expense === highest.amount && date < highest.date)) {
      highest = { date, amount: day.expense };
    }
  }
  const trend = [...history].reverse().map(period => ({ ...period, ...amounts(periods.get(period.start)) }));
  return {
    ...current, rate, previous, previousPeriod: history[1], oldRate, trend,
    net: current.income - current.expense,
    previousNet: previous ? previous.income - previous.expense : null,
    changes: previous ? Object.fromEntries(Object.entries(current).map(([type, now]) =>
      [type, { amount: now - previous[type], percent: percentDifference(now, previous[type]) }])) : {},
    averageExpense: elapsedDays ? Math.round(current.expense / elapsedDays) : null,
    highest, elapsedDays, spendingDays,
    incomeSources: totals?.incomeBySource || new Map(), expenseSources: totals?.expenseBySource || new Map()
  };
}

export function financialHealth(finance, financial, period, asOf) {
  const periods = reportPeriods(finance.periodRules, period, 4);
  const selected = financial.periods.get(period.start);
  const rate = savingsRate(selected?.income || 0, selected?.allocated || 0);
  const closed = periods.slice(period.end <= asOf ? 0 : 1).slice(0, 3)
    .map(item => financial.periods.get(item.start))
    .filter(item => item && (item.expense > 0 || item.income > 0));
  const average = closed.length ? closed.reduce((sum, item) => sum + item.expense, 0) / closed.length : 0;
  const cutoff = asOf >= period.end ? addDays(period.end, -1) : asOf;
  const reserve = finance.assets.filter(item => item.kind === 'emergency' && (!item.archivedOn || item.archivedOn > cutoff));
  const emergencyValue = reserve.reduce((sum, asset) => sum + (financial.assets.get(asset.id)?.value || 0), 0);
  const budget = summarizeBudget(finance, period, asOf, selected);
  const budgeted = [...budget.categories.values()].filter(item => item.budgeted > 0);
  const within = budgeted.filter(item => item.status !== 'over').length;
  const savingsScore = rate === null ? null : Math.round(40 * Math.min(1, rate / 50));
  const emergencyScore = reserve.length && average > 0 ? Math.round(30 * Math.min(1, emergencyValue / (3 * average))) : null;
  const budgetScore = budgeted.length ? Math.round(30 * within / budgeted.length) : null;
  const complete = [savingsScore, emergencyScore, budgetScore].every(value => value !== null);
  return { score: complete ? savingsScore + emergencyScore + budgetScore : null, savingsScore, emergencyScore,
    budgetScore, rate, emergencyValue, averageClosedExpense: average, closedCount: closed.length,
    hasEmergency: reserve.length > 0, within, budgeted: budgeted.length };
}

function csvString(value) {
  const text = String(value ?? '');
  const safe = /^\s*[-=+@＝＋＠－]/u.test(text) || /^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function transactionsCsv(state, period, asOf) {
  const { finance } = state;
  const wallets = new Map(finance.wallets.map(item => [item.id, item.name]));
  const subcategories = new Map(finance.subcategories.map(item => [item.id, item.name]));
  const goals = new Map(finance.goals.map(item => [item.id, item.id === MAIN_GOAL_ID ? state.profile.name : item.name]));
  const assets = new Map(finance.assets.map(item => [item.id, item.name]));
  const loans = new Map((finance.loans || []).map(item => [item.id,item]));
  const columns = ['Tanggal', 'Jenis', 'Nominal (Rp)', 'Dompet', 'Dompet Tujuan', 'Subkategori', 'Target Alokasi', 'Arah Penyesuaian', 'Tag', 'Catatan'];
  const rows = finance.transactions.filter(item => item.date >= period.start && item.date < period.end && item.date <= asOf)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const body = rows.map(item => {
    const destination = item.destination?.type === 'goal' ? goals.get(item.destination.id) : assets.get(item.destination?.id);
    const loan = loans.get(item.loanId);
    const label = item.type === 'loan' && loan
      ? (item.loanRole === 'payment' ? 'Pembayaran pokok' : 'Pencairan pokok') + (loanCashIn(loan,item) ? ' · Masuk' : ' · Keluar')
      : transactionLabels[item.type];
    return [csvString(item.date), csvString(label), item.amount, ...[
      wallets.get(item.walletId), wallets.get(item.toWalletId), subcategories.get(item.subcategoryId), destination,
      item.direction === 'increase' ? 'Tambah' : item.direction === 'decrease' ? 'Kurangi' : '',
      item.tags.join(' | '), item.note
    ].map(csvString)].join(',');
  });
  return '\uFEFF' + [columns.map(csvString).join(','), ...body].join('\r\n') + '\r\n';
}
