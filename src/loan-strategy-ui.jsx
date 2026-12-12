import { useMemo, useState } from 'react';
import { IconBadge } from './icons';
import { formatDate, money } from './model';
import { prioritizeLoans, simulateLoans, strategyDebts } from './loan-strategy';
import { Card, MoneyField, Select } from './ui';

const labels = { scheduled:'Sesuai jadwal', avalanche:'Avalanche · bunga tertinggi', snowball:'Snowball · sisa terkecil' };
const choices = Object.entries(labels);
const short = { day:'numeric', month:'short', year:'numeric' };

function StrategyChart({ baseline, comparison }) {
  const [cursor,setCursor] = useState(0);
  const longest = Math.max(baseline.points.length,comparison.points.length);
  const maximum = Math.max(1,baseline.points[0].balance);
  const index = Math.min(cursor,longest - 1);
  const point = (result, step) => result.points[Math.min(step,result.points.length - 1)];
  const coords = (result, step) => [18 + step * 324 / Math.max(1,longest - 1), 12 + (1 - point(result,step).balance / maximum) * 108];
  const path = result => Array.from({length:longest},(_,step) => coords(result,step).join(',')).join(' ');
  return <figure className="loan-strategy-chart">
    <svg viewBox="0 0 360 136" role="img" aria-label="Grafik perkiraan sisa pokok dari bulan ke bulan"
      onPointerMove={event => {
        if (event.pointerType !== 'mouse') return;
        const bounds = event.currentTarget.getBoundingClientRect();
        setCursor(Math.max(0,Math.min(longest - 1,Math.round(((event.clientX - bounds.left) / bounds.width * 360 - 18) / 324 * (longest - 1)))));
      }}>
      <line x1="18" x2="342" y1="120" y2="120" className="chart-grid"/>
      <polyline className="chart-base" points={path(baseline)}/>
      <polyline className="chart-scenario" points={path(comparison)}/>
      <line className="chart-cursor" x1={coords(baseline,index)[0]} x2={coords(baseline,index)[0]} y1="12" y2="120"/>
    </svg>
    <label className="field"><span>Lihat perkiraan bulan ke-{index}</span>
      <input type="range" min="0" max={longest - 1} value={index} onChange={event=>setCursor(Number(event.target.value))}/>
    </label>
    <figcaption className="muted">{formatDate(point(baseline,index).date,short)} · Sesuai jadwal {money(point(baseline,index).balance)} · Strategi pilihan {money(point(comparison,index).balance)}</figcaption>
  </figure>;
}

export function LoanStrategy({ finance,date,priority,setPriority,notify }) {
  const debts = useMemo(()=>strategyDebts(finance,date),[finance,date]);
  const [extra,setExtra] = useState(0);
  const [strategy,setStrategy] = useState(priority || 'avalanche');
  const results = useMemo(() => {
    try {
      return { baseline:simulateLoans(debts,date,0,'scheduled'), comparison:simulateLoans(debts,date,extra,strategy) };
    } catch { return null; }
  },[debts,date,extra,strategy]);
  if (!debts.length) return null;
  const {baseline,comparison} = results || {};
  return <Card><details><summary className="themed-heading"><IconBadge name="TrendingDown" tone="saving"/>Strategi bebas utang</summary>
    <div className="transaction-section">
      <p className="muted">Perkiraan dari sisa pokok, syarat tercatat, dan tambahan tetap per bulan. Denda serta biaya mendatang belum dihitung. Sesuai jadwal memakai cicilan tercatat tanpa pembayaran tambahan.</p>
      <div className="transaction-editor-top">
        <MoneyField label="Tambahan bayar per bulan (Rp)" onValue={setExtra}/>
        <Select label="Bandingkan strategi" value={strategy} options={choices} onChange={event=>setStrategy(event.target.value)}/>
      </div>
      {results ? <>
        <dl className="finance-facts">
          <div><dt>Perkiraan bebas utang</dt><dd>{comparison.finish ? formatDate(comparison.finish,short) : 'Di luar horizon 360 bulan'}</dd></div>
          <div><dt>Perkiraan bunga</dt><dd>{money(comparison.interest)}</dd></div>
          {baseline.finish && comparison.finish && <div><dt>Selisih dari jadwal</dt><dd>
            {baseline.months === comparison.months ? 'Dalam bulan yang sama' : baseline.months > comparison.months
              ? `${baseline.months - comparison.months} bulan lebih cepat` : `${comparison.months - baseline.months} bulan lebih lama`}
            {' · '}{baseline.interest >= comparison.interest ? 'Hemat ' : 'Tambahan bunga '}{money(Math.abs(baseline.interest - comparison.interest))}
          </dd></div>}
        </dl>
        <StrategyChart {...{baseline,comparison}}/>
        <details><summary>Urutan utang saat ini</summary><ol>{prioritizeLoans(debts,strategy).map(loan=>
          <li key={loan.id}>{loan.title} · {money(loan.balance)}</li>)}</ol></details>
        <button type="button" className="button quiet" onClick={() => {
          setPriority(strategy);
          notify('Urutan prioritas diterapkan pada daftar Utang.');
        }}>Terapkan sebagai urutan prioritas</button>
      </> : <p className="error" role="status">Perkiraan melampaui batas perhitungan. Coba nominal tambahan yang lebih kecil.</p>}
    </div>
  </details></Card>;
}
