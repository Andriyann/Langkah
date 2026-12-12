import { greetingFor, nicknameFor } from './profile';
import { Avatar } from './profile-avatar';
import { dueLoans, LoanReminders } from './loan-payment-ui';
import { LoanPage } from './loan-ui';
import { IconBadge } from './icons';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronRight, Flame, Play, Plus, Search, Sparkles } from 'lucide-react';
import {
  addDays, consecutive, curve, dateSpan, focusAreas, formatDate,
  initialState, integer, isDone, money, project, tracks, weekStart
} from './model';
import {
  AnimatedNumber, Calendar, Card, DeleteButton, EditButton, Empty, Field, GrowthChart, Heading, Metric, MoneyField,
  Progress, ProgressRing, Select
} from './ui';
import { FinanceNavigation, TransactionsPage, WalletPage } from './finance-ui';
import { BudgetPage } from './budget-ui';
import { MAIN_GOAL_ID } from './finance-model';
import { GoalCompletion } from './finance-motion-ui';
import { WealthPage } from './wealth-ui';
import { FinanceOverview, ReportPage } from './finance-report-ui';
import { Badges, Tunas, TunasArt } from './engagement-ui';

const emptySteps = 'Belum ada langkah. Pilih tindakan yang bisa kamu mulai dalam dua menit.';
const percentage = value => `${integer.format(Math.round(value))}%`;
const shortDate = { day: 'numeric', month: 'short' };

function StepList({ items, date, edit, toggle, remove, startFocus, emptyContent }) {
  if (!items.length) return emptyContent ?? <Empty action={() => edit('steps')} label="Buat langkah">{emptySteps}</Empty>;
  return <ul className="records">{items.map(step => <li className="record" key={step.id}>
    <label className="step-check">
      <input type="checkbox" checked={isDone(step, date)} onChange={() => toggle(step)} aria-label={step.name}/>
      <span><strong>{step.name}</strong><small>
        <span className="tag">{step.category}</span> {step.minutes} mnt
        {step.cue && ` · ${step.cue}`}
        {step.date && ` · ${formatDate(step.date, shortDate)}`}
      </small></span>
    </label>
    <div className="record-actions">
      <button className="button quiet small" aria-label={`Mulai fokus: ${step.name}`} onClick={() => startFocus(step)}><Play size={14}/>Mulai</button>
      <EditButton onClick={() => edit('steps', step)}/>
      <DeleteButton label={`Hapus ${step.name}`} onClick={() => remove('steps', step.id)}/>
    </div>
  </li>)}</ul>;
}

const defaultProfile = initialState().profile;

function Onboarding({ state, edit, recordTransaction }) {
  const hasProfile = Boolean(state.profile.name.trim())
    && Object.keys(defaultProfile).some(key => state.profile[key] !== defaultProfile[key]);
  const items = [
    { label: 'Isi impian', complete: hasProfile, action: () => edit('profile') },
    { label: 'Tambah langkah pertama', complete: state.steps.length > 0 },
    { label: 'Catat transaksi', complete: state.finance.transactions.length > 0, action: () => recordTransaction() }
  ];
  const completed = items.filter(item => item.complete).length;
  if (completed === items.length) return null;
  return <Card className="onboarding">
    <div className="card-heading"><h2 className="themed-heading"><IconBadge name="Signpost" tone="saving" size={16}/>Mulai dari sini</h2><span className="onboarding-progress" role="status">{completed} dari {items.length}</span></div>
    <ol>{items.map(({ label, complete, action }, index) => {
      const content = <>
        {complete ? <><Check size={17} aria-hidden="true"/><span className="sr-only">Selesai.</span></>
          : <span className="tag" aria-hidden="true">{index + 1}</span>}
        {label}
      </>;
      return <li key={label}>{action && !complete
        ? <button className="button quiet onboarding-step" onClick={action}>{content}</button>
        : <span className="onboarding-step" data-complete={complete}>{content}</span>}
      </li>;
    })}</ol>
  </Card>;
}

function QuickStep({ save }) {
  return <div className="quick-step">
    <div className="quick-step-art"><TunasArt stage={0} happy={false}/></div>
    <form onSubmit={event => {
      event.preventDefault();
      const form = event.currentTarget;
      if (save(new FormData(form).get('name'))) form.reset();
    }}>
      <label className="sr-only" htmlFor="quick-step-name">Tulis langkah pertamamu</label>
      <input id="quick-step-name" name="name" maxLength={250} required pattern={'.*\\S.*'} enterKeyHint="done" placeholder="Tulis langkah pertamamu…"/>
      <small>Tekan Enter untuk menyimpan.</small>
    </form>
  </div>;
}

export function TodayPage({ state, date, financial, goal, counts, edit, toggle, remove, opening, tunas, startFocus, addQuickStep, recordTransaction, showWealth, goalFlash, financeWorkspace, prefs, avatar }) {
  const hour = new Date().getHours();
  const greeting = greetingFor(hour,nicknameFor(prefs));
  const streak = consecutive(counts, date);
  const previousStreak = useRef(streak);
  const [roll, setRoll] = useState(false);
  useEffect(() => {
    const increased = streak > previousStreak.current;
    previousStreak.current = streak;
    if (!increased) { setRoll(false); return; }
    setRoll(true);
    const handle = setTimeout(() => setRoll(false), 250);
    return () => clearTimeout(handle);
  }, [streak]);
  const currentSteps = state.steps.filter(step =>
    (!step.date || step.date <= date)
      && (step.repeat === 'daily' || !isDone(step, date) || step.done.includes(date))
  ).sort((a, b) => Number(isDone(a, date)) - Number(isDone(b, date)));
  const hasSteps = state.steps.length > 0;
  const weekCounts = Array.from({ length: 7 }, (_, index) => counts[addDays(date, -index)] || 0);
  const weeklyTotal = weekCounts.reduce((total, count) => total + count, 0);
  const activeDays = weekCounts.filter(Boolean).length;
  const balance = financial.mainGoalBalance;
  const projected = project(balance, financial.average, 0, state.profile.target, date);
  const onTrack = !goal.gap || (goal.due && projected && projected.date <= goal.due);
  const countdown = goal.days === null ? 'Atur tanggal lahir'
    : goal.days === 0 ? 'Target jatuh hari ini' : 'Tenggat telah lewat';
  return <div className="page-stack">
    <section className="hero opening-hero" data-compact={hasSteps}>
      <div className="today-hero-copy"><div className="flex flex-wrap items-center justify-between gap-3" data-opening-item="greeting">
        <p className="eyebrow profile-greeting"><Avatar avatar={avatar} name={prefs.displayName} size={28}/><span>{greeting}</span></p>
        <button className="hero-badge" onClick={() => edit('profile')}>{goal.days > 0
          ? <><AnimatedNumber value={goal.days} format={integer.format} opening={opening} introOnly/> hari menuju target</>
          : countdown}</button>
      </div>
      <div className="today-hero-body">
        <div>
          <div className="today-title"><IconBadge name="House" tone="saving" size={24}/><h1 className="opening-title"><span><span>Satu langkah</span></span>{' '}<span><span>kecil.</span></span></h1></div>
          {!hasSteps && <p data-opening-item="action">Pilih satu hal yang bisa kamu lakukan hari ini.</p>}
        </div>
        <div data-opening-item="action">
          <button className="button primary" onClick={() => edit('steps')}><Plus size={18}/>Tambah langkah</button>
        </div>
      </div>
      </div><Tunas variant="hero" {...tunas}/>
    </section>
    <div className="two-col daily-layout" data-opening-item="steps">
      <Card className={currentSteps.length ? '' : 'today-steps-empty'}><h2 className="themed-heading"><IconBadge name="ListTodo" tone="income" size={16}/>Langkah hari ini</h2>
        <StepList items={currentSteps.slice(0, 5)} emptyContent={<QuickStep save={addQuickStep}/>} {...{ date, edit, toggle, remove, startFocus }}/></Card>
      <Card className="today-week">
        <h2 className="themed-heading"><IconBadge name="CalendarRange" tone="info" size={16}/>7 hari terakhir</h2>
        <Calendar date={date} counts={counts} days={7}/>
        {weeklyTotal === 0 && <p className="week-first-step">Centang langkah pertamamu untuk mulai mengisi kalender.</p>}
        <div className="today-week-summary">
          <div><strong>{integer.format(weeklyTotal)}</strong><small>Langkah selesai</small></div>
          <div><strong>{activeDays} dari 7</strong><small>Hari aktif</small></div>
          <div><strong className="streak-number"><Flame size={16} className="streak-flame" aria-hidden="true"/>
            <span data-streak-roll={roll ? '' : undefined}>
              <AnimatedNumber value={streak} format={integer.format} opening={opening} introOnly/> hari
            </span></strong><small>Berturut-turut</small></div>
        </div>
      </Card>
    </div>
    <LoanReminders finance={state.finance} {...{ date, financial }} workspace={financeWorkspace}/>
    <Onboarding {...{ state, edit, recordTransaction }}/>
    <div className="opening-goal" data-opening-item="goal"><h2 className="line-heading themed-heading"><IconBadge name="Sunrise" tone="goal" size={16}/>Impianmu</h2>
    <Card>
      <div className="card-heading"><div><h2 className="themed-heading"><IconBadge name="Target" tone="goal" size={16}/>{state.profile.name}</h2><p className="muted">{state.profile.why}</p></div>
        <div className="record-actions"><GoalCompletion id={MAIN_GOAL_ID} achieved={goal.gap === 0} flash={goalFlash}/>
          <EditButton onClick={() => edit('profile')}/>
          <button className="button quiet" onClick={showWealth}>Lihat tujuan<ChevronRight size={16}/></button></div></div>
      <div className="goal-progress-heading"><p className="goal-number"><AnimatedNumber value={balance} opening={opening} introOnly/> <small>/ {money(state.profile.target)}</small></p>
        <ProgressRing value={balance} max={state.profile.target} opening={opening}/>
      </div>
      <Progress value={balance} max={state.profile.target} label="Progres impian" opening={opening} introOnly/>
      <div className="goal-details">
        <div><small>Sisa menuju target</small><strong>{money(goal.gap)}</strong></div>
        <div><small>Target nabung bulan ini</small><strong>{goal.monthGoal === null ? 'Atur tenggat' : money(goal.monthGoal)}</strong></div>
        {goal.due && <span className={`status ${onTrack ? 'good' : 'warning'}`}>{onTrack ? 'Sesuai rencana' : 'Perlu dipercepat'}</span>}
      </div>
    </Card></div>
  </div>;
}

export function DreamsPage({ state, date, financial, goal, edit, update, showWealth, goalFlash }) {
  const balance = financial.mainGoalBalance;
  const milestones = [
    [25_000_000, 'Fondasi & Dana Darurat'], [50_000_000, 'Momentum Awal'], [100_000_000, 'Setengah Jalan'],
    [state.profile.target, 'Target Utama Usia 24'], [state.profile.next, 'Ekspansi & Kebebasan Modal']
  ];
  return <div className="page-stack">
    <Heading title="Impian" icon="Flag"/>
    <Card className="feature-card"><div className="card-heading"><h2 className="themed-heading"><IconBadge name="Target" tone="goal" size={16}/>{state.profile.name}</h2>
      <div className="record-actions"><GoalCompletion id={MAIN_GOAL_ID} achieved={goal.gap === 0} flash={goalFlash}/>
        <EditButton onClick={() => edit('profile')}/>
        <button className="button quiet" onClick={showWealth}>Lihat tujuan<ChevronRight size={16}/></button></div>
    </div>
      <p className="goal-number"><AnimatedNumber value={balance}/> <small>/ {money(state.profile.target)}</small></p>
      <Progress value={balance} max={state.profile.target} label="Progres impian utama"/>
      <div className="goal-details">
        <div><small>Target Lanjutan</small><strong>{money(state.profile.next)}</strong></div>
        <div><small>Tanggal Target Usia 24</small><strong>{formatDate(goal.due)}</strong></div>
      </div>
      <p className="why"><strong>Alasan utama</strong><br/>{state.profile.why || 'Belum ditulis.'}</p>
    </Card>
    <div className="two-col dreams-layout"><div className="milestones"><div className="card-heading"><h2 className="themed-heading"><IconBadge name="Milestone" tone="goal" size={16}/>Tangga milestone</h2><small>Rata-rata alokasi {money(financial.average)}/bulan</small></div>
    <div className="milestones">{milestones.map(([amount, label], index) => {
      const eta = project(balance, financial.average, 0, amount, date);
      return <Card className="milestone" key={label}>
        <div className={`milestone-number ${balance >= amount ? 'completed' : ''}`}>{balance >= amount ? <Check size={18}/> : index + 1}</div>
        <div><h3>{label}</h3><p className="muted">{balance >= amount ? 'Tercapai' : eta ? `Estimasi ${formatDate(eta.date)}` : 'Belum ada estimasi'}</p></div>
        <div><strong>{money(amount)}</strong><Progress value={balance} max={amount} label={label}/></div>
      </Card>;
    })}</div></div>
    <Card><div className="card-heading"><h2 className="themed-heading"><IconBadge name="Stars" tone="saving" size={16}/>Impian pendukung</h2><button className="button quiet" onClick={() => edit('supporting')}><Plus size={16}/>Tambah</button></div>
      {state.supporting.length ? <ul className="records">{state.supporting.map(item => <li className="record" key={item.id}>
        <label className="step-check"><input type="checkbox" checked={item.done} onChange={() => update('supporting', { ...item, done: !item.done })}/><strong>{item.name}</strong></label>
        <EditButton onClick={() => edit('supporting', item)}/>
      </li>)}</ul> : <Empty action={() => edit('supporting')} label="Tambah impian pendukung">Simpan target karier, pendidikan, atau bisnis di sini.</Empty>}
    </Card></div>
    {state.finance.legacyArchive?.goals.length > 0 && <Card><h2 className="themed-heading"><IconBadge name="ArchiveRestore" tone="neutral" size={16}/>Arsip impian versi sebelumnya</h2>
      {state.finance.legacyArchive.goals.map(item => <div className="record" key={item.id}><span>{item.name}</span><strong>{item.type === 'count' ? integer.format(item.target) : money(item.target)}</strong></div>)}
    </Card>}
  </div>;
}

const microIdeas = {
  financial: ['Buka catatan transaksi', 'Catat nominal pertama', 'Pilih satu pengeluaran untuk diperiksa'],
  study: ['Buka materi dan baca satu paragraf', 'Tulis satu pertanyaan', 'Siapkan satu latihan yang bisa dicoba'],
  outreach: ['Temukan satu orang yang perlu dihubungi', 'Tulis kalimat pembuka', 'Buka draf dan isi subjek pesan'],
  movement: ['Siapkan pakaian atau alat', 'Atur pengatur waktu dua menit', 'Mulai dengan satu gerakan ringan'],
  general: ['Siapkan alat atau dokumen pertama', 'Tulis hasil terkecil yang ingin dicapai', 'Atur waktu dua menit dan mulai bagian termudah']
};

function MicroStep({ edit }) {
  const [task, setTask] = useState('');
  const [kind, setKind] = useState('auto');
  const [result, setResult] = useState(null);
  function generate(event) {
    event.preventDefault();
    const name = task.trim();
    if (!name) return;
    const inferred = [
      ['financial', /uang|saldo|anggaran|transaksi|pengeluaran|tagihan|tabung|investasi/i],
      ['study', /belajar|baca|kursus|ujian|riset|materi|latihan soal/i],
      ['outreach', /hubungi|email|pesan|kirim|klien|lamar|proposal|penawaran/i],
      ['movement', /olahraga|lari|jalan kaki|senam|sepeda|latihan fisik/i]
    ].find(([, pattern]) => pattern.test(name))?.[0] || 'general';
    setResult({ task: name, ideas: microIdeas[kind === 'auto' ? inferred : kind] });
  }
  return <Card><div className="icon-heading"><Sparkles size={19}/><h2>Pemecah aksi 2 menit</h2></div>
    <form className="micro-form" onSubmit={generate}>
      <Field label="Tugas besar" value={task} onChange={event => { setTask(event.target.value); setResult(null); }} required maxLength={180}/>
      <Select label="Jenis tugas" value={kind} onChange={event => { setKind(event.target.value); setResult(null); }} options={[
        ['auto', 'Deteksi dari judul'], ['financial', 'Keuangan'], ['study', 'Belajar'],
        ['outreach', 'Komunikasi'], ['movement', 'Aktivitas fisik'], ['general', 'Lainnya']
      ]}/>
      <button className="button quiet" type="submit">Pecah aksi<ArrowRight size={16}/></button>
    </form>
    {result && <div className="micro-result micro-options"><h3>Pilih langkah pertama</h3>
      {result.ideas.map(idea => <button key={idea} className="button quiet" onClick={() =>
        edit('steps', { name: `${idea} — ${result.task}`, minutes: 2 })}><Plus size={16}/>{idea}</button>)}
    </div>}
  </Card>;
}

export function StepsPage({ state, date, counts, edit, toggle, remove, startFocus }) {
  const [filter, setFilter] = useState('');
  const filtered = state.steps.filter(step => !filter || step.track === filter);
  return <div className="page-stack">
    <Heading title="Langkah" icon="Footprints" action={() => edit('steps')}>Tambah langkah</Heading>
    <div className="two-col steps-layout"><Card><div className="card-heading"><h2 className="themed-heading"><IconBadge name="ListChecks" tone="income" size={16}/>Rencana aksi</h2><Select label="Jalur aksi" options={[[ '', 'Semua jalur' ], ...tracks]} value={filter} onChange={event => setFilter(event.target.value)}/></div>
      {(filter ? [filter] : tracks).map(track => <div className="track" key={track}>
        <h3>{track}</h3><StepList items={filtered.filter(step => step.track === track)} {...{ date, edit, toggle, remove, startFocus }}/>
      </div>)}
    </Card>
    <div className="page-stack"><MicroStep edit={edit}/>
    <Card><h2 className="themed-heading"><IconBadge name="CalendarCheck" tone="info" size={16}/>Kalender konsistensi 30 hari</h2><Calendar date={date} counts={counts} days={30}/>
      <div className="calendar-legend"><small>Sedikit</small>{[0, 1, 2, 3].map(level => <span className={`calendar-cell level-${level}`} key={level}/>)}<small>Banyak</small></div>
    </Card></div></div>
  </div>;
}

export function FinancePage({ state, financial, date, goal, financeWorkspace, recordTransaction,
  recordAllocation, goPage, goalFlash, financeTab: tab, setFinanceTab: setTab, downloadCsv, exportBackup, prefs, setPrefs }) {
  const [loanView, setLoanView] = useState('');
  const viewLoan = id => { setLoanView(id || ''); setTab('Utang & Piutang'); };
  const [transactionView, setTransactionView] = useState(null);
  function menu(next) {
    if (next === 'Transaksi' && tab !== next) setTransactionView(null);
    setTab(next);
  }
  function viewTransactions(onDate, entryId) {
    setTransactionView({ date: onDate, entryId });
    setTab('Transaksi');
  }
  return <div className="page-stack finance-workspace">
    <Heading title="Keuangan" icon="CircleDollarSign"/>
    <FinanceNavigation value={tab} select={menu} record={recordTransaction} dueCount={dueLoans(state.finance,date).length}/>
    {tab === 'Ringkasan' && <FinanceOverview {...{ state, financial, date, goal, viewTransactions, viewLoan }}
      viewEntry={entry => viewTransactions(entry.date, entry.id)} viewWealth={() => setTab('Tujuan & Aset')} goalFlash={goalFlash} viewWallets={() => setTab('Dompet')} viewBudget={() => setTab('Budget')}/>}
    {tab === 'Dompet' && <WalletPage finance={state.finance} {...{ financial, date }} workspace={financeWorkspace} record={recordTransaction}/>}
    {tab === 'Transaksi' && <TransactionsPage finance={state.finance} profile={state.profile} financial={financial}
      workspace={financeWorkspace} record={recordTransaction} initialView={transactionView} viewLoan={viewLoan}/>}
    {tab === 'Budget' && <BudgetPage {...{ state, financial, date, prefs, setPrefs }} workspace={financeWorkspace}/>}
    {tab === 'Tujuan & Aset' && <WealthPage {...{ state, financial, date, recordAllocation, goPage, goalFlash }} mainPlan={goal} workspace={financeWorkspace}/>}
    {tab === 'Utang & Piutang' && <LoanPage priority={prefs?.loanPriority} setPriority={value => setPrefs({loanPriority:value})} initialLoanId={loanView} finance={state.finance} {...{ date, financial }} workspace={financeWorkspace}/>}
    {tab === 'Laporan' && <ReportPage {...{ state, financial, date, downloadCsv, exportBackup }}/>}
  </div>;
}

function Slider({ label, value, min = 0, max, step = 1, format, onChange }) {
  return <label className="slider"><span>{label} <strong>{format(value)}</strong></span>
    <input type="range" value={value} min={min} max={max} step={step} onChange={event => onChange(Number(event.target.value))}/>
    <small><span>{format(min)}</span><span>{format(max)}</span></small>
  </label>;
}

export function SimulationPage({ state, date, financial, goal, setSection, showWealth }) {
  const { simulation, profile } = state;
  const start = financial.mainGoalBalance;
  const contribution = simulation.regular + simulation.extra;
  const first = project(start, contribution, simulation.annual, profile.target, date);
  const next = project(start, contribution, simulation.annual, profile.next, date);
  const purchase = simulation.purchase;
  const withPurchase = purchase ? project(start - purchase, contribution, simulation.annual, profile.target, date) : null;
  const delay = first && withPurchase ? dateSpan(first.date, withPurchase.date) : null;
  const months = Math.min(1200, Math.max(12, (next?.months || 0) + 3, (withPurchase?.months || 0) + 3));
  const points = curve(start, contribution, simulation.annual, months);
  const scenario = purchase ? curve(start - purchase, contribution, simulation.annual, months) : [];
  const change = (field, value) => setSection('simulation', { ...simulation, [field]: value });
  const monthly = goal.monthly ?? contribution;
  return <div className="page-stack">
    <Heading title="Simulasi" icon="ChartNoAxesCombined"/>
    <Card><div className="card-heading"><div><h2 className="themed-heading"><IconBadge name="Calculator" tone="wallet" size={16}/>Saldo awal simulasi</h2><p>{money(start)} · Tujuan utama</p></div>
      <button className="button quiet" onClick={showWealth}>Lihat tujuan<ChevronRight size={16}/></button>
    </div></Card>
      <Card className="feature-card estimates"><h2 className="themed-heading"><IconBadge name="Hourglass" tone="goal" size={16}/>Estimasi pencapaian</h2>
        {[[profile.target, first], [profile.next, next]].map(([target, projection], index) => {
          const age = projection && dateSpan(profile.birth, projection.date);
          return <div className="estimate" key={index}><small>{money(target)}</small>
            <strong>{projection ? formatDate(projection.date) : 'Di luar horizon proyeksi'}</strong>
            <p className="muted">{age ? `Usia ${age.years} tahun ${age.months} bulan ${age.days} hari` : 'Isi tanggal lahir di Impian untuk menghitung usia.'}</p>
          </div>;
        })}
      </Card>
    <div className="two-col simulation-grid">
      <Card><h2 className="themed-heading"><IconBadge name="SlidersHorizontal" tone="saving" size={16}/>Simulasi tabungan</h2>
        <Slider label="Tabungan rutin per bulan" value={simulation.regular} min={1_000_000} max={25_000_000} step={500_000} format={money} onChange={value => change('regular', value)}/>
        <Slider label="Tambahan penghasilan yang ditabung" value={simulation.extra} max={20_000_000} step={500_000} format={money} onChange={value => change('extra', value)}/>
        <Slider label="Imbal hasil tahunan" value={simulation.annual} max={12} format={percentage} onChange={value => change('annual', value)}/>
      </Card>
    <Card><h2 className="themed-heading"><IconBadge name="ChartSpline" tone="asset" size={16}/>Proyeksi pertumbuhan aset</h2><GrowthChart points={points} scenario={scenario} targets={[profile.target, profile.next]} milestones={[first, next]} date={date}/>
      <small>Setoran dihitung bulanan dengan imbal hasil majemuk sesuai skenario.</small>
    </Card>
    </div>
    <div className="two-col">
      <Card><h2 className="themed-heading"><IconBadge name="FlaskConical" tone="warning" size={16}/>Uji keputusan besar</h2><MoneyField label="Pengeluaran hipotetis" initial={purchase} onValue={value => change('purchase', value)}/>
        {purchase > 0 && <p className="micro-result">{delay
          ? `Keputusan ini akan memundurkan target ${money(profile.target)} selama ${delay.years * 12 + delay.months} bulan ${delay.days} hari.`
          : 'Target dengan pembelian berada di luar horizon proyeksi.'}</p>}
        {purchase > start && <small>Pengeluaran melebihi saldo impian saat ini. Selisih diperhitungkan sebagai saldo awal negatif.</small>}
      </Card>
      <Card><h2 className="themed-heading"><IconBadge name="CircleGauge" tone="saving" size={16}/>Target tabungan mikro</h2>
        <div className="goal-details">
          <div><small>Per bulan</small><strong>{money(monthly)}</strong></div>
          <div><small>Per minggu</small><strong>{money(Math.ceil(monthly * 7 / 30.4375))}</strong></div>
          <div><small>Per hari</small><strong>{money(Math.ceil(monthly / 30.4375))}</strong></div>
        </div>
        <small>{goal.monthly === null ? 'Menggunakan setoran bulanan dari simulasi.' : 'Menggunakan sisa target dan tenggat impian.'}</small>
      </Card>
    </div>
  </div>;
}

export function LifePage({ state, edit, setSection }) {
  const total = state.focus.reduce((sum, weight) => sum + weight, 0);
  return <div className="page-stack"><Heading title="Peta Hidup" icon="Compass"/>
    <Card className="timeline-feature"><div className="card-heading"><h2 className="themed-heading"><IconBadge name="Route" tone="info" size={16}/>Linimasa usia</h2><button className="button quiet" onClick={() => edit('phases')}><Plus size={16}/>Tambah fase</button></div>
      <ol className="timeline">{[...state.phases].sort((a, b) => a.start - b.start).map(phase => <li key={phase.id}>
        <span className="tag">Usia {phase.start}–{phase.end}</span>
        <div><h3>{phase.name}</h3><p className="muted">{phase.detail}</p></div>
        <EditButton onClick={() => edit('phases', phase)}/>
      </li>)}</ol>
    </Card>
    <div className="two-col">
      <Card><div className="card-heading"><h2 className="themed-heading"><IconBadge name="BookHeart" tone="goal" size={16}/>Kompas prinsip hidup</h2><button className="button quiet" onClick={() => edit('principles')}><Plus size={16}/>Tambah</button></div>
        <ul className="records">{state.principles.map(item => <li className="record" key={item.id}><span>{item.name}</span><EditButton onClick={() => edit('principles', item)}/></li>)}</ul>
      </Card>
      <Card><h2 className="themed-heading"><IconBadge name="BatteryCharging" tone="asset" size={16}/>Alokasi fokus energi</h2>
        <div className="focus-bar" aria-label="Komposisi fokus">{state.focus.map((amount, index) => <span key={index} style={{ flexBasis: `${total ? amount / total * 100 : 0}%` }} title={focusAreas[index]}/>)}</div>
        {focusAreas.map((label, index) => <Slider key={label} label={label} value={state.focus[index]} max={100}
          format={percentage} onChange={value => setSection('focus', state.focus.map((old, i) => i === index ? value : old))}/>)}
        <small>Total alokasi {percentage(total)}.{total !== 100 && ' Sesuaikan slider agar total 100%.'}</small>
      </Card>
    </div>
  </div>;
}

export function ReflectionPage({ state, date, counts, financial, goal, edit, badges, newlyUnlocked, acknowledgeBadge }) {
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState('');
  const currentWeek = weekStart(date);
  const review = state.reviews.find(item => item.date === currentWeek);
  const monthDone = Object.entries(counts).reduce((total, [day, count]) =>
    total + (day <= date && day.startsWith(date.slice(0, 7)) ? count : 0), 0);
  const gap = goal.monthGoal === null ? null : financial.mainAllocationThisMonth - goal.monthGoal;
  const archive = [...state.lessons].filter(lesson => (!month || lesson.date.startsWith(month)) &&
    `${lesson.name} ${lesson.detail}`.toLowerCase().includes(search.trim().toLowerCase())
  ).sort((a, b) => b.date.localeCompare(a.date));
  return <div className="page-stack"><Heading title="Refleksi" icon="NotebookPen"/>
    <Card className="feature-card review-feature"><div className="card-heading"><div><h2 className="themed-heading"><IconBadge name="ClipboardCheck" tone="income" size={16}/>Tinjauan minggu ini</h2><small>{formatDate(currentWeek, shortDate)} – {formatDate(addDays(currentWeek, 6), shortDate)}</small></div>
      <button className="button quiet" onClick={() => edit('reviews', review)}>{review ? 'Edit refleksi' : 'Isi refleksi'}<ChevronRight size={16}/></button>
    </div>
      <div className="review-grid">
        <div><h3 className="themed-heading"><IconBadge name="Trophy" size={16} tone="goal"/>Kemenangan minggu ini</h3><p>{review?.win || '—'}</p></div>
        <div><h3 className="themed-heading"><IconBadge name="Hourglass" size={16} tone="warning"/>Kebocoran waktu atau uang</h3><p>{review?.learn || '—'}</p></div>
        <div><h3 className="themed-heading"><IconBadge name="Sprout" size={16} tone="income"/>1 perbaikan minggu depan</h3><p>{review?.next || '—'}</p></div>
      </div>
      {state.reviews.some(item => item.date !== currentWeek) && <details><summary>Review sebelumnya</summary>
        {[...state.reviews].filter(item => item.date !== currentWeek).sort((a,b) => b.date.localeCompare(a.date)).map(item => <div className="record" key={item.id}>
          <div><strong>{formatDate(item.date)}</strong><p>{item.win}</p><p>{item.learn}</p><p>{item.next}</p></div>
          <EditButton onClick={() => edit('reviews', item)}/>
        </div>)}
      </details>}
    </Card>
    <div><h2 className="line-heading themed-heading"><IconBadge name="ScanSearch" tone="info" size={16}/>Audit bulan ini</h2><div className="three-col">
      <Metric label={<><IconBadge name="ListChecks" size={16} tone="income"/>Langkah selesai</>} value={integer.format(monthDone)}/>
      <Metric label={<><IconBadge name="PiggyBank" size={16} tone="saving"/>Masuk ke tujuan utama</>} value={money(financial.mainAllocationThisMonth)}/>
      <Metric label={<><IconBadge name="Scale" size={16} tone="info"/>Selisih vs target bulanan</>} value={gap === null ? '—' : `${gap < 0 ? '−' : '+'}${money(Math.abs(gap))}`} good={gap !== null && gap >= 0}/>
    </div></div>
    <Badges {...{ badges, newlyUnlocked, acknowledgeBadge }}/>
    <Card><div className="card-heading"><h2 className="themed-heading"><IconBadge name="LibraryBig" tone="goal" size={16}/>Arsip pelajaran hidup</h2><button className="button quiet" onClick={() => edit('lessons')}><Plus size={16}/>Tambah pelajaran</button></div>
      <div className="inline-form"><Field label="Cari pelajaran"><div className="search"><Search size={16}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Cari kata kunci"/></div></Field>
        <Field label="Filter bulan" type="month" value={month} onChange={event => setMonth(event.target.value)}/>
      </div>
      {archive.length ? archive.map(item => <div className="record" key={item.id}><div><strong>{item.name}</strong><small>{formatDate(item.date)}</small><p className="note-text">{item.detail}</p></div>
        <EditButton onClick={() => edit('lessons', item)}/></div>) : <Empty action={state.lessons.length ? undefined : () => edit('lessons')} label="Tambah pelajaran">{state.lessons.length ? 'Tidak ada pelajaran yang cocok.' : 'Simpan pelajaran yang ingin kamu ingat kembali.'}</Empty>}
    </Card>
  </div>;
}
