import { loanPeriodReport } from './loan-report';
import { IconBadge } from './icons';
import { BudgetStatus } from './icons';
import { useMemo, useState } from 'react';
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, Coffee, Gift, Heart, Home, Leaf, Plus, Settings2,
  ShoppingBag, Target, Train, Wallet, CircleDot, ArrowDownToLine } from 'lucide-react';
import { addDays, formatDate, money, uid } from './model';
import { budgetFor, CATEGORY_ICONS, periodFor, schedulePeriodRule, shiftPeriod, summarizeBudget } from './finance-model';
import { archiveBudgetSubcategory, renameBudgetCategory, saveBudgetPlan, saveBudgetSubcategory } from './budget-actions';
import { decodeDestination, destinationKey, destinationName, goalName, useMobile } from './finance-ui';
import { AnimatedNumber, Card, EditButton, Empty, Field, MoneyField, Progress, Select, numberFrom } from './ui';

const iconOptions = {
  wallet: ['Dompet', Wallet], shopping: ['Belanja', ShoppingBag], home: ['Rumah', Home],
  heart: ['Kesehatan', Heart], book: ['Pendidikan', BookOpen], coffee: ['Makanan dan minuman', Coffee],
  gift: ['Hadiah', Gift], transport: ['Transportasi', Train], target: ['Target', Target],
  leaf: ['Tabungan', Leaf], income: ['Pemasukan', ArrowDownToLine], other: ['Lainnya', CircleDot]
};
const statusLabels = { safe: 'Aman', warning: 'Waspada', over: 'Lewat' };
const percent = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2, useGrouping: false });
const periodLabel = period => `${formatDate(period.start, { day: 'numeric', month: 'short', year: 'numeric' })} – ${formatDate(addDays(period.end, -1), { day: 'numeric', month: 'short', year: 'numeric' })}`;

function parsePercent(value) {
  if (!/^\d{1,3}(?:[,.]\d{1,2})?$/.test(value.trim())) throw new Error('Isi persentase antara 0 dan 100, dengan maksimal dua angka desimal.');
  const [whole, decimal = ''] = value.trim().split(/[,.]/);
  const points = Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
  if (points > 10_000) throw new Error('Persentase tiap kategori maksimal 100%.');
  return points;
}

function openPlan(workspace, finance, period) {
  const plan = budgetFor(finance, period.start);
  const shares = new Map(plan.categories.map(item => [item.categoryId, item.shareBps]));
  const categories = finance.categories.filter(item => item.role !== 'income');
  workspace.form({
    title: 'Atur budget periode',
    content: <>
      <p className="muted">{periodLabel(period)}</p>
      <MoneyField label="Total anggaran (Rp)" name="total" initial={plan.total} initialFocus/>
      {categories.map(item => <Field key={item.id} label={`${item.name} (%)`} name={item.id} inputMode="decimal"
        defaultValue={percent.format((shares.get(item.id) || 0) / 100)} required/>)}
      <small>Jumlah pembagian maksimal 100%. Selisih tetap tersedia sebagai anggaran yang belum dibagi.</small>
    </>,
    save: form => workspace.change(current => saveBudgetPlan(current, period.start, numberFrom(form.total),
      Object.fromEntries(categories.map(item => [item.id, parsePercent(form[item.id])]))), 'Budget periode disimpan.')
  });
}

function PeriodRuleFields({ finance, date }) {
  const currentPeriod = periodFor(finance.periodRules, date);
  const currentRule = finance.periodRules.findLast(item => item.effectiveFrom <= date);
  const scheduled = finance.periodRules.find(item => item.effectiveFrom === currentPeriod.end);
  const [day, setDay] = useState(String(scheduled?.startDay ?? currentRule.startDay));
  let preview;
  let warning;
  let transition = false;
  if (day !== '') {
    try {
      const next = schedulePeriodRule(finance, date, Number(day));
      preview = periodFor(next.periodRules, currentPeriod.end);
      transition = Number(preview.start.slice(-2)) !== Number(day);
    } catch (error) { warning = error.message; }
  }
  return <>
    <p>Periode berjalan tetap berlaku sampai {formatDate(addDays(currentPeriod.end, -1))}.</p>
    <Field label="Hari mulai periode (1–28)" name="startDay" type="number" min="1" max="28" step="1"
      value={day} onChange={event => setDay(event.target.value)} required/>
    {preview && <p role="status">{transition ? 'Periode transisi: ' : 'Periode berikutnya: '}{periodLabel(preview)}</p>}
    {warning && <p role="status" className="muted">{warning}</p>}
  </>;
}

function openPeriodRule(workspace, finance, date) {
  workspace.form({
    title: 'Atur hari mulai',
    content: <PeriodRuleFields {...{ finance, date }}/>,
    save: form => workspace.change(current => schedulePeriodRule(current, date, Number(form.startDay)), 'Hari mulai periode disimpan.')
  });
}

function openRename(workspace, category) {
  workspace.form({
    title: 'Ubah nama kategori',
    content: <>
      <Field label="Nama kategori" name="name" defaultValue={category.name} maxLength={80} required/>
      <small>Nama ini dipakai pada semua periode.</small>
    </>,
    save: form => workspace.change(current => renameBudgetCategory(current, category.id, form.name), 'Nama kategori diperbarui.')
  });
}

function openSubcategory(workspace, state, period, category, item, planned) {
  const { finance, profile } = state;
  const saved = planned?.destination;
  const goals = finance.goals.filter(goal => !goal.archivedOn || (saved?.type === 'goal' && saved.id === goal.id));
  const assets = finance.assets.filter(asset => !asset.archivedOn || (saved?.type === 'asset' && saved.id === asset.id));
  workspace.form({
    title: item ? 'Ubah subkategori' : 'Tambah subkategori',
    content: <>
      <p className="muted">{category.name} · {periodLabel(period)}</p>
      <Field label="Nama subkategori" name="name" defaultValue={item?.name} maxLength={80} required/>
      <Select label="Ikon" name="icon" options={CATEGORY_ICONS.map(key => [key, iconOptions[key][0]])} defaultValue={item?.icon || 'other'}/>
      <MoneyField label="Anggaran subkategori (Rp)" name="amount" initial={planned?.amount ?? 0}/>
      {category.role === 'savings' && <>
        <Select label="Tautkan tujuan atau aset" name="destination" options={[
          ['', 'Tanpa tautan'], ...goals.map(goal => [`goal:${goal.id}`, `Tujuan · ${goalName(goal, profile)}`]),
          ...assets.map(asset => [`asset:${asset.id}`, `Aset · ${asset.name}`])
        ]} defaultValue={destinationKey(saved)}/>
        <small>Pengeluaran baru pada subkategori tertaut akan dicatat sebagai alokasi. Riwayat yang sudah tersimpan tetap memakai tujuan semula.</small>
      </>}
    </>,
    save: form => workspace.change(current => saveBudgetSubcategory(current, period.start, category.id, {
      name: form.name, icon: form.icon, amount: numberFrom(form.amount), destination: decodeDestination(form.destination)
    }, item?.id, uid()), item ? 'Subkategori diperbarui.' : 'Subkategori ditambahkan.')
  });
}

function Status({ value }) {
  return <span className="budget-status" data-status={value}>{statusLabels[value]}</span>;
}

function BudgetMetrics({ value, title }) {
  return <>
    <Progress value={value.spent} max={value.budgeted} label={`Pemakaian ${title}`}/>
    <dl className="budget-metrics">
      <div><dt>Dianggarkan</dt><dd>{money(value.budgeted)}</dd></div>
      <div><dt>Terpakai</dt><dd>{money(value.spent)}</dd></div>
      <div><dt>Sisa</dt><dd>{money(value.remaining)}</dd></div>
    </dl>
  </>;
}

function Subcategories({ state, date, workspace, period, category, plan, summary }) {
  const { finance, profile } = state;
  const planned = new Map(plan.subcategories.map(item => [item.subcategoryId, item]));
  const entries = finance.subcategories.filter(item => item.categoryId === category.id
    && (!item.archivedOn || planned.has(item.id) || summary.subcategories.get(item.id).spent > 0));
  function archive(item) {
    workspace.confirm({
      title: 'Arsipkan subkategori?',
      message: `${item.name} tetap tercatat dalam riwayat. Subkategori ini tidak tersedia untuk transaksi baru.`,
      caption: 'Arsipkan',
      run: () => workspace.change(current => archiveBudgetSubcategory(current, item.id, date),
        'Subkategori diarsipkan.', undefined, true)
    });
  }
  return <div className="budget-subcategories">
    <div className="card-heading"><h3>Subkategori</h3>
      <button className="button quiet" onClick={() => openSubcategory(workspace, state, period, category)}><Plus size={17}/>Tambah subkategori</button>
    </div>
    {!entries.length && <Empty variant="budget">Belum ada subkategori pada kategori ini.</Empty>}
    {entries.map(item => {
      const amount = summary.subcategories.get(item.id);
      const planRow = planned.get(item.id);
      const [iconLabel, Icon] = iconOptions[item.icon];
      const target = destinationName(finance, planRow?.destination, profile);
      return <section className="budget-subcategory" key={item.id}>
        <div className="card-heading">
          <div className="finance-heading"><span className="wallet-icon" title={iconLabel}><Icon size={17} aria-hidden="true"/></span>
            <div><h3>{item.name}</h3>{target && <small>Alokasi ke {target}</small>}{item.archivedOn && <small>Arsip</small>}</div>
          </div><BudgetStatus budgeted={amount.budgeted} spent={amount.spent}/>
        </div>
        <BudgetMetrics value={amount} title={item.name}/>
        {!item.archivedOn && <div className="record-actions">
          <EditButton label="Ubah" onClick={() => openSubcategory(workspace, state, period, category, item, planRow)}/>
          <button className="button quiet" onClick={() => archive(item)}>Arsipkan</button>
        </div>}
      </section>;
    })}
  </div>;
}

function CategoryDetail({ category, summary, workspace, ...props }) {
  const values = summary.categories.get(category.id);
  return <>
    <div className="card-heading">
      <h2>{category.name}</h2><EditButton label="Ubah nama" onClick={() => openRename(workspace, category)}/>
    </div>
    <p className="budget-unassigned"><span>Belum dialokasikan ke subkategori</span><strong>{money(values.unassigned)}</strong></p>
    <Subcategories {...{ category, summary, workspace }} {...props}/>
  </>;
}

export function BudgetPage({ state, financial, date, workspace, prefs, setPrefs }) {
  const { finance } = state;
  const mobile = useMobile();
  const [anchor, setAnchor] = useState('');
  const [selected, setSelected] = useState('needs');
  const period = useMemo(() => periodFor(finance.periodRules, anchor || date), [finance.periodRules, anchor, date]);
  const reading = financial.periods.get(period.start);
  const plan = useMemo(() => budgetFor(finance, period.start), [finance, period.start]);
  const summary = useMemo(() => summarizeBudget(finance, period, date, reading), [finance, period, date, reading]);
  const current = financial.currentPeriod.start === period.start;
  const loanInfo = finance.loans.length && ! (period.start > date) ? loanPeriodReport(finance,period,date) : null;
  const daily = current && prefs?.reserveLoanBudget && loanInfo && summary.dailyRemaining !== null
    ? Math.floor(Math.max(0,summary.spendable - loanInfo.pending) / Math.max(1,summary.daysLeft)) : summary.dailyRemaining;
  const past = period.end <= date;
  const future = period.start > date;
  const canGoBack = period.start > finance.periodRules[0].effectiveFrom;
  const categories = finance.categories.filter(category => category.role !== 'income');
  const active = categories.find(category => category.id === selected) || categories[0];
  const shares = new Map(plan.categories.map(item => [item.categoryId, item.shareBps]));
  const fromPrior = !finance.budgets.some(item => item.periodStart === period.start)
    && finance.budgets.some(item => item.periodStart < period.start);
  const detailProps = { state, date, workspace, period, plan, summary };
  const navigate = offset => setAnchor(shiftPeriod(finance.periodRules, period, offset).start);
  return <>
    <Card className="budget-period">
      <div className="budget-period-nav">
        <button className="button quiet icon-button" aria-label="Periode sebelumnya" disabled={!canGoBack} onClick={() => navigate(-1)}><ChevronLeft size={20}/></button>
        <div><span className="muted"><CalendarDays size={15} aria-hidden="true"/> {current ? 'Periode berjalan' : past ? 'Periode selesai' : 'Periode mendatang'}</span>
          <h2>{periodLabel(period)}</h2></div>
        <button className="button quiet icon-button" aria-label="Periode berikutnya" onClick={() => navigate(1)}><ChevronRight size={20}/></button>
      </div>
      <div className="record-actions">
        {!current && <button className="button quiet" onClick={() => setAnchor('')}>Periode sekarang</button>}
        <button className="button quiet" onClick={() => openPeriodRule(workspace, finance, date)}><Settings2 size={17}/>Atur hari mulai</button>
      </div>
    </Card>
    <Card className="feature-card budget-hero">
      <div className="card-heading"><div><h2 className="themed-heading"><IconBadge name="LayoutGrid" tone="saving" size={16}/>Sisa anggaran</h2><strong className="metric-value"><AnimatedNumber value={summary.budgetRemaining}/></strong></div>
        <button className="button primary" onClick={() => openPlan(workspace, finance, period)}><Settings2 size={17}/>Atur budget</button></div>
      <BudgetMetrics value={{ budgeted: summary.budgeted, remaining: summary.budgetRemaining,
        spent: summary.budgeted - summary.budgetRemaining }} title="periode"/>
      <div className="goal-details">
        <div><small>{past ? 'Sisa belanja akhir periode' : 'Budget harian yang tersisa'}</small>
          <strong>{past ? money(summary.spendable) : `${money(daily ?? 0)} / hari`}</strong></div>
        {!past && <div><small>Hari tersisa</small><strong>{summary.daysLeft}{future ? ' sejak periode dimulai' : ''}</strong></div>}
        {summary.unassigned > 0 && <div><small>Belum dibagi ke kategori</small><strong>{money(summary.unassigned)}</strong></div>}
      </div>
      {fromPrior && <small>Rencana periode sebelumnya disalin sebagai titik awal. Simpan untuk menetapkan budget periode ini.</small>}
    </Card>
    {loanInfo && <Card><p>Cicilan pokok periode ini · {money(loanInfo.debtPrincipal)} (di luar kategori)</p>
      {current && <label className="setting-row"><span>Sisihkan cicilan pokok belum dibayar dari budget harian · {money(loanInfo.pending)}</span>
        <input type="checkbox" checked={Boolean(prefs?.reserveLoanBudget)} onChange={event => setPrefs({reserveLoanBudget:event.target.checked})}/>
      </label>}</Card>}
    {reading?.uncategorizedExpense > 0 && <p className="budget-note">
      Pengeluaran tanpa subkategori sebesar {money(reading.uncategorizedExpense)} belum mengurangi budget kategori.
    </p>}
    <div className="finance-split budget-split">
      <div className="page-stack">
        {categories.map(category => {
          const amount = summary.categories.get(category.id);
          const title = <><span>{category.name}</span><small>{percent.format((shares.get(category.id) || 0) / 100)}%</small><BudgetStatus budgeted={amount.budgeted} spent={amount.spent}/></>;
          return <Card key={category.id}>
            {mobile ? <details className="budget-category-details">
              <summary>{title}</summary>
              <BudgetMetrics value={amount} title={category.name}/>
              <CategoryDetail category={category} {...detailProps}/>
            </details> : <>
              <button className="budget-category-heading" aria-pressed={selected === category.id} onClick={() => setSelected(category.id)}>{title}</button>
              <BudgetMetrics value={amount} title={category.name}/>
            </>}
          </Card>;
        })}
      </div>
      {!mobile && <Card><CategoryDetail category={active} {...detailProps}/></Card>}
    </div>
  </>;
}
