import { emptyLoans, sampleLoans } from './loan-model.js';
import { addDays, addMonths, dayCount, isDate, today, weekStart } from './dates.js';
import { initialFinance, sampleFinance, validateFinance, summarizeFinance, MAIN_GOAL_ID } from './finance-model.js';

export { DAY_MS, addDays, addMonths, dateSpan, dayCount, formatDate, isDate, today, weekStart } from './dates.js';
export const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0
});
export const integer = new Intl.NumberFormat('id-ID');
export const money = value => rupiah.format(value);
export const categories = ['Keuangan', 'Karier/Bisnis', 'Diri'];
export const tracks = ['Income Drivers', 'Skill & Leverage', 'Ritme & Kesehatan'];
export const streams = ['Gaji Utama', 'Usaha / Proyek Sampingan / Jasa', 'Bonus / Lainnya'];
export const expenseCategories = ['Kebutuhan pokok', 'Konsumtif', 'Pengembangan', 'Lainnya'];
export const buckets = ['Brankas Impian', 'Operasional Hidup', 'Modal Kerja & Pengembangan'];
export const focusAreas = ['Karier', 'Usaha', 'Pendidikan', 'Kesehatan/Keluarga'];
export const uid = () => crypto.randomUUID();

function initialCore() {
  return {
    dark: false,
    profile: {
      birth: '', due: '', name: 'Rp200 juta pertama di usia 24',
      why: 'Membangun ruang untuk pilihan hidupku.', target: 200_000_000, next: 300_000_000
    },
    steps: [], supporting: [], reviews: [], lessons: [],
    phases: [
      { id: 'phase-1', start: 22, end: 24, name: 'Akumulasi Agresif', detail: 'Bangun dana darurat dan percepat tabungan.' },
      { id: 'phase-2', start: 25, end: 27, name: 'Ekspansi Sistem', detail: 'Tumbuhkan sumber pemasukan dan kapasitas kerja.' },
      { id: 'phase-3', start: 28, end: 30, name: 'Kemandirian Finansial', detail: 'Jaga modal dan perluas pilihan hidup.' }
    ],
    principles: [
      'Hindari utang konsumtif.', 'Utamakan kualitas kerja.',
      'Sisihkan untuk impian saat pemasukan diterima.', 'Jaga waktu istirahat.',
      'Tinjau keputusan besar sebelum mengeluarkan uang.'
    ].map((name, index) => ({ id: `principle-${index}`, name })),
    focus: [35, 25, 20, 20],
    simulation: { regular: 5_000_000, extra: 0, annual: 0, purchase: 0 }
  };
}

function initialV2() {
  return { ...initialCore(), version: 2, opening: [0, 0, 0], transactions: [], legacyBalances: [], legacyGoals: [] };
}

export function initialState() {
  return { ...initialCore(), version: 4, finance: initialFinance() };
}

export function sampleData(date = today(), includeLoans = false) {
  const state = initialState();
  state.finance = sampleFinance(date);
  if (includeLoans) sampleLoans(state.finance, date, addMonths(date, 1));
  state.steps = [
    ['Catat satu pengeluaran', 0, 0, 2, [0, 1, 2, 4, 8, 11, 17, 22]],
    ['Kirim satu penawaran proyek', 1, 0, 15, [1, 3, 7, 13]],
    ['Baca dua halaman buku', 2, 1, 5, [0, 2, 3, 6, 9, 16, 23, 25]]
  ].map(([name, category, track, minutes, days]) => ({
    id: uid(), name, cue: '', category: categories[category], track: tracks[track],
    minutes, repeat: 'daily', date: '', done: days.map(day => addDays(date, -day))
  }));
  return state;
}

const text = value => typeof value === 'string';
const whole = value => Number.isSafeInteger(value);
const positive = value => whole(value) && value > 0;
const unsigned = value => whole(value) && value >= 0;
const optionalDate = value => value === '' || isDate(value);
const vector = (value, length, check) => Array.isArray(value) && value.length === length && value.every(check);
const rows = (entries, check) => Array.isArray(entries)
  && entries.every(item => item && text(item.id) && check(item))
  && new Set(entries.map(item => item.id)).size === entries.length;
const balancesValid = value => rows(value, item =>
  text(item.name) && ['asset', 'debt'].includes(item.type) && unsigned(item.amount));
const goalsValid = value => rows(value, item =>
  text(item.name) && text(item.why) && ['net', 'money', 'count'].includes(item.type)
  && positive(item.target) && unsigned(item.current) && optionalDate(item.due));
const oldStepsValid = value => rows(value, item =>
  text(item.name) && text(item.cue) && ['daily', 'once'].includes(item.repeat)
  && Array.isArray(item.done) && item.done.every(isDate));

function migrateV1(data) {
  if (data?.version === 1 && typeof data.dark === 'boolean' && goalsValid(data.goals)
    && balancesValid(data.balances) && oldStepsValid(data.steps)
    && rows(data.notes, x => isDate(x.date) && [x.win, x.learn, x.next].every(text))) {
    const state = initialV2();
    const main = data.goals.find(goal => goal.type !== 'count');
    if (main) {
      Object.assign(state.profile, { name: main.name, why: main.why, due: main.due,
        target: main.target, next: Math.max(state.profile.next, main.target) });
      state.opening[0] = main.type === 'money' ? main.current
        : Math.max(0, data.balances.reduce((total, item) => total + (item.type === 'asset' ? item.amount : -item.amount), 0));
    }
    state.dark = data.dark;
    state.legacyGoals = data.goals;
    state.legacyBalances = data.balances;
    state.steps = data.steps.map(step => ({ ...step, date: '', category: 'Diri', track: tracks[2], minutes: 2 }));
    state.lessons = data.notes.map(note => ({
      id: note.id, date: note.date, name: note.win || 'Refleksi sebelumnya',
      detail: [note.learn, note.next].filter(Boolean).join('\n')
    }));
    return state;
  }
  throw new Error('Cadangan versi 1 tidak valid.');
}

function validateCore(data) {
  const profile = data?.profile, simulator = data?.simulation;
  if (typeof data?.dark !== 'boolean' || !profile || !simulator
    || ![profile.name, profile.why].every(text) || ![profile.birth, profile.due].every(optionalDate)
    || !positive(profile.target) || !positive(profile.next) || profile.next < profile.target
    || !vector(data.focus, 4, value => unsigned(value) && value <= 100)
    || !oldStepsValid(data.steps) || !data.steps.every(step => optionalDate(step.date) && categories.includes(step.category)
      && tracks.includes(step.track) && positive(step.minutes))
    || !rows(data.supporting, x => text(x.name) && typeof x.done === 'boolean')
    || !rows(data.reviews, x => isDate(x.date) && weekStart(x.date) === x.date && [x.win, x.learn, x.next].every(text))
    || new Set(data.reviews.map(x => x.date)).size !== data.reviews.length
    || !rows(data.lessons, x => isDate(x.date) && text(x.name) && text(x.detail))
    || !rows(data.phases, x => text(x.name) && text(x.detail) && positive(x.start) && positive(x.end) && x.start <= x.end && x.end <= 120)
    || !rows(data.principles, x => text(x.name))
    || !unsigned(simulator.purchase) || !whole(simulator.regular) || simulator.regular < 1_000_000 || simulator.regular > 25_000_000
    || !unsigned(simulator.extra) || simulator.extra > 20_000_000 || !unsigned(simulator.annual) || simulator.annual > 12) {
    throw new Error('Invalid backup');
  }
}

function migrateV2(data) {
  if (!vector(data.opening, 3, unsigned) || !balancesValid(data.legacyBalances) || !goalsValid(data.legacyGoals)
    || !rows(data.transactions, item => positive(item.amount) && isDate(item.date) && text(item.note)
      && (item.type === 'income' ? streams : item.type === 'expense' ? expenseCategories
        : item.type === 'allocation' ? [buckets[0]] : []).includes(item.category))) {
    throw new Error('Cadangan versi 2 tidak valid.');
  }
  const { opening, transactions, legacyGoals, legacyBalances, ...preserved } = data;
  const finance = initialFinance();
  finance.goals[0].openingBalance = opening[0];
  if (opening[1] || transactions.length) {
    finance.wallets.push({
      id: 'operational', name: 'Operasional', kind: 'other', color: 'forest',
      openingBalance: opening[1], sortOrder: 0, lastReconciledOn: '', archivedOn: ''
    });
  }
  if (opening[2]) {
    finance.assets.push({
      id: 'working-capital', name: buckets[2], kind: 'business-capital',
      openingCapital: opening[2], archivedOn: '', valuations: []
    });
  }
  finance.transactions = transactions.map(({ id, type, amount, date, note, category }, index) => {
    const entry = {
      id, type, amount, date, note, walletId: 'operational', tags: [],
      createdAt: new Date(Date.parse(date) + index).toISOString()
    };
    if (type === 'allocation') return { ...entry, destination: { type: 'goal', id: MAIN_GOAL_ID } };
    return { ...entry, subcategoryId: finance.subcategories.find(row => row.name === category).id };
  });
  if (legacyGoals.length || legacyBalances.length) finance.legacyArchive = { goals: legacyGoals, balances: legacyBalances };
  return { ...preserved, version: 3, finance };
}

export function readBackup(data) {
  if (![1, 2, 3, 4].includes(data?.version)) throw new Error('Versi cadangan tidak didukung.');
  const input = data.version === 1 ? migrateV1(data) : data;
  validateCore(input);
  const previous = input.version === 2 ? migrateV2(input) : input;
  if (previous.version === 3 && (!previous.finance || ['loans','counterparties','loanClosures']
    .some(key => Object.hasOwn(previous.finance, key)))) {
    // Internal v2 conversion starts from the current empty finance factory.
    if (input.version !== 2) throw new Error('Struktur cadangan versi 3 tidak valid.');
  }
  const state = previous.version === 3 ? { ...previous, version: 4, finance: { ...previous.finance, ...emptyLoans() } } : previous;
  if (['opening', 'transactions', 'legacyGoals', 'legacyBalances'].some(key => Object.hasOwn(state, key))) {
    throw new Error('Cadangan berisi data keuangan lama.');
  }
  validateFinance(state.finance);
  const archive = state.finance.legacyArchive;
  if (archive && (!balancesValid(archive.balances) || !goalsValid(archive.goals))) {
    throw new Error('Arsip keuangan tidak valid.');
  }
  return state;
}

export const sum = records => records.reduce((total, item) => total + item.amount, 0);
export const isDone = (step, date) => step.repeat === 'once' ? step.done.length > 0 : step.done.includes(date);
export function activity(steps) {
  const counts = {};
  for (const step of steps) for (const date of new Set(step.done)) counts[date] = (counts[date] || 0) + 1;
  return counts;
}
export function consecutive(counts, date) {
  let cursor = counts[date] ? date : addDays(date, -1);
  let total = 0;
  while (counts[cursor]) {
    total++;
    cursor = addDays(cursor, -1);
  }
  return total;
}
export function finances(state, date) {
  const summary = summarizeFinance(state.finance, date);
  const month = date.slice(0, 7);
  const currentMonth = summary.months.get(month);
  const mainGoalBalance = summary.goals.get(MAIN_GOAL_ID);
  const first = summary.firstMainAllocation;
  const periods = first ? 1 + (Number(month.slice(0, 4)) - Number(first.slice(0, 4))) * 12
    + Number(month.slice(5)) - Number(first.slice(5, 7)) : 0;
  return {
    ...summary,
    mainGoalBalance,
    mainAllocationThisMonth: currentMonth?.mainAllocated || 0,
    average: periods ? summary.mainAllocated / periods : 0
  };
}
export function plan(profile, balance, allocated, date) {
  const due = profile.due || (profile.birth ? addMonths(profile.birth, 288) : '');
  const days = due ? dayCount(date, due) : null;
  const gap = Math.max(0, profile.target - balance);
  const monthEnd = addMonths(date.slice(0, 7) + '-01', 1);
  const monthStart = date.slice(0, 7) + '-01';
  const monthDays = dayCount(monthStart, monthEnd);
  const daysFromStart = due ? dayCount(monthStart, due) : null;
  const startGap = Math.max(0, profile.target - (balance - allocated));
  const monthGoal = daysFromStart === null ? null : daysFromStart <= 0 ? startGap
    : Math.ceil(startGap * Math.min(1, monthDays / daysFromStart));
  const monthly = days === null ? null : days > 0 ? Math.ceil(gap / (days / 30.4375)) : gap;
  return { due, days, gap, monthGoal, monthly };
}
export function project(start, contribution, annual, target, date) {
  let balance = start;
  const rate = Math.pow(1 + annual / 100, 1 / 12) - 1;
  if (balance >= target) return { months: 0, date };
  if (contribution <= 0 && (!rate || balance <= 0)) return null;
  for (let month = 1; month <= 1200; month++) {
    balance = balance * (1 + rate) + contribution;
    if (balance >= target) return { months: month, date: addMonths(date, month) };
  }
  return null;
}
export function curve(start, contribution, annual, months) {
  const rate = Math.pow(1 + annual / 100, 1 / 12) - 1;
  const points = [start];
  for (let month = 1; month <= months; month++) points.push(points[month - 1] * (1 + rate) + contribution);
  return points;
}
