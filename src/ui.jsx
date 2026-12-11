import { useEffect, useRef, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { addDays, formatDate, integer } from './model';

export function Card({ children, className = '' }) {
  return <section className={`card ${className}`}>{children}</section>;
}
export function Heading({ title, action, children }) {
  return <div className="section-heading"><h1>{title}</h1>
    {action && <button className="button primary" onClick={action}><Plus size={17}/>{children}</button>}
  </div>;
}
export function EditButton({ onClick, label = 'Edit' }) {
  return <button className="button quiet small" onClick={onClick}><Pencil size={14}/>{label}</button>;
}
export function DeleteButton({ onClick, label }) {
  return <button className="button quiet icon-button" type="button" onClick={onClick} aria-label={label} title={label}><Trash2 size={16}/></button>;
}
export function Empty({ children }) {
  return <p className="muted">{children}</p>;
}
export function Metric({ label, value, detail, good }) {
  return <Card className="metric-card"><p className="muted">{label}</p>
    <strong className={good ? 'good' : undefined}>{value}</strong>{detail && <small>{detail}</small>}
  </Card>;
}
export function Progress({ value, max, label }) {
  return <progress aria-label={label} max={max || 1} value={Math.max(0, Math.min(value, max))}/>;
}
export function Field({ label, children, ...props }) {
  return <label className="field"><span>{label}</span>{children ?? <input {...props}/>}</label>;
}
export function TextArea({ label, ...props }) {
  return <Field label={label}><textarea rows={3} {...props}/></Field>;
}
export function Select({ label, options, ...props }) {
  return <Field label={label}><select {...props}>{options.map(option => {
    const [value, text] = Array.isArray(option) ? option : [option, option];
    return <option key={value} value={value}>{text}</option>;
  })}</select></Field>;
}
export function MoneyField({ label, name, initial = 0, onValue, required = false }) {
  const [value, setValue] = useState(initial ? integer.format(initial) : '');
  return <Field label={label}><input name={name} inputMode="numeric" placeholder="Rp 0" value={value} required={required}
    onChange={event => {
      const amount = Number(event.target.value.replace(/\D/g, ''));
      if (!Number.isSafeInteger(amount)) return;
      setValue(amount ? integer.format(amount) : '');
      onValue?.(amount);
    }}/></Field>;
}
export const numberFrom = value => Number(String(value ?? '').replace(/\D/g, ''));
export function Dialog({ config, close }) {
  const ref = useRef(null);
  const [error, setError] = useState('');
  useEffect(() => { ref.current.showModal(); }, []);
  return <dialog ref={ref} aria-labelledby="dialog-heading" onCancel={close}>
    <form onSubmit={event => {
      event.preventDefault();
      try {
        if (config.save(Object.fromEntries(new FormData(event.currentTarget))) !== false) close();
      } catch (error) { setError(error.message); }
    }}>
      <h2 id="dialog-heading">{config.title}</h2>
      <div className="form-fields">{config.content}</div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="form-actions">
        {config.remove && <DeleteButton label="Hapus catatan" onClick={() => {
          if (window.confirm('Hapus catatan ini?') && config.remove() !== false) close();
        }}/>}
        <button className="button quiet" type="button" onClick={close}>Tutup</button>
        {config.save && <button className="button primary" type="submit">{config.caption || 'Simpan'}</button>}
      </div>
    </form>
  </dialog>;
}
export function Calendar({ date, counts, days }) {
  return <div className={days === 7 ? 'week-calendar' : 'heatmap'}>
    {Array.from({ length: days }, (_, index) => {
      const day = addDays(date, index - days + 1), count = counts[day] || 0;
      return <div className={`calendar-cell level-${Math.min(count, 3)}`} key={day}
        title={`${formatDate(day)} · ${count} langkah selesai`} aria-label={`${formatDate(day)}: ${count} selesai`}>
        {days === 7 ? <><span>{formatDate(day, { weekday: 'short' })}</span><strong>{count}</strong></> : <span>{Number(day.slice(-2))}</span>}
      </div>;
    })}
  </div>;
}

export function GrowthChart({ points, scenario }) {
  const width = 640, height = 230, left = 77, top = 16, bottom = 191, right = width - 16;
  const max = Math.max(1, ...points, ...scenario);
  const min = Math.min(0, ...points, ...scenario);
  const x = month => left + month / Math.max(1, points.length - 1) * (right - left);
  const y = amount => bottom - (amount - min) / (max - min) * (bottom - top);
  const path = values => values.map((value, index) => `${x(index)},${y(value)}`).join(' ');
  return <figure className="growth-chart">
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Grafik proyeksi saldo per bulan, dengan dan tanpa pengeluaran besar">
      {[0, .25, .5, .75, 1].map(fraction => min + (max - min) * fraction).map(amount => <g key={amount}>
        <line className="chart-grid" x1={left} x2={right} y1={y(amount)} y2={y(amount)}/>
        <text x={left - 9} y={y(amount) + 4} textAnchor="end">{Math.abs(amount) >= 1e6 ? `Rp ${integer.format(Math.round(amount / 1e6))} jt` : `Rp ${integer.format(Math.round(amount))}`}</text>
      </g>)}
      {[...new Set([0, Math.round((points.length - 1) / 2), points.length - 1])].map(month =>
        <text key={month} x={x(month)} y={bottom + 24} textAnchor="middle">{month} bln</text>)}
      {scenario.length > 0 && <polyline className="chart-scenario" points={path(scenario)}/>}
      <polyline className="chart-base" points={path(points)}/>
    </svg>
    <figcaption><span>Proyeksi dasar</span>{scenario.length > 0 && <span className="scenario-legend">Dengan pembelian</span>}</figcaption>
  </figure>;
}
