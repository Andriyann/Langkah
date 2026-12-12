import assert from 'node:assert/strict';
import { addDays, initialState, sampleData, readBackup, finances } from '../src/model.js';
import {
  MAIN_GOAL_ID, budgetFor, categorizeTransaction, distributeBudget, initialFinance, materializeBudget,
  periodFor, savingsRate, schedulePeriodRule, shiftPeriod, summarizeFinance, validateFinance
} from '../src/finance-model.js';
import { deleteWallet, filteredTransactions, moveWalletHistory, moveWalletOrder, needsReconciliation, reconcileWallet, saveTransaction, saveWallet, setWalletArchived, transactionImpact } from '../src/finance-actions.js';

const date = '2026-12-11';
const timestamp = '2026-12-11T12:00:00.000Z';
const wallet = (id, openingBalance) => ({ id, name: id, kind: 'bank', color: 'forest',
  openingBalance, sortOrder: 0, lastReconciledOn: '', archivedOn: '' });
const tx = (id, type, amount, attributes = {}) => ({ id, type, amount, date, createdAt: timestamp,
  walletId: 'wallet-a', note: '', tags: [], ...attributes });
const finance = initialFinance();
finance.wallets = [wallet('wallet-a', 2_000), wallet('wallet-b', 300)];
finance.goals[0].openingBalance = 100;
finance.assets = [{
  id: 'reserve', name: 'Dana darurat', kind: 'emergency', archivedOn: '', openingCapital: 700,
  valuations: [{ id: 'valuation-1', date: '2026-12-10', value: 830, createdAt: timestamp }]
}];
finance.budgets = [{
  periodStart: '2026-12-01', total: 2_000, categories: budgetFor(finance, '2026-12-01').categories,
  subcategories: [
    { subcategoryId: 'necessities', amount: 800 },
    { subcategoryId: 'dream-savings', amount: 250, destination: { type: 'goal', id: MAIN_GOAL_ID } },
    { subcategoryId: 'reserve-savings', amount: 150, destination: { type: 'asset', id: 'reserve' } }
  ]
}];
finance.transactions = [
  tx('income', 'income', 1_500, { subcategoryId: 'salary' }),
  tx('expense', 'expense', 800, { subcategoryId: 'necessities' }),
  tx('transfer', 'transfer', 600, { toWalletId: 'wallet-b' }),
  tx('adjust-up', 'adjustment', 90, { direction: 'increase' }),
  tx('adjust-down', 'adjustment', 50, { direction: 'decrease', walletId: 'wallet-b' }),
  categorizeTransaction(finance, tx('goal', 'expense', 250, { subcategoryId: 'dream-savings' })),
  categorizeTransaction(finance, tx('asset', 'expense', 125, { date: '2026-12-10', subcategoryId: 'reserve-savings' })),
  categorizeTransaction(finance, tx('asset-later', 'expense', 75, { subcategoryId: 'reserve-savings' })),
  tx('future', 'income', 90_000, { date: '2026-12-12' })
];

validateFinance(finance);
const summary = summarizeFinance(finance, date);
assert.equal(summary.wallets.get('wallet-a'), 1740);
assert.equal(summary.wallets.get('wallet-b'), 850);
assert.equal(summary.walletTotal, 2590);
assert.equal(summary.income, 1500);
assert.equal(summary.expense, 800);
assert.equal(summary.saved, 450);
assert.equal(summary.rate, 30);
assert.equal(summary.period.days.get(date).entries, 7);
assert.equal(summary.goals.get(MAIN_GOAL_ID), 350);
assert.deepEqual({
  capital: summary.assets.get('reserve').capital,
  value: summary.assets.get('reserve').value,
  profit: summary.assets.get('reserve').profit
}, { capital: 900, value: 905, profit: 5 });
const dayBeforeValuation = summarizeFinance(finance, '2026-12-09');
assert.equal(dayBeforeValuation.assets.get('reserve').value, 700);
assert.equal(dayBeforeValuation.assets.get('reserve').profit, null);
assert.deepEqual(summary.budget.categories.get('needs'), { budgeted: 1000, spent: 800, remaining: 200, status: 'warning', unassigned: 200 });
assert.equal(summary.budget.subcategories.get('reserve-savings').status, 'over');
assert.equal(summary.budget.categories.get('savings').remaining, -50);
assert.equal(summary.budget.spendable, 800);
assert.equal(summary.budget.dailyRemaining, 38);
assert.equal(savingsRate(0, 300), null);
assert.deepEqual([...distributeBudget(101, [{ categoryId: 'a', shareBps: 5000 }, { categoryId: 'b', shareBps: 5000 }])], [['a', 51], ['b', 50]]);
assert.equal([...distributeBudget(Number.MAX_SAFE_INTEGER, finance.budgets[0].categories).values()].reduce((sum, amount) => sum + amount, 0), Number.MAX_SAFE_INTEGER);
console.log('✓ Saldo, transfer, pencocokan, alokasi, aset, budget, dan rasio.');

const copied = materializeBudget(finance, '2027-01-01');
assert.equal(copied.budgets[1].total, 2000);
copied.budgets[1].subcategories[0].amount = 500;
assert.equal(finance.budgets[0].subcategories[0].amount, 800);
const linked = structuredClone(finance);
linked.budgets[0].subcategories[1].destination = { type: 'asset', id: 'reserve' };
assert.equal(summarizeFinance(linked, date).goals.get(MAIN_GOAL_ID), 350);
assert.equal(categorizeTransaction(linked, tx('future-link', 'expense', 10, { subcategoryId: 'dream-savings' })).destination.type, 'asset');
linked.assets[0].archivedOn = date;
assert.throws(() => categorizeTransaction(linked, tx('archived-link', 'expense', 10, { subcategoryId: 'dream-savings' })), /diarsipkan/);
const rules = schedulePeriodRule(initialFinance(), date, 24).periodRules;
assert.deepEqual(periodFor(rules, date), { start: '2026-12-01', end: '2027-01-01' });
assert.deepEqual(periodFor(rules, '2027-01-08'), { start: '2027-01-01', end: '2027-01-24' });
assert.deepEqual(shiftPeriod(rules, periodFor(rules, '2027-01-25'), -1), { start: '2027-01-01', end: '2027-01-24' });
assert.deepEqual([...distributeBudget(2000, [{ categoryId: 'a', shareBps: 4000 }]).values()], [800]);
const wants = structuredClone(finance);
wants.transactions.push(tx('wants-before', 'expense', 600, { date: '2026-11-10', subcategoryId: 'consumption' }),
  tx('wants-late', 'expense', 4000, { date: '2026-11-15', subcategoryId: 'consumption' }),
  tx('wants-now', 'expense', 750, { subcategoryId: 'consumption' }));
assert.equal(summarizeFinance(wants, date).creep, 25);
console.log('✓ Periode lintas tahun, transisi tanggal mulai, salinan budget, tujuan historis, dan pembanding Keinginan.');

const { finance: _finance, ...base } = initialState();
const v2 = {
  ...base, version: 2, dark: true, opening: [42_000_000, 4_500_000, 6_000_000], legacyBalances: [], legacyGoals: [],
  steps: [{ id: 'step', name: 'Langkah lama', cue: '', date: '', repeat: 'once', category: 'Diri',
    track: 'Ritme & Kesehatan', minutes: 2, done: [date] }],
  transactions: [
    { id: 'i', type: 'income', amount: 13_000_000, category: 'Gaji Utama', date, note: 'Gaji' },
    { id: 'e', type: 'expense', amount: 5_000_000, category: 'Kebutuhan pokok', date, note: 'Belanja' },
    { id: 'a', type: 'allocation', amount: 7_000_000, category: 'Brankas Impian', date, note: 'Impian' }
  ]
};
const original = structuredClone(v2);
const migrated = readBackup(v2);
assert.deepEqual(v2, original);
assert.equal(migrated.version, 4);
for (const key of ['profile', 'dark', 'steps', 'supporting', 'reviews', 'lessons', 'phases', 'principles', 'focus', 'simulation']) {
  assert.deepEqual(migrated[key], v2[key]);
}
const migratedSummary = finances(migrated, date);
assert.deepEqual([migratedSummary.mainGoalBalance, migratedSummary.walletTotal, migratedSummary.assetValueTotal],
  [49_000_000, 5_500_000, 6_000_000]);
assert.equal(finances(migrated, date).income, 13_000_000);
assert.equal(finances(migrated, date).expense, 5_000_000);
assert.equal(migratedSummary.mainAllocationThisMonth, 7_000_000);
assert.equal(finances(migrated, addDays(date, 31)).average, 3_500_000);
assert.equal(readBackup(migrated), migrated);
assert.deepEqual(readBackup({ ...v2, opening: [0, 0, 0], transactions: [] }).finance.wallets, []);
const v1 = readBackup({ version: 1, dark: true, steps: [], notes: [], balances: [],
  goals: [{ id: 'a', name: 'Lama', why: '', type: 'money', target: 200, current: 70, due: '' }] });
assert.equal(v1.finance.goals[0].openingBalance, 70);
assert.equal(v1.finance.legacyArchive.goals.length, 1);
assert.equal(readBackup(JSON.parse(JSON.stringify(sampleData(date)))).finance.wallets.length, 2);
console.log('✓ Migrasi v1/v2, rekonsiliasi contoh v2, cadangan baru, dan data non-keuangan.');

const invalid = [
  data => { data.finance.transactions[0].walletId = 'missing'; },
  data => { data.finance.transactions[0].amount = 1.5; },
  data => { data.finance.transactions[0].date = '2026-02-29'; },
  data => { data.finance.transactions[0].catalog = 'unknown'; },
  data => { data.finance.transactions[0].tags = ['a', 'a']; },
  data => { data.finance.transactions[2].toWalletId = 'wallet-a'; },
  data => { data.finance.transactions[2].toWalletId = 'missing'; },
  data => { data.finance.transactions[3].direction = 'wrong'; },
  data => { data.finance.transactions[5].destination.id = 'missing'; },
  data => { data.finance.transactions[5].subcategoryId = 'missing'; },
  data => { data.finance.transactions[5].destination.type = 'other'; },
  data => { data.finance.budgets[0].subcategories[0].destination = { type: 'goal', id: MAIN_GOAL_ID }; },
  data => { data.finance.wallets[1].id = data.finance.wallets[0].id; },
  data => { data.finance.goals[0].name = 'Duplikat profil'; },
  data => { data.finance.budgets[0].periodStart = '2026-12-02'; },
  data => { data.finance.budgets[0].categories[0].shareBps = 9000; },
  data => { data.finance.periodRules.push({ effectiveFrom: '2026-12-25', startDay: 25 }); },
  data => { data.finance.wallets[0].openingBalance = Number.MAX_SAFE_INTEGER; },
  data => { data.finance.assets[0].valuations[0].value = Number.MAX_SAFE_INTEGER; }
];
for (const breakData of invalid) {
  const state = { ...initialState(), finance: structuredClone(finance) };
  breakData(state);
  assert.throws(() => readBackup(state), /tidak valid|batas rupiah/);
}
const withOpening = readBackup({ ...v2, opening: [100, 200, 300], transactions: [] }).finance;
const openingSummary = finances({ ...initialState(), finance: withOpening }, date);
assert.deepEqual([openingSummary.mainGoalBalance, openingSummary.walletTotal, openingSummary.assetValueTotal], [100, 200, 300]);
const viaForm = saveTransaction(withOpening, {
  type: 'expense', walletId: 'operational', subcategoryId: 'consumption', amount: 50, date, note: 'Snack', tags: ['uji']
}, null, { id: 'entry', createdAt: timestamp });
assert.equal(readBackup({ ...initialState(), finance: viaForm }).finance.budgets.length, 1);
assert.equal(viaForm.transactions[0].subcategoryId, 'consumption');
const many = initialFinance();
many.wallets.push(wallet('wallet-a', 0));
many.transactions = Array.from({ length: 5000 }, (_, index) => tx(`many-${index}`, 'income', 1));
assert.equal(summarizeFinance(validateFinance(many), date).walletTotal, 5000);
console.log(`✓ ${invalid.length} cadangan rusak ditolak, saldo awal lama, dan penghitungan 5.000 transaksi.`);

const withThirdWallet = saveWallet(finance, { name: '  Tabungan  ', kind: 'bank', color: 'blue', openingBalance: 10 }, null, 'wallet-c');
assert.equal(withThirdWallet.wallets[2].name, 'Tabungan');
assert.equal(needsReconciliation({ lastReconciledOn: '2026-11-27' }, date), false);
assert.equal(needsReconciliation({ lastReconciledOn: '2026-11-26' }, date), true);
assert.equal(moveWalletOrder(withThirdWallet, 'wallet-c', -1).wallets[2].sortOrder, 1);
assert.throws(() => moveWalletHistory(withThirdWallet, 'wallet-a', 'wallet-b'), /transfer/);
assert.throws(() => deleteWallet(withThirdWallet, 'wallet-a'), /pindahkan|arsipkan/i);
const archived = setWalletArchived(withThirdWallet, 'wallet-a', date);
assert.equal(summarizeFinance(archived, date).walletTotal, 2600);
const moved = validateFinance(moveWalletHistory(withThirdWallet, 'wallet-a', 'wallet-c'));
assert.equal(moved.wallets.some(item => item.id === 'wallet-a'), false);
assert.equal(moved.transactions.length, withThirdWallet.transactions.length);
assert.equal(summarizeFinance(moved, date).walletTotal, 2600);
assert.equal(moved.transactions.find(item => item.type === 'transfer').walletId, 'wallet-c');
const matched = reconcileWallet(withThirdWallet, 'wallet-a', date, 1740, 1740, { id: 'no-delta', createdAt: timestamp });
assert.equal(matched.transactions.length, withThirdWallet.transactions.length);
assert.equal(matched.wallets[0].lastReconciledOn, date);
const corrected = validateFinance(reconcileWallet(withThirdWallet, 'wallet-a', date, 1500, 1740, { id: 'delta', createdAt: timestamp }));
assert.equal(corrected.transactions.at(-1).direction, 'decrease');
assert.equal(summarizeFinance(corrected, date).income, 1500);
assert.throws(() => reconcileWallet(corrected, 'wallet-a', date, 1700, 1740, { id: 'stale', createdAt: timestamp }), /Saldo tercatat berubah/);
const savedAllocation = saveTransaction(finance, {
  type: 'expense', amount: 75, date, walletId: 'wallet-a', subcategoryId: 'dream-savings', note: '  Catatan  ', tags: ['uji', 'uji']
}, null, { id: 'allocation-from-form', createdAt: timestamp });
assert.deepEqual(savedAllocation.transactions.at(-1).destination, { type: 'goal', id: MAIN_GOAL_ID });
assert.deepEqual(savedAllocation.transactions.at(-1).tags, ['uji']);
assert.equal(savedAllocation.transactions.at(-1).note, 'Catatan');
const transfer = finance.transactions.find(item => item.type === 'transfer');
assert.equal(transactionImpact(transfer), 0);
assert.equal(transactionImpact(transfer, 'wallet-b'), 600);
const filterDefaults = { search: '', wallet: '', type: '', subcategory: '', tag: '', time: 'all', from: '', to: '' };
assert.deepEqual(filteredTransactions(savedAllocation.transactions, {
  ...filterDefaults, search: 'CATATAN', wallet: 'wallet-a', type: 'allocation', subcategory: 'dream-savings', tag: 'uji', time: 'custom', from: date, to: date
}, periodFor(finance.periodRules, date)).map(item => item.id), ['allocation-from-form']);
console.log('✓ Dompet: urutan, arsip, pindah riwayat, pencocokan, transaksi tertaut, dan filter.');

const { archiveBudgetSubcategory, renameBudgetCategory, saveBudgetPlan, saveBudgetSubcategory } =
  await import('../src/budget-actions.js');
const june = '2026-06-01';
const settings = schedulePeriodRule(initialFinance(), june, 28);
assert.deepEqual(periodFor(settings.periodRules, '2026-07-02'), { start: '2026-07-01', end: '2026-07-28' });
assert.deepEqual(periodFor(settings.periodRules, '2026-07-28'), { start: '2026-07-28', end: '2026-08-28' });
assert.throws(() => schedulePeriodRule(settings, june, 29), /1–28/);
assert.deepEqual(schedulePeriodRule(settings, june, 1).periodRules, initialFinance().periodRules);
const futurePlan = saveBudgetPlan(settings, '2026-07-01', 2000, { needs: 5000, wants: 3000, savings: 2000 });
assert.equal(schedulePeriodRule(futurePlan, june, 28), futurePlan);
assert.throws(() => schedulePeriodRule(futurePlan, june, 24), /mendatang/);
const custom = saveBudgetPlan(finance, '2026-12-01', 2500, { needs: 5250, wants: 2250, savings: 2000 });
const stateWithPlan = summarizeFinance(validateFinance(custom), date);
assert.equal(stateWithPlan.budget.unassigned, 125);
assert.equal(stateWithPlan.budget.budgetRemaining, 1250);
assert.throws(() => saveBudgetPlan(finance, '2026-12-01', 1000, { needs: 8000, wants: 3000, savings: 0 }), /100%/);
assert.throws(() => saveBudgetPlan(finance, '2026-12-02', 1000, { needs: 5000, wants: 3000, savings: 2000 }), /Batas periode/);
const renamed = renameBudgetCategory(custom, 'needs', 'Kebutuhan rutin');
assert.equal(renamed.categories[0].name, 'Kebutuhan rutin');
const linkDraft = { name: 'Tabungan bulanan', icon: 'target', amount: 500, destination: { type: 'goal', id: MAIN_GOAL_ID } };
assert.throws(() => saveBudgetSubcategory(renamed, '2026-12-01', 'needs', linkDraft, null, 'bad-needs'), /hanya tersedia/);
assert.throws(() => saveBudgetSubcategory(renamed, '2026-12-01', 'savings', { ...linkDraft,
  destination: { type: 'asset', id: 'missing' } }, null, 'bad-target'), /masih aktif/);
const link = validateFinance(saveBudgetSubcategory(renamed, '2026-12-01', 'savings', linkDraft, null, 'monthly-saving'));
assert.equal(budgetFor(link, '2027-01-01').subcategories.find(row => row.subcategoryId === 'monthly-saving').amount, 500);
const unlinked = saveBudgetSubcategory(link, '2026-12-01', 'savings', { ...linkDraft, destination: undefined }, 'monthly-saving');
assert.equal(budgetFor(unlinked, '2026-12-01').subcategories.find(row => row.subcategoryId === 'monthly-saving').destination, undefined);
assert.equal(unlinked.transactions, finance.transactions);
const archive = validateFinance(archiveBudgetSubcategory(link, 'monthly-saving', date));
assert.equal(budgetFor(archive, '2026-12-01').subcategories.some(row => row.subcategoryId === 'monthly-saving'), true);
assert.equal(budgetFor(archive, '2027-01-01').subcategories.some(row => row.subcategoryId === 'monthly-saving'), false);
const noCategory = { ...finance, transactions: [...finance.transactions, tx('no-category', 'expense', 50)] };
assert.equal(summarizeFinance(noCategory, date).period.uncategorizedExpense, 50);
console.log('✓ Budget: perubahan hari mulai, pembagian, salinan mandiri, tautan/arsip, dan pengeluaran tanpa kategori.');

const { addValuation, removeValuation, saveAdditionalGoal, saveAsset, savePrimaryGoal, setWealthArchived } =
  await import('../src/wealth-actions.js');
const goalsAndAssets = { ...initialState(), finance: structuredClone(finance) };
const primary = goalsAndAssets.finance.goals.find(item => item.id === MAIN_GOAL_ID);
const draft = { name: 'Impian bersama', why: 'Ruang tumbuh', target: 1000, next: 1500, due: '2027-07-24', openingBalance: 200 };
const primaryChanged = readBackup(savePrimaryGoal(goalsAndAssets, draft, goalsAndAssets.profile, primary));
assert.equal(primaryChanged.profile.name, draft.name);
assert.equal(primaryChanged.profile.birth, goalsAndAssets.profile.birth);
assert.deepEqual(primaryChanged.finance.goals.find(item => item.id === MAIN_GOAL_ID),
  { id: MAIN_GOAL_ID, openingBalance: 200, archivedOn: '' });
assert.equal(finances(primaryChanged, date).mainGoalBalance, 450);
assert.equal(finances(primaryChanged, date).mainAllocationThisMonth, 250);
assert.throws(() => savePrimaryGoal(primaryChanged, draft, goalsAndAssets.profile, primary), /Profil impian berubah/);
assert.throws(() => setWealthArchived(primaryChanged.finance, 'goal', MAIN_GOAL_ID, date), /selalu aktif/);
assert.throws(() => saveAdditionalGoal(primaryChanged.finance, draft, null, MAIN_GOAL_ID), /tujuan utama/);

const extraGoal = saveAdditionalGoal(primaryChanged.finance, { ...draft, name: 'Kelas' }, null, 'course');
const allocated = saveTransaction(extraGoal, {
  type: 'allocation', walletId: 'wallet-a', amount: 50, date, note: '', tags: [], destination: { type: 'goal', id: 'course' }
}, null, { id: 'course-fund', createdAt: timestamp });
assert.equal(summarizeFinance(allocated, date).goals.get('course'), 250);
const archivedGoal = validateFinance(setWealthArchived(allocated, 'goal', 'course', date));
assert.equal(summarizeFinance(archivedGoal, date).goals.get('course'), 250);
assert.equal(archivedGoal.transactions, allocated.transactions);
assert.equal(validateFinance(setWealthArchived(archivedGoal, 'goal', 'course', '')).goals.at(-1).archivedOn, '');

const newAsset = saveAsset(allocated, { name: 'Emas', kind: 'gold', openingCapital: 300 }, null, 'gold');
const fundedAsset = saveTransaction(newAsset, {
  type: 'allocation', walletId: 'wallet-a', amount: 50, date, note: '', tags: [], destination: { type: 'asset', id: 'gold' }
}, null, { id: 'gold-fund', createdAt: timestamp });
assert.equal(summarizeFinance(fundedAsset, date).assets.get('gold').profit, null);
const marked = validateFinance(addValuation(fundedAsset, 'gold', { date, value: 0 }, date, { id: 'gold-v1', createdAt: timestamp }));
assert.deepEqual([summarizeFinance(marked, date).assets.get('gold').value, summarizeFinance(marked, date).assets.get('gold').profit], [0, -350]);
assert.throws(() => addValuation(marked, 'gold', { date: '2026-12-12', value: 500 }, date,
  { id: 'future', createdAt: timestamp }), /melewati/);
const laterMark = validateFinance(addValuation(marked, 'gold', { date, value: 500 }, date,
  { id: 'gold-v2', createdAt: '2026-12-11T12:00:01.000Z' }));
assert.equal(summarizeFinance(laterMark, date).assets.get('gold').profit, 150);
const removed = removeValuation(laterMark, 'gold', 'gold-v2');
assert.equal(summarizeFinance(removed, date).assets.get('gold').value, 0);
assert.throws(() => addValuation(setWealthArchived(removed, 'asset', 'gold', date), 'gold', { date, value: 10 }, date,
  { id: 'blocked', createdAt: timestamp }), /Aktifkan aset/);
console.log('✓ Tujuan & Aset: profil tunggal, alokasi, arsip/pulihkan, penilaian nol, untung/rugi, dan urutan penilaian.');

const { financialHealth, reportFor, reportPeriods, transactionsCsv } = await import('../src/finance-report.js');
const reportFinance = structuredClone(finance);
reportFinance.transactions.push(
  tx('last-i', 'income', 1000, { date: '2026-11-08' }),
  tx('last-e', 'expense', 300, { date: '2026-11-10' }),
  tx('last-a', 'allocation', 100, { date: '2026-11-10', destination: { type: 'goal', id: MAIN_GOAL_ID } })
);
const reporting = summarizeFinance(validateFinance(reportFinance), date);
const selectedPeriod = periodFor(reportFinance.periodRules, date);
const report = reportFor(reportFinance, reporting.periods, selectedPeriod, date);
assert.deepEqual([report.saved, report.income, report.expense, report.rate, report.net], [450, 1500, 800, 30, 700]);
assert.deepEqual(report.changes.income, { amount: 500, percent: 50 });
assert.deepEqual(report.previous, { income: 1000, expense: 300, saved: 100 });
assert.equal(report.oldRate, 10);
assert.equal(report.trend.length, 6);
assert.equal(report.trend[0].start, '2026-07-01');
assert.equal(report.averageExpense, 73);
assert.deepEqual(report.highest, { date, amount: 800 });
assert.equal(report.spendingDays, 1);
assert.equal(report.incomeSources.get('Gaji Utama'), 1500);
assert.equal(report.expenseSources.get('Kebutuhan pokok'), 800);
const health = financialHealth(reportFinance, reporting, selectedPeriod, date);
assert.deepEqual([health.savingsScore, health.emergencyScore, health.budgetScore, health.score], [24, 30, 20, 74]);
const emptyFinance = initialFinance();
const emptySummary = summarizeFinance(emptyFinance, date);
assert.equal(reportFor(emptyFinance, emptySummary.periods, selectedPeriod, date).rate, null);
assert.equal(financialHealth(emptyFinance, emptySummary, selectedPeriod, date).score, null);
assert.equal(reportPeriods(emptyFinance.periodRules, periodFor(emptyFinance.periodRules, '0001-01-01')).length, 1);
const csvState = initialState();
csvState.finance = structuredClone(reportFinance);
csvState.finance.transactions.push(tx('formula', 'expense', 45, { note: '=1+1, "catatan"\nbaris', tags: [' +1', '＝1+1'] }));
const csv = transactionsCsv(csvState, selectedPeriod, date);
assert.ok(csv.startsWith('\uFEFF"Tanggal","Jenis","Nominal (Rp)"'));
assert.match(csv, /"Pengeluaran",45,/);
assert.ok(csv.includes('"\'=1+1, ""catatan""\nbaris"'));
assert.ok(csv.includes('"\' +1 | ＝1+1"'));
const fullwidth = transactionsCsv({ ...csvState, finance: { ...csvState.finance, transactions: [
  tx('fullwidth', 'expense', 10, { note: '　＝1+1' })
] } }, selectedPeriod, date);
assert.ok(fullwidth.includes('"\'　＝1+1"'));
assert.equal(csv.includes('2026-11-10'), false);
assert.equal(csv.includes('2026-12-12'), false);
assert.ok(csv.endsWith('\r\n'));
console.log('✓ Laporan: pembanding, tren, rata-rata dan hari terboros, skor kesehatan, batas periode, dan CSV aman untuk spreadsheet.');

const { allocationPath, completedGoals } = await import('../src/finance-motion.js');
assert.equal(allocationPath({ ...initialState(), finance }, 'transfer', date), null);
assert.equal(allocationPath({ ...initialState(), finance }, 'goal', addDays(date, -1)), null);
const pathState = { ...initialState(), finance };
assert.deepEqual(allocationPath(pathState, 'goal', date), {
  id: 'goal', amount: 250, wallet: 'wallet-a', category: 'Setoran impian',
  target: pathState.profile.name, kind: 'goal'
});
assert.equal(allocationPath(pathState, 'asset', date).target, 'Dana darurat');
const goalSnapshot = { ...primaryChanged, profile: { ...primaryChanged.profile, target: 450 } };
assert.deepEqual(completedGoals(goalSnapshot, finances(goalSnapshot, date).goals), [
  { id: MAIN_GOAL_ID, name: goalSnapshot.profile.name, archived: false }
]);
assert.deepEqual(completedGoals(primaryChanged, finances(primaryChanged, date).goals), []);
console.log('✓ Motion: jalur alokasi bersumber dari transaksi yang sudah tercatat; status tujuan memakai saldo dan target aktual.');
