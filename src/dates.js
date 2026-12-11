export const DAY_MS = 86_400_000;
export function today() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
export const dayCount = (start, end) => Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS);
export function addDays(date, days) {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}
export function addMonths(date, months) {
  const [, month, day] = date.split('-').map(Number);
  const next = new Date(date);
  next.setUTCDate(1);
  next.setUTCMonth(month - 1 + months);
  const end = new Date(next);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  const last = end.getUTCDate();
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

export function isDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && addDays(value, 0) === value;
}
