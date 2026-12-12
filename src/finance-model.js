import { emptyLoans, loanCashIn, validateLoanData } from './loan-model.js';
import { addDays, addMonths, dayCount, isDate } from './dates.js';

export const MAIN_GOAL_ID = 'main-goal';
export const WALLET_KINDS = ['bank', 'ewallet', 'cash', 'other', 'credit', 'paylater'];
export const isCreditWallet = wallet => wallet?.kind === 'credit' || wallet?.kind === 'paylater';
export const WALLET_COLORS = ['forest', 'lime', 'blue', 'violet', 'amber', 'rose', 'slate'];
export const ASSET_KINDS = ['term-savings', 'gold', 'securities', 'emergency', 'business-capital', 'property', 'other'];
export const CATEGORY_ICONS = ['wallet', 'shopping', 'home', 'heart', 'book', 'coffee', 'gift', 'transport', 'target', 'leaf', 'income', 'other'];
export const TRANSACTION_TYPES = ['income', 'expense', 'transfer', 'adjustment', 'allocation'];

const permanentCategories = [
  ['needs', 'Kebutuhan', 5000], ['wants', 'Keinginan', 3000], ['savings', 'Tabungan', 2000], ['income', 'Pemasukan', 0]
];
const defaultSubcategories = [
  ['salary', 'income', 'Gaji Utama', 'income'],
  ['business', 'income', 'Usaha / Proyek Sampingan / Jasa', 'income'],
  ['bonus', 'income', 'Bonus / Lainnya', 'gift'],
  ['necessities', 'needs', 'Kebutuhan pokok', 'home'],
  ['consumption', 'wants', 'Konsumtif', 'shopping'],
  ['development', 'needs', 'Pengembangan', 'book'],
  ['miscellaneous', 'wants', 'Lainnya', 'other'],
  ['dream-savings', 'savings', 'Setoran impian', 'target'],
  ['reserve-savings', 'savings', 'Dana darurat', 'leaf']
];

export function initialFinance() {
  return {
    wallets: [], transactions: [], ...emptyLoans(),
    categories: permanentCategories.map(([id, name, defaultShareBps]) => ({ id, name, role: id, defaultShareBps, archivedOn: '' })),
    subcategories: defaultSubcategories.map(([id, categoryId, name, icon]) => ({ id, categoryId, name, icon, archivedOn: '' })),
    periodRules: [{ effectiveFrom: '0001-01-01', startDay: 1 }],
    budgets: [],
    goals: [{ id: MAIN_GOAL_ID, openingBalance: 0, archivedOn: '' }],
    assets: []
  };
}

const indexById = entries => new Map(entries.map(item => [item.id, item]));
const text = value => typeof value === 'string';
const requiredText = value => text(value) && value.trim().length > 0;
const optionalDate = value => value === '' || isDate(value);
const unsigned = value => Number.isSafeInteger(value) && value >= 0;
const positive = value => unsigned(value) && value > 0;
const bps = value => unsigned(value) && value <= 10_000;
const isoTime = value => text(value) && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const hasOnly = (item, keys) => item !== null && typeof item === 'object' && !Array.isArray(item)
  && Object.keys(item).every(key => keys.includes(key));
const unique = (entries, key, predicate) => Array.isArray(entries) && entries.every(item =>
  item && requiredText(item[key]) && predicate(item)) && new Set(entries.map(item => item[key])).size === entries.length;
const checked = value => {
  if (!Number.isSafeInteger(value)) throw new Error('Total nominal melebihi batas rupiah yang didukung.');
  return value;
};
const add = (index, id, amount) => index.set(id, checked((index.get(id) || 0) + amount));
const lastMatchingIndex = (list, includes) => {
  let low = 0, high = list.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (includes(list[mid])) low = mid + 1; else high = mid;
  }
  return low - 1;
};
const atDay = (date, day) => `${date.slice(0, 7)}-${String(day).padStart(2, '0')}`;

export function periodFor(rules, date) {
  const index = lastMatchingIndex(rules, rule => rule.effectiveFrom <= date);
  if (index === -1) throw new Error('Tanggal berada di luar aturan periode.');
  const rule = rules[index];
  const anchor = atDay(date, rule.startDay);
  const regularStart = anchor > date ? addMonths(anchor, -1) : anchor;
  const start = regularStart < rule.effectiveFrom ? rule.effectiveFrom : regularStart;
  const regularEnd = addMonths(regularStart, 1);
  const nextRule = rules[index + 1]?.effectiveFrom;
  const end = nextRule && nextRule < regularEnd ? nextRule : regularEnd;
  return { start, end };
}

export function shiftPeriod(rules, period, offset) {
  let current = period;
  for (let steps = Math.abs(offset); steps > 0; steps--) {
    current = periodFor(rules, offset > 0 ? current.end : addDays(current.start, -1));
  }
  return current;
}

export function schedulePeriodRule(finance, asOf, startDay) {
  if (!Number.isInteger(startDay) || startDay < 1 || startDay > 28) throw new Error('Hari mulai periode harus 1–28.');
  const effectiveFrom = periodFor(finance.periodRules, asOf).end;
  const selectedRule = finance.periodRules.findLast(rule => rule.effectiveFrom <= effectiveFrom);
  if (selectedRule.startDay === startDay) return finance;
  if (finance.budgets.some(budget => budget.periodStart >= effectiveFrom)
    || finance.transactions.some(tx => tx.date >= effectiveFrom && tx.subcategoryId)) {
    throw new Error('Tinjau rencana atau transaksi berkategori di periode mendatang sebelum mengubah batas periode.');
  }
  const prior = finance.periodRules.filter(rule => rule.effectiveFrom < effectiveFrom);
  if (prior.at(-1).startDay === startDay) return { ...finance, periodRules: prior };
  return { ...finance, periodRules: [...prior, { effectiveFrom, startDay }] };
}

export function budgetFor(finance, periodStart) {
  let source;
  for (const budget of finance.budgets) {
    if (budget.periodStart === periodStart) return budget;
    if (budget.periodStart < periodStart && (!source || budget.periodStart > source.periodStart)) source = budget;
  }
  if (!source) return {
    periodStart, total: 0, subcategories: [],
    categories: finance.categories.filter(category => category.role !== 'income' && !category.archivedOn)
      .map(category => ({ categoryId: category.id, shareBps: category.defaultShareBps }))
  };
  const categories = indexById(finance.categories);
  const subcategories = indexById(finance.subcategories);
  const goals = indexById(finance.goals), assets = indexById(finance.assets);
  return {
    ...structuredClone(source), periodStart,
    categories: source.categories.filter(item => !categories.get(item.categoryId).archivedOn)
      .map(item => ({ ...item })),
    subcategories: source.subcategories.filter(item => {
      const sub = subcategories.get(item.subcategoryId);
      return (!sub.archivedOn || sub.archivedOn > periodStart) && !categories.get(sub.categoryId).archivedOn;
    }).map(({ destination, ...item }) => {
      const target = destination && (destination.type === 'goal' ? goals : assets).get(destination.id);
      return target && (!target.archivedOn || target.archivedOn > periodStart) ? { ...item, destination: { ...destination } } : item;
    })
  };
}

export function materializeBudget(finance, periodStart) {
  if (finance.budgets.some(item => item.periodStart === periodStart)) return finance;
  return { ...finance, budgets: [...finance.budgets, budgetFor(finance, periodStart)] };
}

export function categorizeTransaction(finance, entry) {
  if (entry.type !== 'expense' || !entry.subcategoryId) return entry;
  const period = periodFor(finance.periodRules, entry.date);
  const destination = budgetFor(finance, period.start).subcategories
    .find(row => row.subcategoryId === entry.subcategoryId)?.destination;
  if (!destination) return entry;
  const collection = destination.type === 'goal' ? finance.goals : finance.assets;
  const target = collection.find(item => item.id === destination.id);
  if (!target || (target.archivedOn && target.archivedOn <= entry.date)) {
    throw new Error('Tujuan alokasi sudah diarsipkan pada tanggal transaksi.');
  }
  return { ...entry, type: 'allocation', destination: { ...destination } };
}

export function distributeBudget(total, shares) {
  // BigInt keeps multiplication exact even when total is close to the safe-integer limit.
  const denominator = 10_000n;
  const rows = shares.map(({ categoryId, shareBps }, index) => {
    const numerator = BigInt(total) * BigInt(shareBps);
    return { categoryId, index, amount: Number(numerator / denominator), remainder: Number(numerator % denominator) };
  });
  const sharesSum = shares.reduce((sum, share) => sum + share.shareBps, 0);
  const roundedTotal = Number(BigInt(total) * BigInt(sharesSum) / denominator);
  const left = roundedTotal - rows.reduce((sum, row) => sum + row.amount, 0);
  const winners = new Set([...rows].sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .slice(0, left).map(row => row.categoryId));
  return new Map(rows.map(row => [row.categoryId, row.amount + Number(winners.has(row.categoryId))]));
}

export const savingsRate = (income, allocated) => income > 0 ? allocated / income * 100 : null;
const bucketStatus = (budgeted, spent) => spent > budgeted ? 'over' : budgeted > 0 && spent / budgeted >= .8 ? 'warning' : 'safe';
const bucket = (budgeted, spent) => ({ budgeted, spent, remaining: checked(budgeted - spent), status: bucketStatus(budgeted, spent) });

export function summarizeBudget(finance, period, asOf, totals) {
  const budget = budgetFor(finance, period.start);
  const nominal = distributeBudget(budget.total, budget.categories);
  const editable = new Map(budget.subcategories.map(item => [item.subcategoryId, item]));
  const result = new Map();
  const subcategories = new Map();
  for (const sub of finance.subcategories) {
    subcategories.set(sub.id, bucket(editable.get(sub.id)?.amount || 0, totals?.usedBySubcategory.get(sub.id) || 0));
    if (!result.has(sub.categoryId)) result.set(sub.categoryId, 0);
    result.set(sub.categoryId, checked(result.get(sub.categoryId) + (editable.get(sub.id)?.amount || 0)));
  }
  const categories = new Map();
  let spendable = 0;
  let budgetRemaining = 0;
  for (const category of finance.categories) {
    if (category.role === 'income') continue;
    const amount = nominal.get(category.id) || 0;
    const totalsForCategory = bucket(amount, totals?.usedByCategory.get(category.id) || 0);
    categories.set(category.id, { ...totalsForCategory, unassigned: checked(amount - (result.get(category.id) || 0)) });
    if (category.role !== 'savings') spendable = checked(spendable + totalsForCategory.remaining);
    budgetRemaining = checked(budgetRemaining + totalsForCategory.remaining);
  }
  const daysLeft = Math.max(0, dayCount(asOf < period.start ? period.start : asOf, period.end));
  const unassigned = checked(budget.total - sumValues(nominal.values()));
  return {
    budgeted: budget.total, categories, subcategories, spendable, unassigned, daysLeft,
    budgetRemaining: checked(budgetRemaining + unassigned),
    dailyRemaining: daysLeft ? Math.max(0, Math.floor(spendable / daysLeft)) : null
  };
}

const emptyTotals = () => ({
  income: 0, expense: 0, allocated: 0, mainAllocated: 0, wants: 0, entries: 0, uncategorizedExpense: 0,
  incomeBySource: new Map(), expenseBySource: new Map(), usedByCategory: new Map(), usedBySubcategory: new Map(), days: new Map()
});
const sumValues = iterable => {
  let total = 0;
  for (const amount of iterable) total = checked(total + amount);
  return total;
};
function latestValuation(asset, date) {
  let latest;
  for (const item of asset.valuations) {
    if (item.date <= date && (!latest || item.date > latest.date || (item.date === latest.date && item.createdAt > latest.createdAt))) {
      latest = item;
    }
  }
  return latest;
}
const totalFor = (index, key) => {
  if (!index.has(key)) index.set(key, emptyTotals());
  return index.get(key);
};

export function summarizeFinance(finance, date) {
  const loanIndex = indexById(finance.loans || []);
  const wallets = new Map(finance.wallets.map(item => [item.id, item.openingBalance]));
  const goals = new Map(finance.goals.map(item => [item.id, item.openingBalance]));
  const assets = new Map(finance.assets.map(asset => [asset.id, { capital: asset.openingCapital, later: 0, valuation: latestValuation(asset, date) }]));
  const subcategories = indexById(finance.subcategories), categories = indexById(finance.categories);
  const months = new Map(), periods = new Map();
  let firstMainAllocation = '';
  let mainAllocated = 0;
  for (const entry of finance.transactions) {
    if (entry.date > date) continue;
    const { type, amount, walletId } = entry;
    const debit = type === 'loan' ? !loanCashIn(loanIndex.get(entry.loanId), entry) : type !== 'income' && (type !== 'adjustment' || entry.direction === 'decrease');
    add(wallets, walletId, debit ? -amount : amount);
    if (type === 'transfer') add(wallets, entry.toWalletId, amount);
    const periodStart = periodFor(finance.periodRules, entry.date).start;
    const period = totalFor(periods, periodStart);
    const month = totalFor(months, entry.date.slice(0, 7));
    const day = totalFor(period.days, entry.date);
    for (const totals of [period, month, day]) totals.entries++;
    if (type === 'transfer' || type === 'adjustment' || type === 'loan') continue;

    const sub = subcategories.get(entry.subcategoryId), category = sub && categories.get(sub.categoryId);
    const main = type === 'allocation' && entry.destination.type === 'goal' && entry.destination.id === MAIN_GOAL_ID;
    for (const totals of [period, month, day]) {
      if (type === 'income') {
        totals.income = checked(totals.income + amount);
        if (totals === period) add(totals.incomeBySource, sub?.name || 'Tanpa kategori', amount);
      } else {
        if (type === 'allocation') totals.allocated = checked(totals.allocated + amount);
        else totals.expense = checked(totals.expense + amount);
        if (main) totals.mainAllocated = checked(totals.mainAllocated + amount);
        if (type === 'expense' && category?.role === 'wants') totals.wants = checked(totals.wants + amount);
        if (totals === period) {
          if (type === 'expense') {
            add(totals.expenseBySource, sub?.name || 'Tanpa kategori', amount);
            if (!sub) totals.uncategorizedExpense = checked(totals.uncategorizedExpense + amount);
          }
          if (sub) {
            add(totals.usedBySubcategory, sub.id, amount);
            add(totals.usedByCategory, category.id, amount);
          }
        }
      }
    }
    if (type === 'allocation') {
      const { type: destination, id } = entry.destination;
      if (destination === 'goal') add(goals, id, amount);
      else {
        const asset = assets.get(id);
        asset.capital = checked(asset.capital + amount);
        if (asset.valuation && entry.date > asset.valuation.date) asset.later = checked(asset.later + amount);
      }
      if (main) {
        if (!firstMainAllocation || entry.date < firstMainAllocation) firstMainAllocation = entry.date;
        mainAllocated = checked(mainAllocated + amount);
      }
    }
  }
  for (const asset of assets.values()) {
    asset.value = asset.valuation ? checked(asset.valuation.value + asset.later) : asset.capital;
    asset.profit = asset.valuation ? checked(asset.value - asset.capital) : null;
  }
  const current = periodFor(finance.periodRules, date);
  const previous = current.start > finance.periodRules[0].effectiveFrom ? shiftPeriod(finance.periodRules, current, -1) : null;
  const period = periods.get(current.start) || emptyTotals();
  const previousTotals = previous && periods.get(previous.start);
  const elapsed = dayCount(current.start, date);
  const lastConsumption = previousTotals ? sumValues([...previousTotals.days].filter(([day]) =>
    dayCount(previous.start, day) <= elapsed).map(([, item]) => item.wants)) : 0;
  return {
    wallets, goals, assets, months, periods, firstMainAllocation, mainAllocated,
    walletTotal: sumValues(finance.wallets.filter(wallet => !isCreditWallet(wallet)).map(wallet => wallets.get(wallet.id))), assetValueTotal: sumValues([...assets.values()].map(asset => asset.value)),
    currentPeriod: current, previousPeriod: previous, period, budget: summarizeBudget(finance, current, date, period),
    income: period.income, expense: period.expense, saved: period.allocated, rate: savingsRate(period.income, period.allocated),
    currentConsumption: period.wants, lastConsumption,
    creep: lastConsumption ? (period.wants / lastConsumption - 1) * 100 : null
  };
}

const walletFields = ['id', 'name', 'kind', 'color', 'openingBalance', 'sortOrder', 'lastReconciledOn', 'archivedOn'];
const txFields = ['id', 'type', 'amount', 'date', 'createdAt', 'walletId', 'subcategoryId', 'note', 'tags'];
const financeDate = value => isDate(value) && value >= '0001-01-01';
const archiveDate = value => value === '' || financeDate(value);
const expect = (condition, section) => {
  if (!condition) throw new Error(`Data keuangan tidak valid: ${section}.`);
};

export function validateFinance(finance) {
  expect(hasOnly(finance, ['wallets', 'transactions', 'categories', 'subcategories', 'periodRules', 'budgets', 'goals', 'assets', 'legacyArchive', 'loans', 'counterparties', 'loanClosures'])
    && (!Object.hasOwn(finance, 'legacyArchive') || hasOnly(finance.legacyArchive, ['goals', 'balances'])), 'struktur');
  expect(unique(finance.wallets, 'id', item => hasOnly(item, walletFields)
    && requiredText(item.name) && WALLET_KINDS.includes(item.kind) && WALLET_COLORS.includes(item.color)
    && Number.isSafeInteger(item.openingBalance) && (!isCreditWallet(item) || item.openingBalance <= 0) && unsigned(item.sortOrder)
    && archiveDate(item.lastReconciledOn) && archiveDate(item.archivedOn)), 'dompet');
  expect(unique(finance.categories, 'id', item => hasOnly(item, ['id', 'name', 'role', 'defaultShareBps', 'archivedOn'])
    && item.id === item.role && permanentCategories.some(([role]) => role === item.role)
    && requiredText(item.name) && bps(item.defaultShareBps) && item.archivedOn === ''
    && (item.role !== 'income' || item.defaultShareBps === 0))
    && finance.categories.length === permanentCategories.length
    && finance.categories.reduce((sum, category) => sum + category.defaultShareBps, 0) <= 10_000, 'kategori');
  const wallets = indexById(finance.wallets), categories = indexById(finance.categories);
  expect(unique(finance.subcategories, 'id', item => hasOnly(item, ['id', 'categoryId', 'name', 'icon', 'archivedOn'])
    && categories.has(item.categoryId) && requiredText(item.name) && CATEGORY_ICONS.includes(item.icon)
    && archiveDate(item.archivedOn)), 'subkategori');
  const subcategories = indexById(finance.subcategories);
  expect(unique(finance.goals, 'id', item => unsigned(item.openingBalance) && archiveDate(item.archivedOn)
    && (item.id === MAIN_GOAL_ID
      ? hasOnly(item, ['id', 'openingBalance', 'archivedOn']) && item.archivedOn === ''
      : hasOnly(item, ['id', 'name', 'target', 'due', 'why', 'openingBalance', 'archivedOn'])
        && requiredText(item.name) && positive(item.target) && optionalDate(item.due) && text(item.why)))
    && finance.goals.some(goal => goal.id === MAIN_GOAL_ID), 'tujuan');
  expect(unique(finance.assets, 'id', item => hasOnly(item, ['id', 'name', 'kind', 'openingCapital', 'archivedOn', 'valuations'])
    && requiredText(item.name) && ASSET_KINDS.includes(item.kind) && unsigned(item.openingCapital) && archiveDate(item.archivedOn)
    && unique(item.valuations, 'id', row => hasOnly(row, ['id', 'date', 'value', 'createdAt'])
      && financeDate(row.date) && unsigned(row.value) && isoTime(row.createdAt))
    && new Set(item.valuations.map(row => `${row.date}|${row.createdAt}`)).size === item.valuations.length), 'aset');
  const goals = indexById(finance.goals), assets = indexById(finance.assets);
  const destinationValid = destination => hasOnly(destination, ['type', 'id'])
    && (destination.type === 'goal' ? goals.has(destination.id) : destination.type === 'asset' && assets.has(destination.id));
  const rules = finance.periodRules;
  expect(unique(rules, 'effectiveFrom', rule => hasOnly(rule, ['effectiveFrom', 'startDay']) && financeDate(rule.effectiveFrom)
    && positive(rule.startDay) && rule.startDay <= 28) && rules[0]?.effectiveFrom === '0001-01-01'
    && rules[0].startDay === 1, 'aturan periode');
  for (let index = 1; index < rules.length; index++) {
    const rule = rules[index], previous = rules[index - 1];
    expect(rule.effectiveFrom > previous.effectiveFrom && rule.startDay !== previous.startDay
      && Number(rule.effectiveFrom.slice(-2)) === previous.startDay, 'batas periode');
  }
  expect(unique(finance.budgets, 'periodStart', item => hasOnly(item, ['periodStart', 'total', 'categories', 'subcategories'])
    && financeDate(item.periodStart) && periodFor(rules, item.periodStart).start === item.periodStart && unsigned(item.total)
    && unique(item.categories, 'categoryId', entry => hasOnly(entry, ['categoryId', 'shareBps'])
      && categories.has(entry.categoryId) && categories.get(entry.categoryId).role !== 'income' && bps(entry.shareBps))
    && item.categories.reduce((sum, entry) => sum + entry.shareBps, 0) <= 10_000
    && unique(item.subcategories, 'subcategoryId', entry => {
      const parent = subcategories.get(entry.subcategoryId)?.categoryId;
      return hasOnly(entry, ['subcategoryId', 'amount', 'destination']) && unsigned(entry.amount)
        && item.categories.some(category => category.categoryId === parent)
        && (entry.destination === undefined || (categories.get(parent)?.role === 'savings' && destinationValid(entry.destination)));
    }) && Number.isSafeInteger(item.subcategories.reduce((sum, entry) => sum + entry.amount, 0))), 'anggaran');
  expect(unique(finance.transactions, 'id', item => {
    const { type, amount, subcategoryId } = item;
    if (!(TRANSACTION_TYPES.includes(type) || type === 'loan') || !positive(amount) || !financeDate(item.date) || !isoTime(item.createdAt)
      || !wallets.has(item.walletId) || !text(item.note) || !Array.isArray(item.tags) || !item.tags.every(requiredText)
      || new Set(item.tags).size !== item.tags.length
      || (subcategoryId !== undefined && !subcategories.has(subcategoryId))) return false;
    const role = categories.get(subcategories.get(subcategoryId)?.categoryId)?.role;
    if (isCreditWallet(wallets.get(item.walletId)) && (type !== 'expense' || item.loanEventId !== undefined)) return false;
    if (type === 'loan') return !role && hasOnly(item, [...txFields, 'loanId', 'loanEventId', 'loanRole'])
      && ['disbursement', 'payment'].includes(item.loanRole);
    if (['income', 'expense'].includes(type) && item.loanEventId !== undefined) {
      return hasOnly(item, [...txFields, 'loanId', 'loanEventId', 'loanComponent'])
        && (type === 'income' ? subcategoryId === 'loan-interest-income' && role === 'income'
          : subcategoryId === 'loan-interest-cost' && role === 'needs');
    }
    if (type === 'transfer') return hasOnly(item, [...txFields, 'toWalletId']) && !role
      && wallets.has(item.toWalletId) && item.walletId !== item.toWalletId;
    if (type === 'adjustment') return hasOnly(item, [...txFields, 'direction']) && !role
      && ['increase', 'decrease'].includes(item.direction);
    if (type === 'allocation') return hasOnly(item, [...txFields, 'destination'])
      && (!role || role === 'savings') && destinationValid(item.destination);
    return hasOnly(item, txFields) && (!role || (type === 'income' ? role === 'income' : role !== 'income'));
  }), 'transaksi');

  const loanIndex = validateLoanData(finance);
  const creditBalances = new Map(finance.wallets.filter(isCreditWallet).map(wallet => [wallet.id, BigInt(wallet.openingBalance)]));
  if (creditBalances.size) {
    const ordered = [...finance.transactions].sort((a,b) => a.date.localeCompare(b.date)
      || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    for (const entry of ordered) {
      if (creditBalances.has(entry.walletId)) creditBalances.set(entry.walletId, creditBalances.get(entry.walletId) - BigInt(entry.amount));
      if (entry.type === 'transfer' && creditBalances.has(entry.toWalletId)) {
        const balance = creditBalances.get(entry.toWalletId) + BigInt(entry.amount);
        expect(balance <= 0n, 'pembayaran melebihi tagihan kredit');
        creditBalances.set(entry.toWalletId, balance);
      }
    }
  }

  // Validate directional sums before any date-filtered read can exceed safe integer precision.
  const credit = new Map(), debit = new Map(), totals = new Map();
  const assetAllocations = new Map(), goalBalances = new Map(finance.goals.map(goal => [goal.id, goal.openingBalance]));
  for (const entry of finance.transactions) {
    const { type, amount, walletId } = entry;
    const incoming = type === 'loan' ? loanCashIn(loanIndex.get(entry.loanId), entry) : type === 'income' || (type === 'adjustment' && entry.direction === 'increase');
    add(incoming ? credit : debit, walletId, amount);
    if (type === 'transfer') add(credit, entry.toWalletId, amount);
    if (type === 'income' || type === 'expense' || type === 'allocation') add(totals, type, amount);
    if (type === 'allocation') {
      if (entry.destination.type === 'goal') add(goalBalances, entry.destination.id, amount);
      else {
        const rows = assetAllocations.get(entry.destination.id) || [];
        rows.push(entry);
        assetAllocations.set(entry.destination.id, rows);
      }
    }
  }
  checked((totals.get('expense') || 0) + (totals.get('allocation') || 0));
  sumValues(finance.wallets.map(wallet => checked(Math.max(0, wallet.openingBalance + (credit.get(wallet.id) || 0)))));
  const minimumCredit = sumValues(finance.wallets.filter(isCreditWallet)
    .map(wallet => checked(-wallet.openingBalance + (debit.get(wallet.id) || 0))));
  checked(minimumCredit + sumValues(finance.loans.map(loan => loan.openingPrincipal))
    + sumValues(finance.transactions.filter(row => row.type === 'loan' && row.loanRole === 'disbursement').map(row => row.amount)));
  sumValues(finance.wallets.map(wallet => checked(Math.min(0, wallet.openingBalance - (debit.get(wallet.id) || 0)))));
  sumValues(finance.assets.map(asset => {
    const entries = (assetAllocations.get(asset.id) || []).sort((a, b) => a.date.localeCompare(b.date));
    const prefix = [0];
    for (const entry of entries) prefix.push(checked(prefix.at(-1) + entry.amount));
    let maximum = checked(asset.openingCapital + prefix.at(-1));
    for (const valuation of asset.valuations) {
      const earlier = lastMatchingIndex(entries, entry => entry.date <= valuation.date) + 1;
      maximum = Math.max(maximum, checked(valuation.value + (prefix.at(-1) - prefix[earlier])));
    }
    return maximum;
  }));
  return finance;
}

export function sampleFinance(date) {
  const finance = initialFinance();
  const from = periodFor(finance.periodRules, date);
  const prior = shiftPeriod(finance.periodRules, from, -1);
  finance.wallets = [
    { id: 'operational', name: 'Operasional', kind: 'bank', color: 'forest', openingBalance: 4_500_000, sortOrder: 0, lastReconciledOn: date, archivedOn: '' },
    { id: 'daily', name: 'Belanja harian', kind: 'ewallet', color: 'amber', openingBalance: 300_000, sortOrder: 1, lastReconciledOn: '', archivedOn: '' }
  ];
  finance.goals[0].openingBalance = 42_000_000;
  finance.goals.push({
    id: 'course', name: 'Kelas keterampilan', target: 4_000_000, openingBalance: 500_000,
    due: addMonths(date, 4), why: 'Belajar keterampilan baru untuk proyek mandiri.', archivedOn: ''
  });
  finance.assets = [
    { id: 'working-capital', name: 'Modal Kerja & Pengembangan', kind: 'business-capital', openingCapital: 6_000_000, archivedOn: '', valuations: [] },
    { id: 'reserve', name: 'Dana darurat', kind: 'emergency', openingCapital: 3_000_000, archivedOn: '',
      valuations: [{ id: 'reserve-value', date: from.start, value: 3_200_000, createdAt: `${from.start}T12:00:00.000Z` }] }
  ];
  const shares = budgetFor(finance, from.start).categories;
  finance.budgets = [
    { periodStart: prior.start, total: 10_000_000, categories: shares, subcategories: [
      { subcategoryId: 'necessities', amount: 4_000_000 }, { subcategoryId: 'consumption', amount: 1_500_000 },
      { subcategoryId: 'dream-savings', amount: 2_000_000, destination: { type: 'goal', id: MAIN_GOAL_ID } }
    ] },
    { periodStart: from.start, total: 12_000_000, categories: structuredClone(shares), subcategories: [
      { subcategoryId: 'necessities', amount: 4_500_000 }, { subcategoryId: 'consumption', amount: 2_000_000 },
      { subcategoryId: 'dream-savings', amount: 1_500_000, destination: { type: 'goal', id: MAIN_GOAL_ID } },
      { subcategoryId: 'reserve-savings', amount: 900_000, destination: { type: 'asset', id: 'reserve' } }
    ] }
  ];
  const transactions = [
    ['income', 10_000_000, prior.start, 'Gaji periode sebelumnya', { subcategoryId: 'salary' }],
    ['expense', 1_000_000, prior.start, 'Belanja bulanan', { subcategoryId: 'necessities' }],
    ['expense', 650_000, prior.start, 'Makan di luar', { subcategoryId: 'consumption' }],
    ['allocation', 2_000_000, prior.start, 'Setoran target', { subcategoryId: 'dream-savings', destination: { type: 'goal', id: MAIN_GOAL_ID } }],
    ['income', 13_000_000, from.start, 'Pemasukan bulanan', { subcategoryId: 'salary' }],
    ['transfer', 1_500_000, date, 'Dana belanja harian', { toWalletId: 'daily' }],
    ['adjustment', 25_000, date, 'Cocokkan saldo dompet', { walletId: 'daily', direction: 'decrease' }],
    ['expense', 1_100_000, date, 'Belanja kebutuhan rumah', { subcategoryId: 'necessities' }],
    ['expense', 800_000, date, 'Makan dan rekreasi', { walletId: 'daily', subcategoryId: 'consumption' }],
    ['allocation', 1_500_000, date, 'Setoran impian utama', { subcategoryId: 'dream-savings', destination: { type: 'goal', id: MAIN_GOAL_ID } }],
    ['allocation', 500_000, date, 'Setoran dana darurat', { subcategoryId: 'reserve-savings', destination: { type: 'asset', id: 'reserve' } }],
    ['allocation', 300_000, date, 'Tabungan kelas', { destination: { type: 'goal', id: 'course' } }]
  ];
  finance.transactions = transactions.map(([type, amount, day, note, extra], index) => ({
    id: `example-${index + 1}`, type, amount, date: day, note, tags: ['Contoh'], walletId: 'operational',
    createdAt: new Date(Date.parse(day) + index).toISOString(), ...extra
  }));
  return finance;
}
