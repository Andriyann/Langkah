import { isCreditWallet, summarizeFinance } from './finance-model.js';
import { addDays } from './dates.js';
import { loanPrincipalAt } from './loan-model.js';
import { paymentPlan } from './loan-payment.js';
import { safeLoanNumber } from './loan-schedule.js';

const sum = rows => safeLoanNumber(rows.reduce((total,value) => total + BigInt(value),0n));
export function creditLiability(finance, balances) {
  return sum(finance.wallets.filter(isCreditWallet).map(wallet => Math.max(0,-(balances.get(wallet.id) || 0))));
}
export function loanPosition(finance, date, balances) {
  const rows = finance.loans.map(loan => [loan, loanPrincipalAt(finance,loan.id,date)]);
  const credit = finance.wallets.some(isCreditWallet) ? creditLiability(finance,balances || summarizeFinance(finance,date).wallets) : 0;
  return {
    credit,
    debt:sum([credit,...rows.filter(([loan])=>loan.direction === 'debt').map(([,amount])=>amount)]),
    receivable:sum(rows.filter(([loan])=>loan.direction === 'receivable').map(([,amount])=>amount))
  };
}
export function loanPeriodReport(finance, period, date) {
  const asOf = date < period.end ? date : addDays(period.end,-1);
  const rows = finance.transactions.filter(row => row.loanId && row.date >= period.start && row.date <= asOf);
  const loans = new Map(finance.loans.map(loan => [loan.id,loan]));
  const principal = direction => sum(rows.filter(row => row.loanRole === 'payment' && loans.get(row.loanId)?.direction === direction)
    .map(row=>row.amount));
  const debt = principal('debt');
  const schedules = finance.loans.filter(loan=>loan.startedOn <= asOf).map(loan=>[loan,paymentPlan(finance,loan,asOf)]);
  const pending = sum(schedules.filter(([loan])=>loan.direction === 'debt').flatMap(([,plan])=>plan.installments
    .filter(row=>row.due >= period.start && row.due < period.end && row.principal > 0).map(row=>row.principal)));
  const overdue = sum(schedules.filter(([loan])=>loan.direction === 'receivable').flatMap(([,plan])=>plan.installments
    .filter(row=>row.due < asOf).map(row=>row.principal)));
  return { ...loanPosition(finance,asOf), debtPrincipal:debt, receivedPrincipal:principal('receivable'), pending, overdue,
    paidInterest:sum(rows.filter(row=>row.type === 'expense' && row.loanComponent === 'interest').map(row=>row.amount)) };
}
