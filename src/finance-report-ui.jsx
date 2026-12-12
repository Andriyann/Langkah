import { loanPosition, loanPeriodReport } from './loan-report';
import { IconBadge, BudgetStatus } from './icons';
import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Download, Target } from 'lucide-react';
import { addDays, addMonths, formatDate, integer, money } from './model';
import { isCreditWallet, MAIN_GOAL_ID, periodFor, shiftPeriod, summarizeFinance } from './finance-model';
import { transactionImpact, transactionLabels } from './finance-actions';
import { financialHealth, reportFor, reportPeriods, transactionsCsv } from './finance-report';
import { GoalCompletion } from './finance-motion-ui';
import { AnimatedNumber, Card, Empty, Metric, Progress } from './ui';

const shortDate = { day: 'numeric', month: 'short', year: 'numeric' };
const compactDate = { day: 'numeric', month: 'short' };
const monthName = { month: 'long', year: 'numeric' };
const periodLabel = period => `${formatDate(period.start, shortDate)} – ${formatDate(addDays(period.end, -1), shortDate)}`;
const statuses = { safe: 'Aman', warning: 'Waspada', over: 'Lewat' };
const percentages = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const percent = value => value === null ? '—' : `${percentages.format(value)}%`;
const signedMoney = value => `${value < 0 ? '−' : value > 0 ? '+' : ''}${money(Math.abs(value))}`;
const byLatest = (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id);

function MonthActivity({ date, counts, selected, select }) {
  const start = date.slice(0, 7) + '-01';
  const duration = Number(addDays(addMonths(start, 1), -1).slice(-2));
  const offset = (new Date(start).getUTCDay() + 6) % 7;
  return <Card className="cash-calendar">
    <div className="card-heading"><div><h2><IconBadge name="CalendarDays" tone="info"/>Aktivitas bulan ini</h2><small>{formatDate(start, monthName)}</small></div>
      {selected && <button className="button quiet" onClick={() => select('')}>Semua hari</button>}
    </div>
    <div className="cash-calendar-scroll">
      <div className="cash-calendar-grid" aria-label="Kalender transaksi">
        {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(day => <span className="cash-calendar-day" key={day}>{day}</span>)}
        {Array.from({ length: offset }, (_, index) => <span key={`empty-${index}`} aria-hidden="true"/>)}
        {Array.from({ length: duration }, (_, index) => {
          const day = addDays(start, index), count = counts.get(day) || 0;
          return <button key={day} className="cash-day" disabled={day > date} aria-current={day === date ? 'date' : undefined}
            aria-pressed={selected === day} aria-label={`${formatDate(day, shortDate)}, ${count} transaksi`}
            onClick={() => select(selected === day ? '' : day)}>
            {index + 1}{count > 0 && <small>{integer.format(count)}</small>}
          </button>;
        })}
      </div>
    </div>
  </Card>;
}

function RecentActivity({ rows, selected, viewTransactions, viewEntry, indexes }) {
  return <Card>
    <div className="card-heading"><div><h2><IconBadge name="Receipt" tone="saving"/>{selected ? 'Transaksi hari terpilih' : 'Transaksi terbaru'}</h2>
      {selected && <small>{formatDate(selected, shortDate)}</small>}</div>
      <button className="button quiet" onClick={() => viewTransactions(selected)}>Lihat transaksi<ChevronRight size={16}/></button>
    </div>
    {!rows.length && <Empty variant="report">Belum ada transaksi pada pilihan ini.</Empty>}
    {!!rows.length && <ul className="finance-rows">{rows.map(item => {
      const amount = transactionImpact(item, item.walletId, indexes.loans.get(item.loanId));
      const origin = indexes.wallets.get(item.walletId);
      const destination = indexes.wallets.get(item.toWalletId);
      return <li key={item.id}><button className="finance-row cash-recent-row" onClick={() => viewEntry(item)}>
        <span><strong>{item.note || transactionLabels[item.type]}</strong>
          <small>{formatDate(item.date, compactDate)} · {origin}{destination ? ` → ${destination}` : ''}</small></span>
        <strong className="finance-row-amount" data-positive={amount > 0}>{amount ? signedMoney(amount) : money(item.amount)}</strong>
        <ChevronRight size={16} aria-hidden="true"/>
      </button></li>;
    })}</ul>}
  </Card>;
}

export function FinanceOverview({ state, date, financial, goal, viewTransactions, viewWealth, viewBudget, viewEntry, goalFlash, viewWallets, viewLoan }) {
  const [selected, setSelected] = useState('');
  const { finance, profile } = state;
  const activity = useMemo(() => {
    const counts = new Map();
    const list = [];
    for (const item of finance.transactions) {
      if (item.date > date) continue;
      list.push(item);
      if (item.date.slice(0, 7) === date.slice(0, 7)) counts.set(item.date, (counts.get(item.date) || 0) + 1);
    }
    return { counts, rows: list.sort(byLatest) };
  }, [finance.transactions, date]);
  const indexes = useMemo(() => ({ wallets: new Map(finance.wallets.map(item => [item.id, item.name])), loans: new Map(finance.loans.map(item => [item.id,item])) }), [finance.wallets, finance.loans]);
  const selectedDate = selected.slice(0, 7) === date.slice(0, 7) ? selected : '';
  const visibleRows = (selectedDate ? activity.rows.filter(item => item.date === selectedDate) : activity.rows).slice(0, 6);
  const archive = finance.legacyArchive;
  return <>
    <Card className="feature-card report-overview">
      <div className="card-heading"><div><h2><IconBadge name="WalletCards" tone="wallet"/>Total saldo dompet</h2><strong className="metric-value"><AnimatedNumber value={financial.walletTotal}/></strong>
        <small>{periodLabel(financial.currentPeriod)}</small></div>
        <div><h3>Budget harian yang tersisa</h3><strong className="report-large">{financial.budget.budgeted > 0 ? <><AnimatedNumber value={financial.budget.dailyRemaining ?? 0}/> / hari</> : '—'}</strong>
          <small>{financial.budget.budgeted > 0 ? `${financial.budget.daysLeft} hari tersisa, termasuk hari ini` : 'Atur budget untuk menghitung sisa harian.'}</small></div>
      </div>
      {financial.budget.spendable < 0 && <p role="status">Anggaran belanja terlampaui {money(-financial.budget.spendable)}.</p>}
    </Card>
     {!(finance.wallets.length && financial.budget.budgeted > 0 && finance.transactions.some(item => item.type === 'income' || item.type === 'expense')) && <Card><h2>Mulai dari sini</h2><p>{[finance.wallets.length > 0, financial.budget.budgeted > 0, finance.transactions.some(item => item.type === 'income' || item.type === 'expense')].filter(Boolean).length} dari 3 langkah awal</p>
      {!finance.wallets.length && <button className="button primary" onClick={viewWallets}>Tambah dompet pertama</button>}
      <ol>{[[finance.wallets.length > 0, 'Tambah dompet', viewWallets], [financial.budget.budgeted > 0, 'Atur budget', viewBudget], [finance.transactions.some(item => item.type === 'income' || item.type === 'expense'), 'Catat transaksi pertama', () => viewTransactions('')]].map(([done, label, action]) => <li key={label}><button className="button quiet" onClick={action}>{done ? '✓ ' : ''}{label}</button></li>)}</ol>
    </Card>}
    <div className="report-metrics">
      <Metric label={<><IconBadge name="ArrowDownLeft" tone="income"/>Pemasukan periode ini</>} value={<AnimatedNumber value={financial.income}/>}/>
      <Metric label={<><IconBadge name="ArrowUpRight" tone="expense"/>Pengeluaran periode ini</>} value={<AnimatedNumber value={financial.expense}/>}/>
      <Metric label={<><IconBadge name="PiggyBank" tone="saving"/>Yang ditabung</>} value={<AnimatedNumber value={financial.saved}/>}/>
      <Metric label={<><IconBadge name="Gauge" tone="info"/>Rasio menabung</>} value={percent(financial.rate)} good={financial.rate >= 50}/>
    </div>
    <div className="two-col">
      <Card><div className="card-heading"><h2 className="themed-heading"><IconBadge name="ChartColumnIncreasing" tone="saving" size={16}/>Progres budget</h2>
        <button className="button quiet" onClick={viewBudget}>{financial.budget.budgeted > 0 ? 'Lihat budget' : 'Atur budget'}<ChevronRight size={16}/></button></div>
        {finance.categories.filter(item => item.role !== 'income').map(category => {
          const amount = financial.budget.categories.get(category.id);
          return <div className="report-budget-item" key={category.id}>
            <div className="card-heading"><strong>{category.name}</strong><BudgetStatus budgeted={amount.budgeted} spent={amount.spent}/></div>
            <Progress value={amount.spent} max={amount.budgeted} label={`Pemakaian ${category.name}`}/>
            <small>{money(amount.spent)} / {money(amount.budgeted)} · Sisa {money(amount.remaining)}</small>
          </div>;
        })}
        {financial.period.uncategorizedExpense > 0 &&
          <small>{money(financial.period.uncategorizedExpense)} pengeluaran belum memiliki subkategori budget.</small>}
      </Card>
      <Card><div className="card-heading"><h2><IconBadge name="MapPinHouse" tone="goal" size={16}/>Tujuan utama</h2>
        <button className="button quiet" onClick={viewWealth}>Lihat tujuan<ChevronRight size={16}/></button></div>
        <div className="record-actions"><strong>{profile.name}</strong><GoalCompletion id={MAIN_GOAL_ID} achieved={goal.gap === 0} flash={goalFlash}/></div>
        <p className="goal-number">{money(financial.mainGoalBalance)} <small>/ {money(profile.target)}</small></p>
        <Progress value={financial.mainGoalBalance} max={profile.target} label="Progres tujuan utama"/>
        <p className="muted">Sisa {money(goal.gap)}{goal.due && ` · Tenggat ${formatDate(goal.due, shortDate)}`}</p>
        {financial.assetValueTotal > 0 && <p className="muted">Total nilai aset {money(financial.assetValueTotal)}.</p>}
      </Card>
    </div>
    {(finance.loans.length > 0 || finance.wallets.some(isCreditWallet)) && <Card><div className="card-heading">
      <h2><IconBadge name="HandCoins" tone="asset"/>Utang &amp; piutang</h2>
      <button className="button quiet" onClick={() => viewLoan()}>Lihat pinjaman</button></div>
      <LoanPositionFigures finance={finance} date={date}/>
    </Card>}
    <div className="two-col report-activity">
      <MonthActivity date={date} counts={activity.counts} selected={selectedDate} select={setSelected}/>
      <RecentActivity rows={visibleRows} selected={selectedDate} {...{ viewTransactions, viewEntry, indexes }}/>
    </div>
    <Card className={financial.creep > 10 ? 'caution-card' : ''}>
      <div className="icon-heading"><AlertTriangle size={19} aria-hidden="true"/><h2>Perubahan pengeluaran Keinginan</h2></div>
      <p>{financial.creep === null ? 'Belum ada pengeluaran pembanding pada rentang yang sama di periode lalu.'
        : `${financial.creep > 10 ? 'Waspada: ' : ''}Pengeluaran berubah ${percent(financial.creep)} dibanding rentang yang sama di periode lalu.`}</p>
      <small>{money(financial.currentConsumption)} periode ini · {money(financial.lastConsumption)} periode pembanding</small>
    </Card>
    {archive?.balances.length > 0 && <Card><h2 className="themed-heading"><IconBadge name="FileArchive" tone="neutral" size={16}/>Arsip saldo versi sebelumnya</h2>
      {archive.balances.map(item => <div className="record" key={item.id}><span>{item.name} · {item.type === 'asset' ? 'Aset' : 'Utang'}</span><strong>{money(item.amount)}</strong></div>)}
    </Card>}
  </>;
}

const seriesColor = index => `var(--finance-series-${index + 1})`;
function Breakdown({ title, amounts }) {
  const [chosen, setChosen] = useState(0);
  const all = [...amounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'id'));
  const total = all.reduce((sum, [, amount]) => sum + amount, 0);
  const display = all.slice(0, 7);
  if (all.length > 7) display.push([`Kategori lainnya (${all.length - 7})`, all.slice(7).reduce((sum, [, amount]) => sum + amount, 0)]);
  const index = Math.min(chosen, Math.max(0, display.length - 1));
  let cursor = 0;
  return <Card className="report-breakdown"><h2>{title}</h2>
    {!total ? <Empty variant="report">Belum ada transaksi untuk periode ini.</Empty> : <>
      <div className="report-donut">
        <svg viewBox="0 0 100 100" role="img" aria-label={`${title}, total ${money(total)}`}>
          <circle className="report-donut-track" cx="50" cy="50" r="38" fill="none" strokeWidth="12"/>
          {display.map(([name, amount], i) => {
            const share = amount / total * 100;
            const offset = -cursor;
            cursor += share;
            return <circle key={`${i}-${name}`} data-active={i === index} cx="50" cy="50" r="38" fill="none" strokeWidth="12"
              stroke={seriesColor(i)} strokeDasharray={`${share} ${100 - share}`} strokeDashoffset={offset} pathLength="100"
              transform="rotate(-90 50 50)" onPointerEnter={() => setChosen(i)} onClick={() => setChosen(i)}>
              <title>{name}: {money(amount)} ({percent(share)})</title>
            </circle>;
          })}
        </svg>
        <div className="report-chart-tooltip" role="status">
          <strong>{display[index][0]}</strong><span>{money(display[index][1])} · {percent(display[index][1] / total * 100)}</span>
        </div>
      </div>
      <ul className="report-chart-legend">{display.map(([name, amount], i) => <li key={`${i}-${name}`}>
        <button className="finance-row" aria-pressed={i === index} onFocus={() => setChosen(i)} onClick={() => setChosen(i)}>
          <span className="report-swatch" style={{ backgroundColor: seriesColor(i) }} aria-hidden="true"/>
          <span>{name}</span><strong>{money(amount)}</strong>
        </button>
      </li>)}</ul>
    </>}
  </Card>;
}

function ValueDelta({ change, previous }) {
  if (!change) return null;
  const label = change.percent === null ? '' : ` · ${change.percent > 0 ? '+' : ''}${percent(change.percent)}`;
  return <small>{signedMoney(change.amount)}{label} dari {money(previous)}</small>;
}

function ReportMetrics({ report }) {
  const labels = [['income', 'Pemasukan'], ['expense', 'Pengeluaran']];
  const delta = report.rate !== null && report.oldRate !== null ? report.rate - report.oldRate : null;
  return <div className="report-metrics">
    <Card className="metric-card"><p className="muted">Yang ditabung</p><strong><AnimatedNumber value={report.saved}/></strong>
      <ValueDelta change={report.changes.saved} previous={report.previous?.saved}/></Card>
    <Card className="metric-card"><p className="muted">Rasio menabung</p><strong>{percent(report.rate)}</strong>
      {delta !== null && <small>{delta > 0 ? '+' : ''}{percentages.format(delta)} poin persentase dari {percent(report.oldRate)}</small>}
      {report.rate === null && <small>Belum ada pemasukan.</small>}
    </Card>
    {labels.map(([key, title]) => <Card key={key} className="metric-card"><p className="muted">{title}</p>
      <strong><AnimatedNumber value={report[key]}/></strong><ValueDelta change={report.changes[key]} previous={report.previous?.[key]}/></Card>)}
  </div>;
}

function Trend({ items }) {
  const [selected, setSelected] = useState('');
  const current = items.find(item => item.start === selected) || items.at(-1);
  const max = Math.max(1, ...items.flatMap(item => [item.income, item.expense, item.saved]));
  const labels = [['income', 'Pemasukan'], ['expense', 'Pengeluaran'], ['saved', 'Yang ditabung']];
  return <Card><h2 className="themed-heading"><IconBadge name="ChartLine" tone="info" size={16}/>Tren 6 periode</h2>
    <div className="report-trend-scroll"><div className="report-trend" aria-label="Pilih periode untuk membaca nominal">
      {items.map(item => <button key={item.start} className="report-trend-day" aria-pressed={current?.start === item.start}
        aria-label={periodLabel(item)} onClick={() => setSelected(item.start)} onFocus={() => setSelected(item.start)}>
        <div className="report-trend-bars" aria-hidden="true">{labels.map(([key]) => <span key={key}
          data-series={key} style={{ '--trend-height': `${item[key] / max * 100}%` }}/>)}</div>
        <small>{formatDate(item.start, compactDate)}</small>
      </button>)}
    </div></div>
    {current && <div role="status" className="report-trend-detail">
      <strong>{periodLabel(current)}</strong><dl className="wealth-metrics">{labels.map(([key, name]) =>
        <div key={key}><dt><span className="report-swatch" data-series={key} aria-hidden="true"/>{name}</dt><dd>{money(current[key])}</dd></div>)}</dl>
    </div>}
  </Card>;
}

function HealthCard({ health }) {
  const items = [
    ['Rasio menabung', health.savingsScore, 40, health.rate === null ? 'Periode ini belum punya pemasukan.'
      : `Rasio ${percent(health.rate)} dibanding target 50%, dibatasi 40 poin.`],
    ['Dana darurat', health.emergencyScore, 30, !health.hasEmergency ? 'Belum ada aset bertipe Dana darurat.'
      : !health.averageClosedExpense ? 'Belum ada rata-rata pengeluaran periode tertutup.'
      : `${money(health.emergencyValue)} dibanding 3 × ${money(Math.round(health.averageClosedExpense))} rata-rata pengeluaran dari ${health.closedCount} periode.`],
    ['Kepatuhan budget', health.budgetScore, 30, !health.budgeted ? 'Belum ada kategori dengan anggaran.'
      : `30 × ${health.within}/${health.budgeted}, dari kategori beranggaran yang masih dalam batas.`]
  ];
  return <Card className="report-health"><div className="card-heading"><h2 className="themed-heading"><IconBadge name="HeartPulse" tone="income" size={16}/>Skor kesehatan finansial</h2>
    <strong>{health.score === null ? 'Belum cukup data' : `${health.score} / 100`}</strong></div>
    <dl className="records">{items.map(([name, value, max, text]) => <div className="record" key={name}>
      <div><dt>{name}</dt><dd><small>{text}</small></dd></div><strong>{value === null ? '—' : value} / {max}</strong>
    </div>)}</dl>
  </Card>;
}

function LoanPositionFigures({ finance, date }) {
  const {debt,receivable} = loanPosition(finance,date);
  return <dl className="finance-facts"><div><dt>Sisa utang</dt><dd>{money(debt)}</dd></div>
    <div><dt>Sisa piutang</dt><dd>{money(receivable)}</dd></div></dl>;
}
function LoanReport({ finance, period, cutoff, income }) {
  const result = loanPeriodReport(finance,period,cutoff);
  const periods = reportPeriods(finance.periodRules,period);
  const previous = periods[1] && loanPosition(finance,addDays(periods[1].end,-1));
  return <Card><h2 className="themed-heading"><IconBadge name="HandCoins" tone="asset"/>Utang &amp; piutang</h2>
    <dl className="finance-facts">
      <div><dt>Sisa utang</dt><dd>{money(result.debt)}</dd></div>
      {result.credit > 0 && <div><dt>Termasuk kartu kredit dan PayLater</dt><dd>{money(result.credit)}</dd></div>}
      {previous && <div><dt>Perubahan dari periode lalu</dt><dd>{signedMoney(result.debt - previous.debt)}</dd></div>}
      <div><dt>Bunga dibayar</dt><dd>{money(result.paidInterest)}</dd></div>
      <div><dt>Pokok piutang tertagih</dt><dd>{money(result.receivedPrincipal)}</dd></div>
      <div><dt>Pokok piutang lewat jatuh tempo</dt><dd>{money(result.overdue)}</dd></div>
      <div><dt>Rasio cicilan pokok terhadap pemasukan (patokan umum)</dt>
        <dd>{percent(income > 0 ? result.debtPrincipal / income * 100 : null)}</dd></div>
    </dl>
    <details><summary>Tren hingga 6 periode</summary><ul>{periods.map(item => {
      const end = addDays(item.end,-1);
      const position = loanPosition(finance,end < cutoff ? end : cutoff);
      return <li key={item.start}>{formatDate(item.start,monthName)} · Utang {money(position.debt)} · Piutang {money(position.receivable)}</li>;
    })}</ul></details>
  </Card>;
}

export function ReportPage({ state, financial, date, downloadCsv, exportBackup }) {
  const [anchor, setAnchor] = useState('');
  const { finance } = state;
  const period = useMemo(() => periodFor(finance.periodRules, anchor || date), [finance.periodRules, anchor, date]);
  const current = period.start === financial.currentPeriod.start;
  const cutoff = current ? date : addDays(period.end, -1);
  const report = useMemo(() => reportFor(finance, financial.periods, period, cutoff), [finance, financial.periods, period, cutoff]);
  const snapshot = useMemo(() => current ? financial : summarizeFinance(finance, cutoff), [finance, financial, cutoff, current]);
  const health = useMemo(() => financialHealth(finance, snapshot, period, date), [finance, snapshot, period, date]);
  function exportCsv() {
    downloadCsv(transactionsCsv(state, period, cutoff), `transaksi-${period.start}.csv`);
  }
  return <>
    {(finance.loans.length > 0 || finance.wallets.some(isCreditWallet)) && <LoanReport {...{ finance,period,cutoff }} income={snapshot.income}/>}
    <Card className="budget-period">
      <div className="budget-period-nav">
        <button className="button quiet icon-button" aria-label="Periode laporan sebelumnya" disabled={period.start <= finance.periodRules[0].effectiveFrom}
          onClick={() => setAnchor(shiftPeriod(finance.periodRules, period, -1).start)}><ChevronLeft size={20}/></button>
        <div><span className="muted"><CalendarDays size={15} aria-hidden="true"/> Periode laporan</span><h2>{periodLabel(period)}</h2></div>
        <button className="button quiet icon-button" aria-label="Periode laporan berikutnya" disabled={current}
          onClick={() => setAnchor(shiftPeriod(finance.periodRules, period, 1).start)}><ChevronRight size={20}/></button>
      </div>
      <div className="record-actions">
        <button className="button quiet" onClick={exportCsv}><Download size={17}/>Ekspor CSV</button>
        <button className="button quiet" onClick={exportBackup}><Download size={17}/>Cadangan JSON</button>
      </div>
      <small>{current && `Periode berjalan hingga ${formatDate(date, shortDate)}. `}{report.previousPeriod && `Pembanding: ${periodLabel(report.previousPeriod)}.`}</small>
    </Card>
    <ReportMetrics report={report}/>
    <Card><div className="card-heading"><h2 className="themed-heading"><IconBadge name="Waves" tone="asset" size={16}/>Arus kas bersih</h2><strong>{signedMoney(report.net)}</strong></div>
      {report.previousNet !== null && <p className="muted">Periode pembanding {signedMoney(report.previousNet)}.</p>}
    </Card>
    <div className="two-col">
      <Breakdown key={`in-${period.start}`} title="Dari mana uangmu" amounts={report.incomeSources}/>
      <Breakdown key={`out-${period.start}`} title="Ke mana uangmu" amounts={report.expenseSources}/>
    </div>
    <div className="two-col">
      <Card><h2 className="themed-heading"><IconBadge name="Repeat2" tone="goal" size={16}/>Kebiasaan harian</h2><dl className="wealth-metrics">
        <div><dt>Rata-rata pengeluaran per hari</dt><dd>{report.averageExpense === null ? '—' : money(report.averageExpense)}</dd></div>
        <div><dt>Hari dengan pengeluaran</dt><dd>{report.spendingDays} dari {report.elapsedDays}</dd></div>
        <div><dt>Hari paling boros</dt><dd>{report.highest ? `${formatDate(report.highest.date, compactDate)} · ${money(report.highest.amount)}` : '—'}</dd></div>
      </dl></Card>
      <HealthCard health={health}/>
    </div>
    <Trend key={period.start} items={report.trend}/>
  </>;
}
