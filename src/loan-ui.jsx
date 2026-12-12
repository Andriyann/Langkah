import { creditLiability } from './loan-report';
import { isCreditWallet } from './finance-model.js';
import { safeLoanNumber } from './loan-schedule';
import { LoanStrategy } from './loan-strategy-ui';
import { paymentPlan } from './loan-payment';
import { downloadLoanCalendar, LoanCollection, openLoanPayment } from './loan-payment-ui';
import { useEffect, useRef, useState } from 'react';
import { IconBadge } from './icons';
import { addDays, addMonths, formatDate, money, uid } from './model';
import { loanSchedule } from './loan-schedule';
import { AnimatedNumber, Card, Empty, Field, MoneyField, Progress, Select, TextArea, numberFrom } from './ui';
import { useMobile } from './finance-ui';

const kinds = [['friend','Teman'],['family','Keluarga'],['bank','Bank atau koperasi'],['mortgage','KPR atau KKB'],
  ['personal','KTA'],['online','Pinjaman online resmi'],['other','Lainnya']];
const termsFor = form => ({
  effectiveOn: form.startedOn, firstDue: form.firstDue, scheme: form.scheme,
  months: Number(form.months), day: Number(form.day), annualBps: Math.round(Number(form.rate || 0) * 100),
  earlyPayment: 'shorten', ...(form.scheme === 'custom' ? { installment: numberFrom(form.installment) } : {})
});
const statusFor = (remaining, due, date) => !remaining ? ['Lunas','CheckCircle2','saving']
  : due < date ? ['Terlambat','CalendarClock','expense']
  : due <= addDays(date, 7) ? ['Segera','CalendarClock','warning'] : ['Aman','ShieldCheck','neutral'];

function LoanFields({ finance, date, direction, balances }) {
  const [side, setSide] = useState(direction);
  const [prior, setPrior] = useState(false);
  const [amount, setAmount] = useState(0);
  const [walletId, setWalletId] = useState(finance.wallets.find(item => !item.archivedOn && !isCreditWallet(item))?.id || '');
  const [terms, setTerms] = useState({ startedOn: date, firstDue: addMonths(date, 1), scheme: 'none',
    months: '1', day: date.slice(-2), rate: '', installment: '' });
  const change = key => event => setTerms(previous => ({ ...previous, [key]: event.target.value }));
  let schedule;
  try { if (amount) schedule = loanSchedule(amount, termsFor(terms)); } catch { /* Simpan memvalidasi syarat. */ }
  return <div className="transaction-editor">
    <div className="transaction-choices" role="group" aria-label="Arah pinjaman">
      {[['debt','Aku meminjam'],['receivable','Aku meminjamkan']].map(([value,label]) => <button key={value}
        type="button" className="transaction-chip" aria-pressed={side === value} onClick={() => setSide(value)}>{label}</button>)}
    </div>
    <input type="hidden" name="direction" value={side}/>
    <Field label="Dengan siapa" name="person" list="loan-people" maxLength={80} required/>
    <datalist id="loan-people">{finance.counterparties.map(item => <option key={item.id} value={item.name}/>)}</datalist>
    <Field label="Judul pinjaman" name="title" maxLength={80} required/>
    <Select label="Jenis pinjaman" name="kind" options={kinds}/>
    <div className="transaction-amount"><MoneyField label={prior ? 'Sisa pokok (Rp)' : 'Nominal pinjaman (Rp)'} name="amount" onValue={setAmount} required/></div>
    <label className="setting-row"><span>Sudah berjalan sebelum Langkah</span><input type="checkbox" name="prior" checked={prior}
      onChange={event => setPrior(event.target.checked)}/></label>
    {!prior && <Select label={side === 'debt' ? 'Dompet penerima' : 'Dompet asal'} name="walletId" required value={walletId}
      onChange={event => setWalletId(event.target.value)} options={[[ '', 'Pilih dompet' ], ...finance.wallets
        .filter(item => !item.archivedOn && !isCreditWallet(item)).map(item => [item.id,item.name])]}/>}
    <div className="transaction-editor-top">
      <Field label="Tanggal mulai" name="startedOn" type="date" value={terms.startedOn} required onChange={change('startedOn')}/>
      <Field label="Jatuh tempo pertama" name="firstDue" type="date" min={terms.startedOn} value={terms.firstDue} required onChange={change('firstDue')}/>
    </div>
    <div className="transaction-choices" aria-label="Jatuh tempo cepat">{[['1 minggu',7],['2 minggu',14],['1 bulan',1],['3 bulan',3]].map(([label,n]) =>
      <button key={label} className="transaction-chip" type="button" disabled={!terms.startedOn} onClick={() => {
        const firstDue = n >= 7 ? addDays(terms.startedOn,n) : addMonths(terms.startedOn,n);
        setTerms(previous => ({ ...previous, firstDue, day:firstDue.slice(-2) }));
      }}>{label}</button>)}</div>
    <Select label="Skema cicilan" name="scheme" value={terms.scheme} onChange={change('scheme')}
      options={[[ 'none','Tanpa bunga' ],[ 'flat','Bunga flat' ],[ 'annuity','Bunga efektif (anuitas)' ],[ 'custom','Cicilan kustom' ]]}/>
    <div className="transaction-editor-top">
      <Field label="Tenor (bulan)" name="months" type="number" min="1" max="360" required value={terms.months} onChange={change('months')}/>
      <Field label="Hari bayar bulanan" name="day" type="number" min="1" max="31" required value={terms.day} onChange={change('day')}/>
    </div>
    {['flat','annuity'].includes(terms.scheme) && <Field label="Bunga tahunan (%)" name="rate" type="number"
      min="0" max="100" step=".01" required value={terms.rate} onChange={change('rate')}/>}
    {terms.scheme === 'custom' && <MoneyField label="Cicilan tetap (Rp)" name="installment" required onValue={value =>
      setTerms(previous => ({ ...previous, installment: String(value) }))}/>}
    {schedule && <div className="transaction-amount">
      <strong>{side === 'debt' ? 'Total yang dibayar' : 'Total yang diterima'} · {money(schedule.total)}</strong>
      <p className="muted">{schedule.rows.length} pembayaran · Bunga {money(schedule.interest)}</p>
      <details><summary>Pratinjau jadwal</summary><ol>{schedule.rows.map(row =>
        <li key={row.due}>{formatDate(row.due)} · {money(row.total)}</li>)}</ol></details>
      {prior ? <small>Posisi awal {money(amount)} dicatat tanpa gerakan dompet.</small>
        : walletId && <small>Saldo {finance.wallets.find(item => item.id === walletId)?.name} menjadi {money(
          BigInt(balances.get(walletId) || 0) + (side === 'debt' ? 1n : -1n) * BigInt(amount))} jika dicatat hari ini.</small>}
    </div>}
    <details><summary>Detail lanjutan</summary>
      <TextArea label="Catatan" name="note" maxLength={500}/>
      <Field label="Tag (pisahkan dengan koma)" name="tags" maxLength={300}/>
      <Field label="Nomor WhatsApp (opsional)" name="whatsapp" type="tel" maxLength={20}/>
    </details>
  </div>;
}

function createLoan(workspace, finance, date, balances, direction) {
  workspace.form({
    title: 'Catat pinjaman',
    content: <LoanFields {...{ finance, date, direction, balances }}/>,
    save: form => {
      const terms = termsFor(form), amount = numberFrom(form.amount);
      if (!amount) throw new Error('Isi nominal pokok lebih dari nol.');
      if (form.startedOn > date) throw new Error('Pilih tanggal mulai hari ini atau sebelumnya.');
      loanSchedule(amount, terms);
      const loanId = uid();
      return workspace.change(current => {
        const personName = form.person.trim();
        const existing = current.counterparties.find(item => item.name.toLocaleLowerCase('id-ID') === personName.toLocaleLowerCase('id-ID'));
        const person = { id: existing?.id || uid(), name: existing?.name || personName };
        const whatsapp = form.whatsapp.trim() || existing?.whatsapp;
        if (whatsapp) person.whatsapp = whatsapp;
        const loan = { id: loanId, title: form.title.trim(), direction: form.direction, counterpartyId: person.id,
          kind: form.kind, startedOn: form.startedOn, openingPrincipal: form.prior ? amount : 0, terms: [terms],
          note: form.note.trim(), tags: [...new Set(form.tags.split(',').map(tag => tag.trim()).filter(Boolean))], archivedOn: '' };
        const transactions = form.prior ? current.transactions : [...current.transactions, {
          id: uid(), type: 'loan', loanId, loanEventId: uid(), loanRole: 'disbursement', amount, date: form.startedOn,
          createdAt: new Date().toISOString(), walletId: form.walletId, note: loan.title, tags: []
        }];
        if (!form.prior && !current.wallets.some(item => item.id === form.walletId && !item.archivedOn && !isCreditWallet(item))) {
          throw new Error('Pilih dompet yang masih aktif.');
        }
        return { ...current, loans: [...current.loans, loan], counterparties: [
          ...current.counterparties.filter(item => item.id !== person.id), person], transactions };
      }, 'Pinjaman dicatat.', form.walletId, true);
    }
  });
}

function LoanHistoryChart({ loan, finance, date }) {
  const changes = new Map([[loan.startedOn,BigInt(loan.openingPrincipal)],[date,date === loan.startedOn ? BigInt(loan.openingPrincipal) : 0n]]);
  function change(day, delta) { changes.set(day,(changes.get(day) || 0n) + delta); }
  for (const row of finance.transactions) {
    if (row.type === 'loan' && row.loanId === loan.id && row.date <= date) change(row.date,
      BigInt(row.amount) * (row.loanRole === 'disbursement' ? 1n : -1n));
  }
  for (const row of finance.loanClosures) {
    if (row.loanId === loan.id && row.date <= date) change(row.date,-BigInt(row.principal));
  }
  const days = [...changes.keys()].sort();
  const [cursor,setCursor] = useState(days.length - 1);
  const selected = Math.min(cursor, days.length - 1);
  if (days.length < 2) return null;
  let running = 0n;
  const values = days.map(day => { running += changes.get(day); return safeLoanNumber(running); });
  const maximum = Math.max(1,...values);
  const x = index => 12 + index * 296 / (days.length - 1);
  const y = value => 104 - 92 * value / maximum;
  return <figure className="loan-strategy-chart">
    <svg viewBox="0 0 320 116" role="img" aria-label="Grafik riwayat sisa pokok"
      onPointerMove={event => {
        if (event.pointerType !== 'mouse') return;
        const bounds = event.currentTarget.getBoundingClientRect();
        setCursor(Math.max(0,Math.min(days.length - 1,Math.round(((event.clientX - bounds.left) / bounds.width * 320 - 12) / 296 * (days.length - 1)))));
      }}>
      <polyline className="chart-base" points={values.map((value,index)=>x(index) + ',' + y(value)).join(' ')}/>
      <line className="chart-cursor" x1={x(selected)} x2={x(selected)} y1="10" y2="105"/>
      <circle cx={x(selected)} cy={y(values[selected])} r="4" className="chart-achievement"/>
    </svg>
    <label className="field"><span>Telusuri sisa pokok</span><input type="range" min="0" max={days.length - 1} value={selected}
      onChange={event => setCursor(Number(event.target.value))}/></label>
    <figcaption>{formatDate(days[selected])} · {money(values[selected])}</figcaption>
    <details><summary>Daftar angka sisa pokok</summary><ul>{days.map((day,index)=><li key={day}>{formatDate(day)} · {money(values[index])}</li>)}</ul></details>
  </figure>;
}

function LoanDetail({ record, finance, date, financial, workspace }) {
  const { loan, remaining, due, status, person } = record;
  const rows = finance.transactions.filter(item => item.loanId === loan.id && item.date <= date);
  const principal = loan.openingPrincipal + rows.filter(item => item.loanRole === 'disbursement').reduce((sum, item) => sum + item.amount, 0);
  const paid = rows.filter(item => item.loanRole === 'payment').reduce((sum, item) => sum + item.amount, 0);
  return <div className="finance-detail"><div className="finance-heading">
    <IconBadge name={status[1]} tone={status[2]}/><div><h2>{loan.title}</h2><small>{person}</small></div>
  </div><p>{status[0]} · {formatDate(due)}</p><strong className="finance-detail-amount"><AnimatedNumber value={remaining}/></strong>
    <dl className="finance-facts"><div><dt>Pokok tercatat</dt><dd>{money(principal)}</dd></div>
      <div><dt>Pokok terbayar</dt><dd>{money(paid)}</dd></div></dl>
    {remaining > 0 && <div className="transaction-choices">
      {!loan.archivedOn && <button className="button primary" onClick={() => openLoanPayment(workspace,record,finance,financial.wallets,date)}>
        {loan.direction === 'debt' ? 'Catat pembayaran' : 'Catat penerimaan'}
      </button>}
      <button className="button quiet" onClick={() => downloadLoanCalendar(record)}>Unduh .ics</button>
    </div>}
    {remaining > 0 && loan.direction === 'receivable' && <LoanCollection record={record} notify={workspace.notify}
      whatsapp={finance.counterparties.find(item => item.id === loan.counterpartyId)?.whatsapp}/>}
    <h3>Jalan Lunas</h3>
    <Progress value={principal - remaining} max={principal} label="Progres pokok"/>
    <ol className="transaction-wallet-rail loan-stones">
      {record.installments.length > 1 ? record.installments.map((row, index) =>
        <li key={row.due} style={{'--loan-delay': Math.min(index,5) * 45 + 'ms'}} className="transaction-chip" data-complete={row.principal === 0}
          aria-current={record.next?.due === row.due ? 'step' : undefined}>
          {row.principal === 0 ? '✓ ' : ''}Cicilan {index + 1} · {formatDate(row.due, {day:'numeric',month:'short'})}
        </li>) : [25,50,75,100].map(percent =>
      <li className="transaction-chip" data-complete={principal > 0 && BigInt(principal - remaining) * 100n >= BigInt(principal) * BigInt(percent)}
        key={percent}>{percent}%</li>)}</ol>
    <LoanHistoryChart key={loan.id} {...{ loan,finance,date }}/>
    {!!rows.length && <><h3>Riwayat</h3><ul>{rows.map(item => <li key={item.id}>{formatDate(item.date)} · {item.note || 'Gerakan pokok'} · {money(item.amount)}</li>)}</ul></>}
    {loan.note && <p className="muted">{loan.note}</p>}
  </div>;
}

export function LoanPage({ finance, date, financial, workspace, initialLoanId, priority, setPriority }) {
  const mobile = useMobile();
  const [view, setView] = useState(() => {
    const loan = finance.loans.find(item => item.id === initialLoanId);
    return loan ? (paymentPlan(finance,loan,date).remaining ? loan.direction : 'closed') : 'debt';
  });
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [personId, setPersonId] = useState('');
  const [order, setOrder] = useState(priority ? 'priority' : 'due');
  const swipe = useRef(null);
  const [dismissWelcome, setDismissWelcome] = useState(false);
  const [selection, select] = useState(initialLoanId || '');
  const people = new Map(finance.counterparties.map(item => [item.id,item.name]));
  const records = finance.loans.filter(loan => loan.startedOn <= date).map(loan => {
    const plan = paymentPlan(finance,loan,date);
    const due = plan.next?.due || plan.lastDue;
    return { loan, ...plan, due, status: statusFor(plan.remaining,due,date), person: people.get(loan.counterpartyId) };
  });
  const total = direction => records.filter(item => item.loan.direction === direction).reduce((sum,item) => sum + item.remaining, 0);
  const credit = creditLiability(finance,financial.wallets);
  const debts = safeLoanNumber(BigInt(total('debt')) + BigInt(credit)), receivables = total('receivable');
  const upcoming = records.filter(item => item.remaining).sort((a,b) => a.due.localeCompare(b.due))[0];
  const visible = records.filter(item => (!item.loan.archivedOn || item.loan.id === selection) && (view === 'closed' ? !item.remaining : item.remaining && item.loan.direction === view)
    && (!personId || personId === item.loan.counterpartyId)
    && (!filter || (filter === 'late' ? item.due < date : item.due >= date && item.due <= addDays(date,7)))
    && (item.loan.title + ' ' + item.person).toLocaleLowerCase('id-ID').includes(search.trim().toLocaleLowerCase('id-ID')))
    .sort((a,b) => order === 'priority' && view === 'debt' && priority === 'avalanche'
      ? b.terms.annualBps - a.terms.annualBps || a.due.localeCompare(b.due) || a.loan.id.localeCompare(b.loan.id)
      : order === 'priority' && view === 'debt' && priority === 'snowball'
      ? a.remaining - b.remaining || a.due.localeCompare(b.due) || a.loan.id.localeCompare(b.loan.id)
      : order === 'balance' ? b.remaining - a.remaining : order === 'recent'
      ? b.loan.startedOn.localeCompare(a.loan.startedOn) : a.due.localeCompare(b.due));
  const detail = visible.find(item => item.loan.id === selection) || visible[0];
  const add = direction => createLoan(workspace, finance, date, financial.wallets, direction);
  function show(item) {
    select(item.loan.id);
    if (mobile) workspace.detail('Detail pinjaman', <LoanDetail record={item} {...{ finance,date,financial,workspace }}/>);
  }
  useEffect(() => {
    const item = records.find(row => row.loan.id === initialLoanId);
    if (mobile && item) show(item);
  }, [initialLoanId]);
  return <div className="page-stack">
    <Card className="feature-card loan-hero"><div className="card-heading"><h2>Posisi utang-piutang</h2>
      <button className="button primary" onClick={() => add(view === 'receivable' ? view : 'debt')}>Catat pinjaman</button></div>
      <p className="loan-hero-primary">{view === 'closed' ? 'Posisi bersih' : view === 'receivable' ? 'Sisa piutang' : 'Sisa utang'}
        <strong><AnimatedNumber value={view === 'closed' ? receivables - debts : view === 'receivable' ? receivables : debts}/></strong>
      </p><dl className="finance-facts">
        <div><dt>Total utang</dt><dd><AnimatedNumber value={debts}/></dd></div>
        {credit > 0 && <div><dt>Termasuk kartu kredit dan PayLater</dt><dd>{money(credit)}</dd></div>}
        <div><dt>Total piutang</dt><dd><AnimatedNumber value={receivables}/></dd></div>
        <div><dt>Posisi bersih</dt><dd><AnimatedNumber value={receivables - debts}/></dd></div>
        <div><dt>Jatuh tempo berikutnya</dt><dd>{upcoming ? formatDate(upcoming.due) : '—'}</dd></div>
      </dl>
    </Card>
    <div className="transaction-choices" role="group" aria-label="Jenis posisi">
      {[['debt','Utang'],['receivable','Piutang'],['closed','Lunas']].map(([value,label]) =>
        <button key={value} className="transaction-chip" type="button" aria-pressed={view === value}
          onClick={() => { setView(value); setFilter(''); }}>{label}</button>)}</div>
    <div className="transaction-editor-top">
      <Field label="Cari orang atau pinjaman" type="search" value={search} onChange={event => setSearch(event.target.value)}/>
      <Select label="Urutkan" value={order} onChange={event => setOrder(event.target.value)}
        options={[[ 'priority','Prioritas strategi' ],[ 'due','Jatuh tempo' ],[ 'balance','Sisa terbesar' ],[ 'recent','Terbaru' ]]}/>
    </div>
    {!!people.size && <Select label="Orang" value={personId} onChange={event => setPersonId(event.target.value)}
      options={[[ '', 'Semua orang' ], ...people]}/>}
    {view !== 'closed' && <div className="transaction-choices" role="group" aria-label="Filter jatuh tempo">
      {[['week','Jatuh tempo 7 hari'],['late','Terlambat']].map(([value,label]) =>
        <button key={value} type="button" className="transaction-chip" aria-pressed={filter === value}
          onClick={() => setFilter(filter === value ? '' : value)}>{label}</button>)}</div>}
    {view === 'debt' && <LoanStrategy {...{ finance,date,priority }} notify={workspace.notify} setPriority={value => {
      setPriority(value); setOrder('priority');
    }}/>}
    <div className="two-col">
      <Card className="loan-list">{visible.length ? <ul className="finance-rows">{visible.map((item,index) => <li key={item.loan.id}
        className="loan-list-item" style={{'--loan-delay':Math.min(index,5) * 40 + 'ms'}}>
        <button className="finance-row loan-row" type="button" aria-pressed={!mobile && detail?.loan.id === item.loan.id} onClick={() => show(item)}
          onTouchStart={event => { swipe.current = { x:event.touches[0].clientX, y:event.touches[0].clientY }; }}
          onTouchCancel={() => { swipe.current = null; }}
          onTouchEnd={event => {
            const start = swipe.current;
            swipe.current = null;
            const touch = event.changedTouches[0];
            if (!mobile || !start || !touch || !item.remaining || item.loan.archivedOn) return;
            if (start.x - touch.clientX > 65 && Math.abs(start.y - touch.clientY) < 32) {
              openLoanPayment(workspace,item,finance,financial.wallets,date);
            }
          }}>
          <span className="loan-monogram" data-tone={item.loan.direction === 'debt' ? 'warning' : 'asset'} aria-hidden="true">
            {item.person.trim().split(/\s+/).slice(0,2).map(word => Array.from(word)[0]).join('').toLocaleUpperCase('id-ID')}
          </span>
          <span className="loan-row-copy"><strong>{item.loan.title}</strong><small>{item.person} · {formatDate(item.due)}</small></span>
          <span className="loan-row-value"><strong>{money(item.remaining)}</strong>
            <small className="loan-status"><IconBadge name={item.status[1]} tone={item.status[2]} size={16}/>{item.status[0]}</small></span>
        </button>
        {item.remaining > 0 && !item.loan.archivedOn && <button type="button" className="button quiet loan-quick"
          aria-label={(item.loan.direction === 'debt' ? 'Catat pembayaran ' : 'Catat penerimaan ') + item.loan.title}
          onClick={() => openLoanPayment(workspace,item,finance,financial.wallets,date)}>
          {item.loan.direction === 'debt' ? 'Catat pembayaran' : 'Catat penerimaan'}
        </button>}
      </li>)}</ul> : <><Empty variant={view === 'closed' ? 'settled' : view}>{search || filter || personId ? 'Tidak ada hasil untuk pilihan ini.'
        : view === 'debt' ? 'Tidak ada utang. Mantap.' : view === 'receivable' ? 'Belum ada piutang yang dicatat.'
          : 'Pinjaman yang selesai akan tampil di sini.'}</Empty>
        {!records.length && !dismissWelcome && <div className="transaction-choices">
          <button className="transaction-chip" onClick={() => add('debt')}>Aku punya utang</button>
          <button className="transaction-chip" onClick={() => add('receivable')}>Ada yang berutang padaku</button>
          <button className="transaction-chip" onClick={() => setDismissWelcome(true)}>Lewati</button>
        </div>}</>}</Card>
      {!mobile && detail && <Card><LoanDetail record={detail} {...{ finance,date,financial,workspace }}/></Card>}
    </div>
  </div>;
}
