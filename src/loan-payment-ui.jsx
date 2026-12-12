import { isCreditWallet } from './finance-model.js';
import { useState } from 'react';
import { addDays, formatDate, money, uid } from './model';
import { IconBadge } from './icons';
import { addLoanPayment, loanCalendar, paymentPlan } from './loan-payment';
import { Card, Field, MoneyField, Select, TextArea, numberFrom } from './ui';

function PaymentFields({ record, finance, balances, date, lastWalletId }) {
  const { loan, remaining } = record;
  const next = paymentPlan(finance,loan,date).next;
  const incoming = loan.direction === 'receivable';
  const wallets = finance.wallets.filter(item => !item.archivedOn && !isCreditWallet(item));
  const [wallet, setWallet] = useState((wallets.find(item => item.id === lastWalletId) || wallets[0])?.id || '');
  const [parts, setParts] = useState({principal:next?.principal || remaining,interest:next?.interest || 0,fee:0,penalty:0});
  const [version, refresh] = useState(0);
  const update = key => value => setParts(previous => ({ ...previous, [key]:value }));
  function choose(principal, interest) {
    setParts(previous => ({ ...previous, principal, interest }));
    refresh(value => value + 1);
  }
  const cash = BigInt(parts.principal) + BigInt(parts.interest);
  const balance = BigInt(balances.get(wallet) || 0) + (incoming ? cash : -cash) - BigInt(parts.fee) - BigInt(parts.penalty);
  return <div className="transaction-editor">
    <div className="finance-heading"><IconBadge name={incoming ? 'Handshake' : 'HandCoins'} tone={incoming ? 'asset' : 'neutral'}/>
      <div><strong>{loan.title}</strong><small>Sisa pokok {money(remaining)}</small></div></div>
    <div className="transaction-choices">
      <button type="button" className="transaction-chip" onClick={() => choose(next?.principal || remaining,next?.interest || 0)}>Cicilan</button>
      <button type="button" className="transaction-chip" onClick={() => choose(remaining,0)}>Lunasi pokok</button>
      <button type="button" className="transaction-chip" onClick={() => choose(0,0)}>Sebagian</button>
    </div>
    <div className="transaction-editor" key={version}>
      <MoneyField label="Pokok (Rp)" name="principal" initial={parts.principal} onValue={update('principal')}/>
      <MoneyField label="Bunga (Rp)" name="interest" initial={parts.interest} onValue={update('interest')}/>
    </div>
    {parts.principal > remaining && <p className="error" role="status">Pokok melebihi sisa. Pilih Lunasi pokok untuk memakai nilai yang tepat.</p>}
    <details><summary>Denda dan biaya</summary>
      <MoneyField label="Denda dibayar (Rp)" name="penalty" onValue={update('penalty')}/>
      <MoneyField label="Biaya dibayar (Rp)" name="fee" onValue={update('fee')}/>
    </details>
    <Select label="Dompet" name="walletId" required value={wallet} onChange={event => setWallet(event.target.value)}
      options={[[ '', 'Pilih dompet' ], ...wallets.map(item => [item.id,item.name])]}/>
    <Field label="Tanggal pembayaran" name="date" type="date" required min={loan.startedOn} max={date} defaultValue={date}/>
    <div className="transaction-amount"><strong>Sisa setelah ini · {money(Math.max(0,remaining - parts.principal))}</strong>
      {wallet && <p className="muted">Saldo {wallets.find(item => item.id === wallet)?.name} setelah ini · {money(balance)}</p>}</div>
  </div>;
}

export function openLoanPayment(workspace, record, finance, balances, date) {
  if (!finance.wallets.some(item => !item.archivedOn && !isCreditWallet(item))) {
    workspace.notify('Tambahkan dompet aktif sebelum mencatat pembayaran.');
    return;
  }
  workspace.form({
    title: record.loan.direction === 'debt' ? 'Catat pembayaran' : 'Catat penerimaan',
    content: <PaymentFields {...{ record, finance, balances, date }} lastWalletId={workspace.lastWalletId}/>,
    save: form => {
      if (form.date > date) throw new Error('Pilih tanggal hari ini atau sebelumnya.');
      const event = {id:uid(),createdAt:new Date().toISOString()};
      const input = {walletId:form.walletId,date:form.date,
        ...Object.fromEntries(['principal','interest','fee','penalty'].map(key => [key,numberFrom(form[key])]))};
      let closed = false;
      const saved = workspace.change(current => {
        const next = addLoanPayment(current,record.loan.id,input,event);
        closed = paymentPlan(next,record.loan,date).remaining === 0;
        return next;
      }, 'Pembayaran tersimpan.', form.walletId, true);
      if (saved) workspace.loanFeedback?.(closed);
      return saved;
    }
  });
}

const messages = {
  gentle: 'Hai {nama}, aku mau mengingatkan soal sisa {sisa} yang jatuh tempo {tanggal}. Kalau perlu dijadwalkan ulang, kabari aku ya. Terima kasih 🙏',
  reminder: 'Hai {nama}, boleh kabari kapan pembayaran {sisa} bisa dilakukan? Jatuh temponya {tanggal}. Terima kasih.',
  firm: 'Hai {nama}, pembayaran {sisa} dijadwalkan pada {tanggal}. Mohon konfirmasi tanggal pembayaran yang bisa kamu penuhi.'
};

export function LoanCollection({ record, whatsapp, notify }) {
  const render = template => template.replace(/\{(nama|sisa|tanggal)\}/g, (_, key) =>
    ({nama:record.person,sisa:money(record.remaining),tanggal:formatDate(record.due)})[key]);
  const [tone,setTone] = useState('gentle');
  const [body,setBody] = useState(() => render(messages.gentle));
  return <details><summary>Pesan penagihan</summary>
    <div className="transaction-section">
      <Select label="Nada pesan" value={tone} options={[[ 'gentle','Halus' ],[ 'reminder','Mengingatkan' ],[ 'firm','Tegas tapi sopan' ]]}
        onChange={event => { setTone(event.target.value); setBody(render(messages[event.target.value])); }}/>
      <TextArea label="Pesan penagihan" value={body} onChange={event => setBody(event.target.value)}/>
      <div className="transaction-choices">
        <button className="button quiet" type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(body); notify('Pesan disalin.'); }
          catch { notify('Pesan belum tersalin. Kamu bisa menyalinnya dari kolom pesan.'); }
        }}>Salin</button>
        {whatsapp && <a className="button quiet" target="_blank" rel="noreferrer" href={`https://wa.me/${whatsapp.replace(/^\+/, '').replace(/^0/,'62')}?text=${encodeURIComponent(body)}`}>Buka WhatsApp</a>}
      </div>
    </div>
  </details>;
}

export function downloadLoanCalendar(record) {
  const { loan, terms, due, lastDue } = record;
  const stamp = new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
  const content = loanCalendar({id:loan.id,title:loan.direction === 'debt' ? 'Jatuh tempo utang Langkah' : 'Jatuh tempo piutang Langkah',
    start:due,end:lastDue,day:terms.day,monthly:terms.months > 1,stamp});
  const url = URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'langkah-jatuh-tempo.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}

export function dueLoans(finance,date) {
  return finance.loans.filter(loan => !loan.archivedOn && loan.startedOn <= date).flatMap(loan => {
    const plan = paymentPlan(finance,loan,date);
    const due = plan.next?.due || plan.lastDue;
    return plan.remaining > 0 && due <= addDays(date,1) ? [{loan,due,...plan}] : [];
  }).sort((a,b) => a.due.localeCompare(b.due));
}

export function LoanReminders({ finance,date,financial,workspace }) {
  const due = dueLoans(finance,date);
  if (!due.length) return null;
  return <Card><div className="finance-heading"><IconBadge name="CalendarClock" tone="warning"/><h2>Jatuh tempo</h2></div>
    <ul className="finance-rows">{due.map(record => <li key={record.loan.id} className="wallet-check">
      <div><strong>{record.loan.title}</strong><small>{record.due === date ? 'Jatuh tempo hari ini'
        : record.due === addDays(date,1) ? 'Jatuh tempo besok' : 'Jatuh tempo sudah lewat'} · {formatDate(record.due)}</small></div>
      <button type="button" className="button quiet" onClick={() => openLoanPayment(workspace,record,finance,financial.wallets,date)}>
        {record.loan.direction === 'debt' ? 'Catat pembayaran' : 'Catat penerimaan'}
      </button>
    </li>)}</ul>
  </Card>;
}
