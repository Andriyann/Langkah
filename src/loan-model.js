import { isDate } from './dates.js';
import { safeLoanNumber, validLoanTerms } from './loan-schedule.js';

export const emptyLoans = () => ({ loans: [], counterparties: [], loanClosures: [] });
const text = value => typeof value === 'string' && Boolean(value.trim());
const money = value => Number.isSafeInteger(value) && value >= 0;
const only = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).every(key => keys.includes(key));
const requireLoan = (condition, label) => {
  if (!condition) throw new Error('Data utang dan piutang tidak valid: ' + label + '.');
};
const index = (rows, validate) => {
  requireLoan(Array.isArray(rows), 'daftar');
  const result = new Map();
  for (const row of rows) {
    requireLoan(text(row?.id) && !result.has(row.id) && validate(row), 'rekaman');
    result.set(row.id, row);
  }
  return result;
};
export function loanCashIn(loan, entry) {
  return (loan.direction === 'debt') === (entry.loanRole === 'disbursement');
}

export function validateLoanData(finance) {
  const contacts = index(finance.counterparties, row => only(row, ['id','name','whatsapp']) && text(row.name)
    && (row.whatsapp === undefined || /^\+?\d{8,15}$/.test(row.whatsapp)));
  const loans = index(finance.loans, row => only(row, ['id','direction','counterpartyId','title','kind','startedOn','openingPrincipal','terms','note','tags','archivedOn'])
    && ['debt','receivable'].includes(row.direction) && contacts.has(row.counterpartyId)
    && text(row.title) && text(row.kind) && isDate(row.startedOn) && money(row.openingPrincipal)
    && typeof row.note === 'string' && Array.isArray(row.tags) && row.tags.every(text) && new Set(row.tags).size === row.tags.length
    && (row.archivedOn === '' || (isDate(row.archivedOn) && row.archivedOn >= row.startedOn))
    && Array.isArray(row.terms) && row.terms.length > 0
    && row.terms.every((term, i) => only(term, ['effectiveOn','firstDue','scheme','months','day','annualBps','installment','earlyPayment'])
      && isDate(term.effectiveOn) && term.effectiveOn >= row.startedOn
      && (!i || term.effectiveOn > row.terms[i - 1].effectiveOn) && term.firstDue >= term.effectiveOn
      && ['shorten','reduce'].includes(term.earlyPayment) && validLoanTerms(term)));
  const closures = index(finance.loanClosures, row => only(row, ['id','loanId','date','createdAt','principal','reason'])
    && loans.has(row.loanId) && isDate(row.date) && typeof row.createdAt === 'string'
    && Number.isFinite(Date.parse(row.createdAt)) && new Date(row.createdAt).toISOString() === row.createdAt
    && money(row.principal) && row.principal > 0 && ['forgiven','written-off'].includes(row.reason));
  const events = new Map();
  const movements = [...closures.values()];
  for (const entry of finance.transactions) {
    if (entry.type !== 'loan' && entry.loanEventId === undefined) continue;
    const loan = loans.get(entry.loanId);
    requireLoan(loan && text(entry.loanEventId) && entry.date >= loan.startedOn, 'referensi kejadian');
    const group = events.get(entry.loanEventId) || { entry, components: new Set() };
    const component = entry.type === 'loan' ? 'principal' : entry.loanComponent;
    requireLoan(group.entry.loanId === entry.loanId && group.entry.date === entry.date
      && group.entry.walletId === entry.walletId && !group.components.has(component), 'kelompok kejadian');
    group.components.add(component);
    events.set(entry.loanEventId, group);
    if (entry.type === 'loan') movements.push(entry);
    else requireLoan(['interest','fee','penalty'].includes(component)
      && (entry.type === 'income' ? loan.direction === 'receivable' && component === 'interest' : entry.type === 'expense'
        && (component !== 'interest' || loan.direction === 'debt')), 'komponen bunga atau biaya');
  }
  const balances = new Map([...loans].map(([id, loan]) => [id, BigInt(loan.openingPrincipal)]));
  const closed = new Set();
  movements.sort((a,b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  for (const entry of movements) {
    const loan = loans.get(entry.loanId);
    const before = balances.get(loan.id);
    requireLoan(entry.date >= loan.startedOn && !closed.has(loan.id), 'tanggal atau penutupan');
    if (entry.principal !== undefined) {
      requireLoan(BigInt(entry.principal) === before, 'sisa penutupan');
      closed.add(loan.id);
    }
    const delta = BigInt(entry.amount ?? entry.principal);
    const after = entry.loanRole === 'disbursement' ? before + delta : before - delta;
    requireLoan(after >= 0n, 'pembayaran melebihi sisa');
    safeLoanNumber(after);
    balances.set(loan.id, after);
  }
  safeLoanNumber([...balances.values()].reduce((a,b) => a + b, 0n));
  return loans;
}

export function loanPrincipalAt(finance, loanId, date) {
  const loan = finance.loans.find(item => item.id === loanId);
  if (!loan || date < loan.startedOn) return 0;
  let principal = BigInt(loan.openingPrincipal);
  for (const entry of finance.transactions) {
    if (entry.type === 'loan' && entry.loanId === loanId && entry.date <= date) {
      principal += BigInt(entry.amount) * (entry.loanRole === 'disbursement' ? 1n : -1n);
    }
  }
  for (const closure of finance.loanClosures) {
    if (closure.loanId === loanId && closure.date <= date) principal -= BigInt(closure.principal);
  }
  return safeLoanNumber(principal);
}

export function sampleLoans(finance, date, firstDue) {
  finance.counterparties = [
    { id: 'demo-bank', name: 'Bank contoh' }, { id: 'demo-friend', name: 'Rani' }, { id: 'demo-borrower', name: 'Dimas' }
  ];
  finance.loans = [
    ['bank','debt','demo-bank','Cicilan bank',2_400_000,'flat',12,600],
    ['friend','debt','demo-friend','Pinjaman teman',350_000,'none',1,0],
    ['receivable','receivable','demo-borrower','Pinjaman untuk Dimas',600_000,'none',3,0]
  ].map(([id,direction,counterpartyId,title,openingPrincipal,scheme,months,annualBps]) => ({
    id, direction, counterpartyId, title, openingPrincipal, kind: id === 'bank' ? 'bank' : 'friend', startedOn: date,
    terms: [{ effectiveOn: date, firstDue, scheme, months, day: 15, annualBps, earlyPayment: 'shorten' }],
    note: '', tags: [], archivedOn: ''
  }));
  finance.transactions.push({ id: 'demo-loan-payment', loanId: 'receivable', loanEventId: 'demo-payment', loanRole: 'payment',
    type: 'loan', amount: 150_000, walletId: 'operational', date, createdAt: date + 'T08:00:00.000Z', note: 'Piutang terbayar sebagian', tags: [] });
  return finance;
}
