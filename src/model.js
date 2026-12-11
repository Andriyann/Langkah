export const DAY_MS = 86_400_000;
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

export function today() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
export const dayCount = (start, end) => Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS);
export function addDays(date, days) {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}
export function addMonths(date, months) {
  const [year, month, day] = date.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(last, day));
  return next.toISOString().slice(0, 10);
}
export const formatDate = (date, options = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  date ? new Intl.DateTimeFormat('id-ID', { ...options, timeZone: 'UTC' }).format(new Date(date)) : '—';
export function weekStart(date) {
  return addDays(date, -((new Date(date).getUTCDay() + 6) % 7));
}
export function dateSpan(start, end) {
  if (!start || !end || start > end) return null;
  const a = new Date(start), b = new Date(end);
  let months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  if (addMonths(start, months) > end) months--;
  return { years: Math.floor(months / 12), months: months % 12, days: dayCount(addMonths(start, months), end) };
}

export function initialState() {
  return {
    version: 2, dark: false,
    profile: {
      birth: '', due: '', name: 'Rp200 juta pertama di usia 24',
      why: 'Membangun ruang untuk pilihan hidupku.', target: 200_000_000, next: 300_000_000
    },
    opening: [0, 0, 0],
    steps: [], transactions: [], supporting: [], reviews: [], lessons: [],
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
    simulation: { regular: 5_000_000, extra: 0, annual: 0, purchase: 0 },
    legacyBalances: [], legacyGoals: []
  };
}

export function sampleData(date = today()) {
  const state = initialState();
  state.opening = [42_000_000, 4_500_000, 6_000_000];
  state.steps = [
    ['Catat satu pengeluaran', 0, 0, 2, [0, 1, 2, 4, 8, 11, 17, 22]],
    ['Kirim satu penawaran proyek', 1, 0, 15, [1, 3, 7, 13]],
    ['Baca dua halaman buku', 2, 1, 5, [0, 2, 3, 6, 9, 16, 23, 25]]
  ].map(([name, category, track, minutes, days]) => ({
    id: uid(), name, cue: '', category: categories[category], track: tracks[track],
    minutes, repeat: 'daily', date: '', done: days.map(day => addDays(date, -day))
  }));
  state.transactions = [
    ['income', 10_000_000, streams[0]],
    ['income', 3_000_000, streams[1]],
    ['expense', 4_200_000, expenseCategories[0]],
    ['expense', 800_000, expenseCategories[1]],
    ['allocation', 7_000_000, buckets[0]]
  ].map(([type, amount, category]) => ({ id: uid(), type, amount, category, date, note: 'Contoh' }));
  return state;
}

export function isDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && addDays(value, 0) === value;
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

export function readBackup(data) {
  if (data?.version === 1 && typeof data.dark === 'boolean' && goalsValid(data.goals)
    && balancesValid(data.balances) && oldStepsValid(data.steps)
    && rows(data.notes, x => isDate(x.date) && [x.win, x.learn, x.next].every(text))) {
    const state = initialState();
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
  const profile = data?.profile, simulator = data?.simulation;
  if (data?.version !== 2 || typeof data.dark !== 'boolean' || !profile || !simulator
    || ![profile.name, profile.why].every(text) || ![profile.birth, profile.due].every(optionalDate)
    || !positive(profile.target) || !positive(profile.next) || profile.next < profile.target
    || !vector(data.opening, 3, unsigned) || !vector(data.focus, 4, value => unsigned(value) && value <= 100)
    || !oldStepsValid(data.steps) || !data.steps.every(step => optionalDate(step.date) && categories.includes(step.category)
      && tracks.includes(step.track) && positive(step.minutes))
    || !rows(data.transactions, x => ['income', 'expense', 'allocation'].includes(x.type)
      && positive(x.amount) && isDate(x.date) && text(x.note)
      && (x.type === 'income' ? streams : x.type === 'expense' ? expenseCategories : buckets.slice(0, 1)).includes(x.category))
    || !rows(data.supporting, x => text(x.name) && typeof x.done === 'boolean')
    || !rows(data.reviews, x => isDate(x.date) && weekStart(x.date) === x.date && [x.win, x.learn, x.next].every(text))
    || new Set(data.reviews.map(x => x.date)).size !== data.reviews.length
    || !rows(data.lessons, x => isDate(x.date) && text(x.name) && text(x.detail))
    || !rows(data.phases, x => text(x.name) && text(x.detail) && positive(x.start) && positive(x.end) && x.start <= x.end && x.end <= 120)
    || !rows(data.principles, x => text(x.name)) || !balancesValid(data.legacyBalances) || !goalsValid(data.legacyGoals)
    || !unsigned(simulator.purchase) || !whole(simulator.regular) || simulator.regular < 1_000_000 || simulator.regular > 25_000_000
    || !unsigned(simulator.extra) || simulator.extra > 20_000_000 || !unsigned(simulator.annual) || simulator.annual > 12) {
    throw new Error('Invalid backup');
  }
  return data;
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
  const month = date.slice(0, 7);
  const previous = addMonths(date, -1).slice(0, 7);
  const published = state.transactions.filter(tx => tx.date <= date);
  const inMonth = published.filter(tx => tx.date.startsWith(month));
  const total = (items, type) => sum(items.filter(tx => tx.type === type));
  const income = total(inMonth, 'income'), expense = total(inMonth, 'expense'), allocated = total(inMonth, 'allocation');
  const consumption = published.filter(tx => tx.type === 'expense' && tx.category === 'Konsumtif');
  const currentConsumption = sum(consumption.filter(tx => tx.date.startsWith(month)));
  const lastConsumption = sum(consumption.filter(tx => tx.date.startsWith(previous)));
  const creep = lastConsumption ? (currentConsumption / lastConsumption - 1) * 100 : null;
  const allAllocated = total(published, 'allocation');
  const first = published.filter(tx => tx.type === 'allocation').map(tx => tx.date).sort()[0];
  const span = first ? dateSpan(first.slice(0, 7) + '-01', month + '-01') : null;
  return {
    income, expense, allocated, rate: income ? (income - expense) / income * 100 : null,
    creep, currentConsumption, lastConsumption,
    streamTotals: streams.map(stream => sum(inMonth.filter(tx => tx.type === 'income' && tx.category === stream))),
    balances: [state.opening[0] + allAllocated, state.opening[1] + total(published, 'income')
      - total(published, 'expense') - allAllocated, state.opening[2]],
    average: span ? allAllocated / (span.years * 12 + span.months + 1) : 0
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
