import { useState } from 'react';
import { ArrowRight, Check, ChevronRight, Flame, LockKeyhole, Plus, Search, Sparkles, TriangleAlert } from 'lucide-react';
import {
  addDays, buckets, consecutive, curve, dateSpan, focusAreas, formatDate,
  integer, isDone, money, project, streams, tracks, weekStart
} from './model';
import {
  Calendar, Card, DeleteButton, EditButton, Empty, Field, GrowthChart, Heading, Metric, MoneyField,
  Progress, Select
} from './ui';

const emptySteps = 'Belum ada langkah. Pilih tindakan yang bisa kamu mulai dalam dua menit.';
const txTypes = { income: 'Pemasukan', expense: 'Pengeluaran', allocation: 'Alokasi ke Impian' };
const percentage = value => `${integer.format(Math.round(value))}%`;
const shortDate = { day: 'numeric', month: 'short' };

function StepList({ items, date, edit, toggle, remove }) {
  if (!items.length) return <Empty>{emptySteps}</Empty>;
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
      <EditButton onClick={() => edit('steps', step)}/>
      <DeleteButton label={`Hapus ${step.name}`} onClick={() => {
        if (window.confirm('Hapus langkah dan riwayat penyelesaiannya?')) remove('steps', step.id);
      }}/>
    </div>
  </li>)}</ul>;
}

export function TodayPage({ state, date, financial, goal, counts, edit, toggle, remove }) {
  const currentSteps = state.steps.filter(step =>
    (!step.date || step.date <= date)
      && (step.repeat === 'daily' || !isDone(step, date) || step.done.includes(date))
  ).sort((a, b) => Number(isDone(a, date)) - Number(isDone(b, date)));
  const balance = financial.balances[0];
  const projected = project(balance, financial.average, 0, state.profile.target, date);
  const onTrack = !goal.gap || (goal.due && projected && projected.date <= goal.due);
  const countdown = goal.days === null ? 'Atur tanggal lahir' : goal.days > 0
    ? `${integer.format(goal.days)} hari menuju target` : goal.days === 0 ? 'Target jatuh hari ini' : 'Tenggat telah lewat';
  return <div className="page-stack">
    <section className="hero">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">RUANG TUMBUHMU</p>
        <button className="hero-badge" onClick={() => edit('profile')}>{countdown}</button>
      </div>
      <h1>Satu langkah kecil.</h1>
      <p>Pilih satu hal yang bisa kamu lakukan hari ini.</p>
      <button className="button primary" onClick={() => edit('steps')}><Plus size={18}/>Tambah langkah</button>
    </section>
    <div className="two-col">
      <Card><h2>Langkah hari ini</h2><StepList items={currentSteps.slice(0, 5)} {...{ date, edit, toggle, remove }}/></Card>
      <Card><h2>7 hari terakhir</h2><Calendar date={date} counts={counts} days={7}/>
        <p className="streak"><Flame size={18}/><strong>{consecutive(counts, date)} hari</strong> berturut-turut</p>
      </Card>
    </div>
    <h2 className="line-heading">Impianmu</h2>
    <Card>
      <div className="card-heading"><div><h2>{state.profile.name}</h2><p className="muted">{state.profile.why}</p></div><EditButton onClick={() => edit('profile')}/></div>
      <p className="goal-number">{money(balance)} <small>/ {money(state.profile.target)}</small></p>
      <Progress value={balance} max={state.profile.target} label="Progres impian"/>
      <div className="goal-details">
        <div><small>Sisa menuju target</small><strong>{money(goal.gap)}</strong></div>
        <div><small>Target nabung bulan ini</small><strong>{goal.monthGoal === null ? 'Atur tenggat' : money(goal.monthGoal)}</strong></div>
        {goal.due && <span className={`status ${onTrack ? 'good' : 'warning'}`}>{onTrack ? 'On Track' : 'Perlu Akselerasi'}</span>}
      </div>
    </Card>
  </div>;
}

export function DreamsPage({ state, date, financial, goal, edit, update }) {
  const balance = financial.balances[0];
  const milestones = [
    [25_000_000, 'Fondasi & Dana Darurat'], [50_000_000, 'Momentum Awal'], [100_000_000, 'Setengah Jalan'],
    [state.profile.target, 'Target Utama Usia 24'], [state.profile.next, 'Ekspansi & Kebebasan Modal']
  ];
  return <div className="page-stack">
    <Heading title="Impian"/>
    <Card><div className="card-heading"><h2>{state.profile.name}</h2><EditButton onClick={() => edit('profile')}/></div>
      <div className="goal-details">
        <div><small>Target Utama</small><strong>{money(state.profile.target)}</strong></div>
        <div><small>Target Lanjutan</small><strong>{money(state.profile.next)}</strong></div>
        <div><small>Tanggal Target Usia 24</small><strong>{formatDate(goal.due)}</strong></div>
      </div>
      <p className="why"><strong>Alasan utama</strong><br/>{state.profile.why || 'Belum ditulis.'}</p>
    </Card>
    <div className="card-heading"><h2>Tangga milestone</h2><small>Rata-rata alokasi {money(financial.average)}/bulan</small></div>
    <div className="milestones">{milestones.map(([amount, label], index) => {
      const eta = project(balance, financial.average, 0, amount, date);
      return <Card className="milestone" key={label}>
        <div className="milestone-number">{balance >= amount ? <Check size={18}/> : index + 1}</div>
        <div><h3>{label}</h3><p className="muted">{balance >= amount ? 'Tercapai' : eta ? `Estimasi ${formatDate(eta.date)}` : 'Belum ada estimasi'}</p></div>
        <div><strong>{money(amount)}</strong><Progress value={balance} max={amount} label={label}/></div>
      </Card>;
    })}</div>
    <Card><div className="card-heading"><h2>Impian pendukung</h2><button className="button quiet" onClick={() => edit('supporting')}><Plus size={16}/>Tambah</button></div>
      {state.supporting.length ? <ul className="records">{state.supporting.map(item => <li className="record" key={item.id}>
        <label className="step-check"><input type="checkbox" checked={item.done} onChange={() => update('supporting', { ...item, done: !item.done })}/><strong>{item.name}</strong></label>
        <EditButton onClick={() => edit('supporting', item)}/>
      </li>)}</ul> : <Empty>Simpan target karier, pendidikan, atau bisnis di sini.</Empty>}
    </Card>
    {state.legacyGoals.length > 0 && <Card><h2>Arsip impian versi sebelumnya</h2>
      {state.legacyGoals.map(item => <div className="record" key={item.id}><span>{item.name}</span><strong>{item.type === 'count' ? integer.format(item.target) : money(item.target)}</strong></div>)}
    </Card>}
  </div>;
}

function MicroStep({ edit }) {
  const [task, setTask] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [draft, setDraft] = useState('');
  return <Card><div className="icon-heading"><Sparkles size={19}/><h2>Pemecah aksi 2 menit</h2></div>
    <form className="inline-form" onSubmit={event => {
      event.preventDefault();
      const name = task.trim();
      if (!name) return;
      setDraft(name);
      setSuggestion(`Buka alat yang diperlukan untuk “${name}” dan tulis satu tindakan pertama.`);
    }}>
      <Field label="Tugas besar" value={task} onChange={event => { setTask(event.target.value); setSuggestion(''); }} required maxLength={180}/>
      <button className="button quiet" type="submit">Pecah aksi<ArrowRight size={16}/></button>
    </form>
    {suggestion && <div className="micro-result"><p>{suggestion}</p>
      <button className="button primary" onClick={() => edit('steps', { name: suggestion, cue: draft, minutes: 2 })}><Plus size={16}/>Jadikan langkah</button>
    </div>}
  </Card>;
}

export function StepsPage({ state, date, counts, edit, toggle, remove }) {
  const [filter, setFilter] = useState('');
  const filtered = state.steps.filter(step => !filter || step.track === filter);
  return <div className="page-stack">
    <Heading title="Langkah" action={() => edit('steps')}>Tambah langkah</Heading>
    <Card><div className="card-heading"><h2>Rencana aksi</h2><Select label="Jalur aksi" options={[[ '', 'Semua jalur' ], ...tracks]} value={filter} onChange={event => setFilter(event.target.value)}/></div>
      {(filter ? [filter] : tracks).map(track => <div className="track" key={track}>
        <h3>{track}</h3><StepList items={filtered.filter(step => step.track === track)} {...{ date, edit, toggle, remove }}/>
      </div>)}
    </Card>
    <MicroStep edit={edit}/>
    <Card><h2>Kalender konsistensi 30 hari</h2><Calendar date={date} counts={counts} days={30}/>
      <div className="calendar-legend"><small>Sedikit</small>{[0, 1, 2, 3].map(level => <span className={`calendar-cell level-${level}`} key={level}/>)}<small>Banyak</small></div>
    </Card>
  </div>;
}

export function FinancePage({ state, financial, edit }) {
  const { balances, income, expense, rate, creep, streamTotals, currentConsumption, lastConsumption } = financial;
  const bucketTotal = balances.reduce((total, amount) => total + Math.max(0, amount), 0);
  return <div className="page-stack">
    <Heading title="Keuangan" action={() => edit('transactions')}>Tambah transaksi</Heading>
    <div className="stat-grid">
      <Metric label="Saldo impian" value={money(balances[0])}/>
      <Metric label="Pemasukan bulan ini" value={money(income)}/>
      <Metric label="Pengeluaran bulan ini" value={money(expense)}/>
      <Metric label="Saving rate" value={rate === null ? '—' : percentage(rate)} good={rate !== null && rate >= 50} detail="Target ≥ 50%"/>
    </div>
    <div className="two-col">
      <Card><h2>Sumber pemasukan</h2>
        {streams.map((stream, index) => <div className="bar-row" key={stream}>
          <div><span>{stream}</span><strong>{money(streamTotals[index])}</strong></div>
          <Progress value={streamTotals[index]} max={income} label={stream}/>
        </div>)}
      </Card>
      <Card><div className="card-heading"><h2>Pos dana</h2><EditButton label="Saldo awal" onClick={() => edit('opening')}/></div>
        {buckets.map((bucket, index) => <div className="bar-row" key={bucket}>
          <div><span>{index === 0 && <LockKeyhole size={14}/>} {bucket}</span><strong>{money(balances[index])}</strong></div>
          <Progress value={balances[index]} max={bucketTotal} label={bucket}/>
        </div>)}
      </Card>
    </div>
    <Card className={creep > 10 ? 'caution-card' : ''}><div className="icon-heading"><TriangleAlert size={19}/><h2>Lifestyle Creep Guard</h2></div>
      <p>{creep === null ? 'Belum ada pengeluaran konsumtif bulan lalu untuk dibandingkan.'
        : creep > 10 ? `Pengeluaran konsumtif naik ${percentage(creep)} dibanding bulan lalu.`
        : `Perubahan pengeluaran konsumtif ${percentage(creep)} dibanding bulan lalu.`}</p>
      <small>Bulan ini {money(currentConsumption)} · Bulan lalu {money(lastConsumption)}</small>
    </Card>
    <Card><h2>Riwayat transaksi</h2>
      {state.transactions.length ? <ul className="records">{[...state.transactions].sort((a, b) => b.date.localeCompare(a.date)).map(tx => <li className="record" key={tx.id}>
        <div><strong>{tx.category}</strong><small>{formatDate(tx.date, shortDate)} · {txTypes[tx.type]}{tx.note && ` · ${tx.note}`}</small></div>
        <div className="record-actions"><strong>{tx.type === 'expense' ? '−' : '+'}{money(tx.amount)}</strong><EditButton onClick={() => edit('transactions', tx)}/></div>
      </li>)}</ul> : <Empty>Belum ada transaksi.</Empty>}
    </Card>
    {state.legacyBalances.length > 0 && <Card><h2>Arsip saldo versi sebelumnya</h2>
      {state.legacyBalances.map(item => <div className="record" key={item.id}><span>{item.name} · {item.type === 'asset' ? 'Aset' : 'Utang'}</span><strong>{money(item.amount)}</strong></div>)}
    </Card>}
  </div>;
}

function Slider({ label, value, min = 0, max, step = 1, format, onChange }) {
  return <label className="slider"><span>{label} <strong>{format(value)}</strong></span>
    <input type="range" value={value} min={min} max={max} step={step} onChange={event => onChange(Number(event.target.value))}/>
    <small><span>{format(min)}</span><span>{format(max)}</span></small>
  </label>;
}

export function SimulationPage({ state, date, financial, goal, setSection }) {
  const { simulation, profile } = state;
  const start = financial.balances[0];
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
    <Heading title="Simulasi"/>
    <div className="two-col simulation-grid">
      <Card><h2>Simulasi tabungan</h2>
        <Slider label="Tabungan rutin per bulan" value={simulation.regular} min={1_000_000} max={25_000_000} step={500_000} format={money} onChange={value => change('regular', value)}/>
        <Slider label="Tambahan penghasilan yang ditabung" value={simulation.extra} max={20_000_000} step={500_000} format={money} onChange={value => change('extra', value)}/>
        <Slider label="Imbal hasil tahunan" value={simulation.annual} max={12} format={percentage} onChange={value => change('annual', value)}/>
      </Card>
      <Card><h2>Estimasi pencapaian</h2>
        {[[profile.target, first], [profile.next, next]].map(([target, projection], index) => {
          const age = projection && dateSpan(profile.birth, projection.date);
          return <div className="estimate" key={index}><small>{money(target)}</small>
            <strong>{projection ? formatDate(projection.date) : 'Di luar horizon proyeksi'}</strong>
            <p className="muted">{age ? `Usia ${age.years} tahun ${age.months} bulan ${age.days} hari` : 'Isi tanggal lahir di Impian untuk menghitung usia.'}</p>
          </div>;
        })}
      </Card>
    </div>
    <Card><h2>Proyeksi pertumbuhan aset</h2><GrowthChart points={points} scenario={scenario}/>
      <small>Setoran dihitung bulanan dengan imbal hasil majemuk sesuai skenario.</small>
    </Card>
    <div className="two-col">
      <Card><h2>Uji keputusan besar</h2><MoneyField label="Pengeluaran hipotetis" initial={purchase} onValue={value => change('purchase', value)}/>
        {purchase > 0 && <p className="micro-result">{delay
          ? `Keputusan ini akan memundurkan target ${money(profile.target)} selama ${delay.years * 12 + delay.months} bulan ${delay.days} hari.`
          : 'Target dengan pembelian berada di luar horizon proyeksi.'}</p>}
        {purchase > start && <small>Pengeluaran melebihi saldo impian saat ini. Selisih diperhitungkan sebagai saldo awal negatif.</small>}
      </Card>
      <Card><h2>Target tabungan mikro</h2>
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
  return <div className="page-stack"><Heading title="Peta Hidup"/>
    <Card><div className="card-heading"><h2>Horison usia</h2><button className="button quiet" onClick={() => edit('phases')}><Plus size={16}/>Tambah fase</button></div>
      <ol className="timeline">{[...state.phases].sort((a, b) => a.start - b.start).map(phase => <li key={phase.id}>
        <span className="tag">Usia {phase.start}–{phase.end}</span>
        <div><h3>{phase.name}</h3><p className="muted">{phase.detail}</p></div>
        <EditButton onClick={() => edit('phases', phase)}/>
      </li>)}</ol>
    </Card>
    <div className="two-col">
      <Card><div className="card-heading"><h2>Kompas prinsip hidup</h2><button className="button quiet" onClick={() => edit('principles')}><Plus size={16}/>Tambah</button></div>
        <ul className="records">{state.principles.map(item => <li className="record" key={item.id}><span>{item.name}</span><EditButton onClick={() => edit('principles', item)}/></li>)}</ul>
      </Card>
      <Card><h2>Alokasi fokus energi</h2>
        <div className="focus-bar" aria-label="Komposisi fokus">{state.focus.map((amount, index) => <span key={index} style={{ flexBasis: `${total ? amount / total * 100 : 0}%` }} title={focusAreas[index]}/>)}</div>
        {focusAreas.map((label, index) => <Slider key={label} label={label} value={state.focus[index]} max={100}
          format={percentage} onChange={value => setSection('focus', state.focus.map((old, i) => i === index ? value : old))}/>)}
        <small>Total alokasi {percentage(total)}.{total !== 100 && ' Sesuaikan slider agar total 100%.'}</small>
      </Card>
    </div>
  </div>;
}

export function ReflectionPage({ state, date, counts, financial, goal, edit }) {
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState('');
  const currentWeek = weekStart(date);
  const review = state.reviews.find(item => item.date === currentWeek);
  const monthDone = Object.entries(counts).reduce((total, [day, count]) =>
    total + (day <= date && day.startsWith(date.slice(0, 7)) ? count : 0), 0);
  const gap = goal.monthGoal === null ? null : financial.allocated - goal.monthGoal;
  const archive = [...state.lessons].filter(lesson => (!month || lesson.date.startsWith(month)) &&
    `${lesson.name} ${lesson.detail}`.toLowerCase().includes(search.trim().toLowerCase())
  ).sort((a, b) => b.date.localeCompare(a.date));
  return <div className="page-stack"><Heading title="Refleksi"/>
    <Card><div className="card-heading"><div><h2>Ritual review mingguan</h2><small>{formatDate(currentWeek, shortDate)} – {formatDate(addDays(currentWeek, 6), shortDate)}</small></div>
      <button className="button quiet" onClick={() => edit('reviews', review)}>{review ? 'Edit review' : 'Isi review'}<ChevronRight size={16}/></button>
    </div>
      <div className="review-grid">
        <div><h3>Kemenangan minggu ini</h3><p>{review?.win || '—'}</p></div>
        <div><h3>Kebocoran waktu atau uang</h3><p>{review?.learn || '—'}</p></div>
        <div><h3>1 perbaikan minggu depan</h3><p>{review?.next || '—'}</p></div>
      </div>
      {state.reviews.some(item => item.date !== currentWeek) && <details><summary>Review sebelumnya</summary>
        {[...state.reviews].filter(item => item.date !== currentWeek).sort((a,b) => b.date.localeCompare(a.date)).map(item => <div className="record" key={item.id}>
          <div><strong>{formatDate(item.date)}</strong><p>{item.win}</p><p>{item.learn}</p><p>{item.next}</p></div>
          <EditButton onClick={() => edit('reviews', item)}/>
        </div>)}
      </details>}
    </Card>
    <div><h2 className="line-heading">Audit bulan ini</h2><div className="three-col">
      <Metric label="Langkah selesai" value={integer.format(monthDone)}/>
      <Metric label="Masuk ke Brankas Impian" value={money(financial.allocated)}/>
      <Metric label="Selisih vs target bulanan" value={gap === null ? '—' : `${gap < 0 ? '−' : '+'}${money(Math.abs(gap))}`} good={gap !== null && gap >= 0}/>
    </div></div>
    <Card><div className="card-heading"><h2>Arsip pelajaran hidup</h2><button className="button quiet" onClick={() => edit('lessons')}><Plus size={16}/>Tambah pelajaran</button></div>
      <div className="inline-form"><Field label="Cari pelajaran"><div className="search"><Search size={16}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Cari kata kunci"/></div></Field>
        <Field label="Filter bulan" type="month" value={month} onChange={event => setMonth(event.target.value)}/>
      </div>
      {archive.length ? archive.map(item => <div className="record" key={item.id}><div><strong>{item.name}</strong><small>{formatDate(item.date)}</small><p className="note-text">{item.detail}</p></div>
        <EditButton onClick={() => edit('lessons', item)}/></div>) : <Empty>Tidak ada pelajaran yang cocok.</Empty>}
    </Card>
  </div>;
}
