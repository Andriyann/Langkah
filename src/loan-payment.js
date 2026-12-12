import { isCreditWallet } from './finance-model.js';
import { addDays, isDate } from './dates.js';
import { loanPrincipalAt } from './loan-model.js';
import { loanSchedule, safeLoanNumber } from './loan-schedule.js';

export function paymentPlan(finance, loan, date) {
  const terms = loan.terms.findLast(item => item.effectiveOn <= date) || loan.terms[0];
  const opening = loanPrincipalAt(finance, loan.id, addDays(terms.effectiveOn, -1));
  const movements = finance.transactions.filter(row => row.type === 'loan' && row.loanId === loan.id
    && row.date >= terms.effectiveOn && row.date <= date);
  const starting = opening + (terms.effectiveOn === loan.startedOn ? loan.openingPrincipal : 0)
    + movements.filter(row => row.loanRole === 'disbursement').reduce((sum,row) => sum + row.amount, 0);
  const remaining = loanPrincipalAt(finance, loan.id, date);
  const paid = starting - remaining;
  let threshold = 0;
  const schedule = loanSchedule(starting, terms);
  const installments = schedule.rows.map(row => {
    const remainingInstallment = Math.min(row.principal, Math.max(0, threshold + row.principal - paid));
    threshold += row.principal;
    return { ...row, principal: remainingInstallment };
  });
  const next = installments.find(row => row.principal > 0);
  return { terms, remaining, next, installments, lastDue: schedule.rows.at(-1)?.due || terms.firstDue };
}

export function addLoanPayment(finance, loanId, input, event) {
  const loan = finance.loans.find(item => item.id === loanId && !item.archivedOn && !isCreditWallet(item));
  if (!loan) throw new Error('Pinjaman sudah tidak aktif.');
  if (!finance.wallets.some(item => item.id === input.walletId && !item.archivedOn && !isCreditWallet(item))) throw new Error('Pilih dompet aktif.');
  if (!isDate(input.date) || input.date < loan.startedOn) throw new Error('Tanggal pembayaran harus setelah atau sama dengan tanggal mulai.');
  const parts = [input.principal, input.interest, input.fee, input.penalty];
  if (parts.some(amount => !Number.isSafeInteger(amount) || amount < 0) || parts.every(amount => !amount)) {
    throw new Error('Isi setidaknya satu nominal pembayaran.');
  }
  safeLoanNumber(parts.reduce((sum, amount) => sum + BigInt(amount), 0n));
  const remaining = loanPrincipalAt(finance, loanId, input.date);
  if (!remaining) throw new Error('Pokok pinjaman sudah lunas.');
  if (input.principal > remaining) throw new Error('Pokok melebihi sisa. Pilih Lunasi pokok untuk memakai nilai yang tepat.');
  const categories = new Map(finance.subcategories.map(item => [item.id, item]));
  const incoming = loan.direction === 'receivable';
  const rows = [];
  function append(amount, suffix, data) {
    if (!amount) return;
    rows.push({ id: event.id + '-' + suffix, type:'loan', amount, date:input.date, createdAt:event.createdAt,
      walletId:input.walletId, loanId, loanEventId:event.id, note:loan.title, tags:[], ...data });
  }
  append(input.principal,'principal',{loanRole:'payment'});
  for (const component of ['interest','fee','penalty']) {
    const amount = input[component];
    if (!amount) continue;
    const income = incoming && component === 'interest';
    const id = income ? 'loan-interest-income' : 'loan-interest-cost';
    if (!categories.has(id)) categories.set(id,{id, categoryId:income ? 'income' : 'needs',
      name:income ? 'Bunga piutang' : 'Bunga & biaya utang', icon:'other', archivedOn:''});
    append(amount,component,{type:income ? 'income' : 'expense', loanComponent:component, subcategoryId:id});
  }
  return { ...finance, subcategories:[...categories.values()], transactions:[...finance.transactions,...rows] };
}

const escape = value => String(value).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/[,;]/g,'\\$&');
const compact = day => day.replaceAll('-','');
export function loanCalendar({ id, title, start, end, day, monthly, stamp }) {
  const repeat = monthly && end > start;
  // Start explicitly on the chosen date, then repeat from the following month.
  const single = ['BEGIN:VEVENT','UID:' + escape(id) + '-start@langkah','DTSTAMP:' + stamp,'SUMMARY:' + escape(title),
    'DTSTART;VALUE=DATE:' + compact(start),'DTEND;VALUE=DATE:' + compact(addDays(start,1)),'END:VEVENT'];
  const anchor = repeat ? addDays(start.slice(0,8) + '01',32).slice(0,8) + '01' : '';
  const next = repeat ? addDays(addDays(anchor,32).slice(0,8) + '01',-1) : '';
  const first = repeat ? anchor.slice(0,8) + String(Math.min(day,Number(next.slice(-2)))).padStart(2,'0') : '';
  const series = first && first <= end ? ['BEGIN:VEVENT','UID:' + escape(id) + '-series@langkah','DTSTAMP:' + stamp,
    'SUMMARY:' + escape(title),'DTSTART;VALUE=DATE:' + compact(first),'DTEND;VALUE=DATE:' + compact(addDays(first,1)),
    'RRULE:FREQ=MONTHLY;BYMONTHDAY=' + Array.from({length:day},(_,i)=>i+1).join(',') + ';BYSETPOS=-1;UNTIL=' + compact(end),'END:VEVENT'] : [];
  const encoder = new TextEncoder();
  const fold = line => {
    let output = '', length = 0;
    for (const character of line) {
      const width = encoder.encode(character).length;
      if (length + width > 75) { output += '\r\n '; length = 1; }
      output += character;
      length += width;
    }
    return output;
  };
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Langkah//Pengingat Pinjaman//ID','CALSCALE:GREGORIAN',
    ...single,...series,'END:VCALENDAR',''].map(fold).join('\r\n');
}
