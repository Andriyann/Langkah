import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readBackup, sampleData } from '../src/model.js';
import { summarizeFinance } from '../src/finance-model.js';
import { reportFor, transactionsCsv } from '../src/finance-report.js';
import { loanPrincipalAt } from '../src/loan-model.js';
import { loanSchedule } from '../src/loan-schedule.js';

const date = '2026-12-12';
const baseline = sampleData(date);
const v3 = structuredClone(baseline);
v3.version = 3;
for (const key of ['loans','counterparties','loanClosures']) delete v3.finance[key];
assert.deepEqual(readBackup(v3), baseline);
const totals = summarizeFinance(baseline.finance,date);
const golden = JSON.stringify([totals, reportFor(baseline.finance, totals.periods, totals.currentPeriod,date),
  transactionsCsv(baseline, totals.currentPeriod,date)], (_, value) => value instanceof Map ? [...value] : value);
assert.equal(createHash('sha256').update(golden).digest('hex'), '86c6aa1212e99e2d32ec1572684df6d6666b52b625745eee54a3b15a3bd88328');

const demo = sampleData(date, true);
assert.deepEqual(readBackup(JSON.parse(JSON.stringify(demo))), demo);
const entry = (loanId, loanRole, amount, id) => ({ loanId, loanRole, amount, id, loanEventId: id, type:'loan',
  date, createdAt: date + 'T09:00:00.000Z', walletId:'operational', note:'', tags:[] });
const movements = [
  entry('bank','disbursement',100000,'test-debt'),
  entry('receivable','disbursement',30000,'test-receivable'),
  entry('bank','payment',20000,'test-repayment')
];
demo.finance.transactions.push(...movements);
readBackup(demo);
const actual = summarizeFinance(demo.finance,date);
for (const key of ['income','expense','saved','rate','creep','budget']) assert.deepEqual(actual[key],totals[key]);
assert.equal(actual.walletTotal - totals.walletTotal, 200000);
assert.equal(loanPrincipalAt(demo.finance,'bank',date),2480000);
const bad = structuredClone(demo);
bad.finance.transactions.push(entry('bank','payment',3000000,'too-much'));
assert.throws(() => readBackup(bad), /melebihi sisa/);
demo.finance.transactions.pop();
assert.equal(loanPrincipalAt(demo.finance,'bank',date),2500000);
demo.finance.subcategories.push({id:'loan-interest-cost',categoryId:'needs',name:'Bunga & biaya utang',icon:'other',archivedOn:''});
const { loanRole, ...component } = entry('bank','payment',15000,'test-fee');
demo.finance.transactions.push({...component,type:'expense',loanComponent:'fee',subcategoryId:'loan-interest-cost'});
readBackup(demo);
assert.equal(summarizeFinance(demo.finance,date).expense,totals.expense+15000);
assert.equal(loanPrincipalAt(demo.finance,'bank',date),2500000);
const terms = {firstDue:'2028-01-31',day:31,months:3,annualBps:1200,scheme:'flat'};
const flat = loanSchedule(100001,terms);
assert.equal(flat.total,103001);
assert.deepEqual(flat.rows.map(row=>row.due),['2028-01-31','2028-02-29','2028-03-31']);
assert.equal(flat.rows.at(-1).principal,33335);
const annuity = loanSchedule(1200000,{...terms,months:12,scheme:'annuity'});
assert.equal(annuity.rows[0].interest,12000);
assert.equal(annuity.rows.at(-1).remaining,0);
assert.equal(annuity.rows.reduce((sum,row)=>sum+row.principal,0),1200000);
console.log('✓ Migrasi dan round-trip v4, golden v3, arus pokok dan biaya, sisa, batas bayar, flat/anuitas, Februari.');

const { preserveMigration } = await import('../src/loan-migration.js');
const key = 'langkah.v1.test', raw = JSON.stringify(v3);
const values = new Map([[key, raw]]);
const storage = { getItem: id => values.get(id) ?? null, setItem: (id,value) => values.set(id,value) };
const loaded = { migrate:true, v3:true, raw };
assert.throws(() => preserveMigration({...storage,setItem:() => { throw Error('kuota'); }},key,loaded),/kuota/);
assert.equal(values.get(key),raw);
preserveMigration(storage,key,loaded);
assert.equal(values.get(key+'.pre-v4'),raw);
values.set(key,JSON.stringify(baseline));
assert.throws(() => preserveMigration(storage,key,loaded), /berubah/);
preserveMigration(storage,key,{migrate:false});
assert.equal(values.get(key+'.pre-v4'),raw);
console.log('✓ Salinan pra-v4, kegagalan kuota, sumber berubah, dan baca ulang v4.');

const { addLoanPayment, loanCalendar, paymentPlan } = await import('../src/loan-payment.js');
const fixture = sampleData(date,true);
const before = summarizeFinance(fixture.finance,date);
const input = {date,walletId:'operational',principal:200000,interest:12000,fee:5000,penalty:0};
const event = {id:'actual-payment',createdAt:date+'T10:00:00.000Z'};
const after = addLoanPayment(fixture.finance,'bank',input,event);
readBackup({...fixture,finance:after});
const afterTotals = summarizeFinance(after,date);
assert.equal(before.walletTotal-afterTotals.walletTotal,217000);
assert.equal(afterTotals.expense-before.expense,17000);
assert.equal(afterTotals.period.uncategorizedExpense,before.period.uncategorizedExpense);
assert.equal(loanPrincipalAt(after,'bank',date),2200000);
assert.ok(paymentPlan(after,after.loans[0],date).next.due > paymentPlan(fixture.finance,after.loans[0],date).next.due);
assert.throws(()=>addLoanPayment(after,'bank',{...input,principal:3000000},event),/melebihi sisa/);
const received = addLoanPayment(fixture.finance,'receivable',input,event);
readBackup({...fixture,finance:received});
const receivedTotals = summarizeFinance(received,date);
assert.equal(receivedTotals.walletTotal-before.walletTotal,207000);
assert.equal(receivedTotals.income-before.income,12000);
assert.equal(receivedTotals.expense-before.expense,5000);
const calendar = loanCalendar({id:'test',title:'Cicilan, A; B\nCatatan',start:'2028-01-31',end:'2028-03-31',
  day:31,monthly:true,stamp:'20271201T000000Z'});
assert.ok(calendar.includes('SUMMARY:Cicilan\\, A\\; B\\nCatatan'));
assert.ok(calendar.includes('DTSTART;VALUE=DATE:20280229'));
assert.ok(calendar.replace(/\r\n /g,'').includes(';BYSETPOS=-1;UNTIL=20280331'));
assert.ok(calendar.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
console.log('✓ Pembayaran atomik, bunga masuk/keluar, sisa dan jatuh tempo, serta iCalendar.');

const { loanPeriodReport } = await import('../src/loan-report.js');
const { filteredTransactions, transactionImpact } = await import('../src/finance-actions.js');
const period = before.currentPeriod;
const loanReport = loanPeriodReport(after,period,date);
assert.equal(loanReport.debtPrincipal,200000);
assert.equal(loanReport.paidInterest,12000);
assert.equal(loanReport.receivedPrincipal,150000);
assert.equal(loanReport.debt,2550000);
assert.equal(filteredTransactions(after.transactions,{search:'',type:'loan'}).length,4);
const principalRow = after.transactions.find(row=>row.id==='actual-payment-principal');
assert.equal(transactionImpact(principalRow,'operational',after.loans[0]),-200000);
after.counterparties[0].whatsapp='628123456789';
const csv = transactionsCsv({...fixture,finance:after},period,date);
assert.ok(csv.includes('Pembayaran pokok · Keluar'));
assert.ok(!csv.includes('628123456789'));
assert.ok(JSON.stringify(readBackup({...fixture,finance:after})).includes('628123456789'));
console.log('✓ Ringkasan pinjaman, filter transaksi, arah kas, serta privasi CSV dan round-trip JSON.');

const { prioritizeLoans, simulateLoans, strategyDebts } = await import('../src/loan-strategy.js');
const strategies = strategyDebts(fixture.finance,date);
assert.deepEqual(prioritizeLoans(strategies,'avalanche').map(loan=>loan.id),['bank','friend']);
assert.deepEqual(prioritizeLoans(strategies,'snowball').map(loan=>loan.id),['friend','bank']);
const baselinePlan = simulateLoans(strategies,date,0,'scheduled');
const avalanche = simulateLoans(strategies,date,120000,'avalanche');
const snowball = simulateLoans(strategies,date,120000,'snowball');
assert.equal(baselinePlan.interest,144000);
assert.ok(avalanche.months < baselinePlan.months);
assert.ok(avalanche.interest < baselinePlan.interest);
assert.ok(snowball.months < baselinePlan.months);
const overlapping = strategies.map(loan => loan.id === 'friend' ? { ...loan,
  installments: [{due:'2027-12-12',principal:loan.balance,interest:0,total:loan.balance}] } : loan);
assert.notDeepEqual(simulateLoans(overlapping,date,120000,'avalanche'),simulateLoans(overlapping,date,120000,'snowball'));
for (const result of [baselinePlan,avalanche,snowball]) {
  assert.equal(result.points.at(-1).balance,0);
  assert.ok(result.points.every((point,i)=>!i || point.date >= result.points[i-1].date && point.balance <= result.points[i-1].balance));
}
assert.equal(simulateLoans([],date,0,'scheduled').months,0);
assert.throws(()=>simulateLoans(strategies,date,-1,'snowball'),/rupiah bulat/);
assert.equal(strategies[0].balance,2400000);
console.log('✓ Simulator: bunga dasar, prioritas avalanche/snowball, tanggal dan sisa, tanpa mutasi data.');

const { saveWallet, saveTransaction } = await import('../src/finance-actions.js');
const { creditLiability } = await import('../src/loan-report.js');
for (const kind of ['credit','paylater']) {
  const card = saveWallet(baseline.finance,{kind,name:'Kredit contoh',color:'forest',openingBalance:-50000},undefined,'card');
  const summary = summarizeFinance(card,date);
  assert.equal(summary.walletTotal,totals.walletTotal);
  assert.equal(creditLiability(card,summary.wallets),50000);
  const entry = {date,note:'Belanja kredit',tags:[],type:'expense',walletId:'card',amount:120000,subcategoryId:'necessities'};
  const expense = saveTransaction(card,entry,undefined,{id:'credit-expense',createdAt:date+'T10:00:00.000Z'});
  const expenseTotals = summarizeFinance(expense,date);
  assert.equal(expenseTotals.expense,totals.expense+120000);
  assert.equal(expenseTotals.walletTotal,totals.walletTotal);
  assert.equal(expenseTotals.budget.categories.get('needs').spent,totals.budget.categories.get('needs').spent+120000);
  const payment = {date,note:'Bayar tagihan',tags:[],type:'transfer',walletId:'operational',toWalletId:'card',amount:170000};
  const paid = saveTransaction(expense,payment,undefined,{id:'credit-payment',createdAt:date+'T11:00:00.000Z'});
  const paidTotals = summarizeFinance(paid,date);
  assert.equal(paidTotals.walletTotal,totals.walletTotal-170000);
  assert.equal(paidTotals.wallets.get('card'),0);
  assert.equal(paidTotals.expense,expenseTotals.expense);
  assert.equal(paidTotals.income,totals.income);
  assert.deepEqual(readBackup(JSON.parse(JSON.stringify({...baseline,finance:paid}))).finance,paid);
  const overpaid = {...paid,transactions:paid.transactions.map(row=>row.id==='credit-payment'?{...row,amount:170001}:row)};
  assert.throws(()=>readBackup({...baseline,finance:overpaid}),/melebihi tagihan/);
  assert.throws(()=>saveTransaction(card,{...entry,type:'income'},undefined,{id:'bad'}),/hanya bisa/);
}
console.log('✓ Kartu kredit dan PayLater: belanja, budget, bayar sekali, saldo kas, cadangan, dan penolakan kelebihan bayar.');
