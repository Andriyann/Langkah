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
