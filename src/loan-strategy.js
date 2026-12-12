import { addDays, addMonths, isDate } from './dates.js';
import { paymentPlan } from './loan-payment.js';
import { safeLoanNumber } from './loan-schedule.js';

export const loanStrategies = ['scheduled', 'avalanche', 'snowball'];
export function strategyDebts(finance, date) {
  return finance.loans.filter(loan => loan.direction === 'debt' && loan.startedOn <= date).flatMap(loan => {
    const plan = paymentPlan(finance, loan, date);
    return plan.remaining ? [{ id:loan.id, title:loan.title, balance:plan.remaining, ...plan }] : [];
  });
}
export function prioritizeLoans(loans, strategy) {
  return [...loans].sort((a,b) => {
    const due = (a.next?.due || a.lastDue).localeCompare(b.next?.due || b.lastDue);
    if (strategy === 'snowball') return a.balance - b.balance || due || a.id.localeCompare(b.id);
    if (strategy === 'avalanche') return b.terms.annualBps - a.terms.annualBps || due || a.id.localeCompare(b.id);
    return due || a.id.localeCompare(b.id);
  });
}

export function simulateLoans(loans, date, extra, strategy) {
  if (!isDate(date) || !Number.isSafeInteger(extra) || extra < 0 || !loanStrategies.includes(strategy)) {
    throw new Error('Isi tambahan bulanan dalam rupiah bulat.');
  }
  const debts = loans.map(loan => ({ ...loan, schedule: loan.installments.filter(row => row.principal > 0) }));
  let totalInterest = 0n;
  const starting = () => safeLoanNumber(debts.reduce((total,loan) => total + BigInt(loan.balance),0n));
  const points = [{ date, balance:starting() }];
  if (!points[0].balance) return { points, months:0, finish:date, interest:0 };
  const monthStart = date.slice(0,7) + '-01';
  for (let month = 0; month < 360; month++) {
    const nextMonth = addMonths(monthStart,month + 1);
    if (!isDate(nextMonth)) break;
    const monthEnd = nextMonth.slice(0,7);
    const postingDate = addDays(nextMonth,-1);
    let available = BigInt(extra);
    let lastDue = date;
    for (const loan of debts) {
      while (loan.schedule.length && loan.schedule[0].due.slice(0,7) < monthEnd) {
        const row = loan.schedule.shift();
        let principal = Math.min(loan.balance,row.principal);
        let interest = loan.balance ? row.interest : 0;
        if (loan.balance && loan.terms.scheme === 'annuity') {
          interest = safeLoanNumber((BigInt(loan.balance) * BigInt(loan.terms.annualBps) + 60000n) / 120000n);
          const payment = BigInt(row.total);
          principal = loan.schedule.length
            ? Math.min(loan.balance,safeLoanNumber(payment > BigInt(interest) ? payment - BigInt(interest) : 0n))
            : loan.balance;
        }
        loan.balance -= principal;
        totalInterest += BigInt(interest);
        const unused = BigInt(row.principal) + BigInt(row.interest) - BigInt(principal) - BigInt(interest);
        if (strategy !== 'scheduled' && unused > 0n) available += unused;
        if ((principal || interest) && row.due > lastDue) lastDue = row.due;
      }
    }
    if (strategy !== 'scheduled') {
      for (const loan of prioritizeLoans(debts.filter(item=>item.balance),strategy)) {
        const part = available > BigInt(loan.balance) ? BigInt(loan.balance) : available;
        loan.balance -= safeLoanNumber(part);
        available -= part;
        if (part) lastDue = postingDate;
        if (!available) break;
      }
    }
    const balance = starting();
    points.push({date:balance ? postingDate : lastDue,balance});
    if (!balance) return { points, months:month + 1, finish:lastDue, interest:safeLoanNumber(totalInterest) };
  }
  return { points, months:null, finish:null, interest:safeLoanNumber(totalInterest) };
}
