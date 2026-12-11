import { activity, addDays, dayCount, isDate } from './model.js';
import { surprises, tips } from './tips.js';

export const uiKey = account => `langkah.ui.${account || 'preview'}`;
const defaults = { quiet: false, vibration: false, sound: false, seenTips: {}, lastIntro: '' };
const validTipIds = new Set([...tips, ...surprises].map(tip => tip.id));

function decode(raw) {
  if (!raw) return null;
  const value = JSON.parse(raw);
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return {
    quiet: value.quiet === true,
    vibration: value.vibration === true,
    sound: value.sound === true,
    lastIntro: isDate(value.lastIntro) ? value.lastIntro : '',
    seenTips: Object.fromEntries(Object.entries(value.seenTips || {})
      .filter(([id, date]) => validTipIds.has(id) && isDate(date)))
  };
}

export function readUi(key, fallback = defaults) {
  try {
    return decode(localStorage.getItem(key)) || fallback;
  } catch { return fallback; }
}

export function writeUi(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* In-memory settings still apply. */ }
}

export function chooseTip({ seen, date, hour, streak, financial, surprise = false, random = Math.random }) {
  const available = tip => !seen[tip.id] || dayCount(seen[tip.id], date) >= 14;
  const rare = surprise ? surprises.filter(available) : [];
  const category = hour < 5 ? 'rest' : streak === 0 ? 'habit'
    : financial.income > 0 && financial.rate < 50 ? 'finance'
    : ['productivity', 'mindset', 'habit', 'rest', 'finance'][Number(date.slice(-2)) % 5];
  const general = tips.filter(available);
  const matched = general.filter(tip => tip.category === category);
  const pool = rare.length ? rare : matched.length ? matched : general;
  return pool.length ? pool[Math.floor(random() * pool.length)] : null;
}

export function nextTipDate(seen, date) {
  return tips.map(tip => seen[tip.id]).filter(Boolean)
    .map(day => addDays(day, 14)).filter(day => day > date).sort()[0] || null;
}

export function bestRun(dates, interval) {
  let last;
  let run = 0;
  let best = 0;
  for (const day of [...new Set(dates)].sort()) {
    run = last && dayCount(last, day) === interval ? run + 1 : 1;
    best = Math.max(best, run);
    last = day;
  }
  return best;
}

export function growth(bestStreak, balance, target) {
  const share = target > 0 ? balance / target : 0;
  if (bestStreak >= 30 || share >= .5) return 3;
  if (bestStreak >= 7 || share >= .25) return 2;
  return bestStreak >= 3 || share >= .1 ? 1 : 0;
}

export function achievements(state, date, balance, counts = activity(state.steps)) {
  const completed = Object.entries(counts).filter(([day]) => day <= date);
  const bestStreak = bestRun(completed.map(([day]) => day), 1);
  const total = completed.reduce((sum, [, count]) => sum + count, 0);
  const reviews = bestRun(state.reviews.filter(entry => entry.date <= date).map(entry => entry.date), 7);
  const months = new Map();
  for (const transaction of state.transactions) {
    const month = transaction.date.slice(0, 7);
    if (month >= date.slice(0, 7) || transaction.type === 'allocation') continue;
    const bucket = months.get(month) || { income: 0, expense: 0 };
    bucket[transaction.type] += transaction.amount;
    months.set(month, bucket);
  }
  const saving = [...months.values()].some(({ income, expense }) => income > 0 && (income - expense) / income >= .5);
  const milestoneValues = [25_000_000, 50_000_000, 100_000_000, state.profile.target, state.profile.next];
  const milestones = milestoneValues.map((amount, index) => ({ id: `milestone-${index}`, amount, unlocked: balance >= amount }));
  const badges = [
    ...[3, 7, 30].map(days => ({ id: `streak-${days}`, kind: 'streak', title: `Streak ${days} hari`, unlocked: bestStreak >= days })),
    ...milestones.map((item, index) => ({ ...item, kind: 'milestone', title: ['Fondasi', 'Momentum awal', 'Setengah jalan', 'Target utama', 'Target lanjutan'][index] })),
    { id: 'saving', kind: 'saving', title: 'Rasio tabungan 50%', unlocked: saving },
    ...[10, 50, 100].map(count => ({ id: `steps-${count}`, kind: 'steps', title: `${count} langkah selesai`, unlocked: total >= count })),
    ...[2, 4, 8].map(weeks => ({ id: `reviews-${weeks}`, kind: 'reviews', title: `${weeks} refleksi berturut-turut`, unlocked: reviews >= weeks }))
  ];
  return { badges, bestStreak };
}
