import { addDays, addMonths, isDate } from './dates.js';

export const loanSchemes = ['none', 'flat', 'annuity', 'custom'];
const denominator = 120000n;
const round = (amount, divisor) => (amount + divisor / 2n) / divisor;
export function safeLoanNumber(value) {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < -BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Total pinjaman melebihi batas rupiah aman.');
  return Number(value);
}
export function validLoanTerms(terms) {
  return isDate(terms.firstDue) && loanSchemes.includes(terms.scheme)
    && Number.isInteger(terms.months) && terms.months >= 1 && terms.months <= 360
    && Number.isInteger(terms.day) && terms.day >= 1 && terms.day <= 31
    && Number.isInteger(terms.annualBps) && terms.annualBps >= 0 && terms.annualBps <= 10000
    && (terms.scheme === 'custom' ? Number.isSafeInteger(terms.installment) && terms.installment > 0 : terms.installment === undefined)
    && (!['none', 'custom'].includes(terms.scheme) || terms.annualBps === 0);
}
export function loanSchedule(principal, terms) {
  if (!Number.isSafeInteger(principal) || principal < 0 || !validLoanTerms(terms)) throw new Error('Syarat pinjaman tidak valid.');
  const { months, annualBps, scheme, firstDue, day } = terms;
  const opening = BigInt(principal), count = BigInt(months), rate = BigInt(annualBps);
  let remaining = opening;
  const flat = scheme === 'flat' ? round(opening * rate * count, denominator) : 0n;
  const annuity = scheme === 'annuity' && rate > 0n;
  const growth = annuity ? (denominator + rate) ** count : 0n;
  const payment = annuity ? round(opening * rate * growth, denominator * (growth - denominator ** count)) : 0n;
  const rows = [];
  let total = 0n;
  for (let index = 0; index < months && remaining; index++) {
    const last = index === months - 1;
    const interest = annuity ? round(remaining * rate, denominator)
      : last ? flat - flat / count * (count - 1n) : flat / count;
    const scheduled = annuity ? payment - interest : scheme === 'custom' ? BigInt(terms.installment) : opening / count;
    const principalPart = last || scheduled >= remaining ? remaining : scheduled > 0n ? scheduled : 0n;
    remaining -= principalPart;
    if (!principalPart && !interest) continue;
    const month = addMonths(firstDue.slice(0, 7) + '-01', index);
    const days = Number(addDays(addMonths(month, 1), -1).slice(-2));
    const due = index === 0 ? firstDue : month.slice(0, 8) + String(Math.min(day, days)).padStart(2, '0');
    if (!isDate(due)) throw new Error('Tanggal jadwal di luar batas.');
    total += principalPart + interest;
    rows.push({ due, principal: safeLoanNumber(principalPart), interest: safeLoanNumber(interest), total: safeLoanNumber(principalPart + interest), remaining: safeLoanNumber(remaining) });
  }
  return { rows, total: safeLoanNumber(total), interest: safeLoanNumber(total - opening) };
}
