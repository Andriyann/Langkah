import { IconBadge } from './icons';
import { EmptyArt } from './empty-art';
import { useEffect, useId, useRef, useState } from 'react';
import { Pencil, Plus, Sprout, Trash2, Undo2 } from 'lucide-react';
import { addDays, addMonths, formatDate, integer, money } from './model';

export function Card({ children, className = '' }) {
  return <section className={`card ${className}`}>{children}</section>;
}
export function Heading({ title, action, children, icon }) {
  return <div className="section-heading"><h1 className={icon ? 'themed-heading' : undefined}>{icon && <IconBadge name={icon} tone="wallet" size={24}/>} {title}</h1>
    {action && <button className="button primary" onClick={action}><Plus size={17}/>{children}</button>}
  </div>;
}
export function EditButton({ onClick, label = 'Edit' }) {
  return <button className="button quiet small" onClick={onClick}><Pencil size={14}/>{label}</button>;
}
export function DeleteButton({ onClick, label }) {
  return <button className="button quiet icon-button" type="button" onClick={onClick} aria-label={label} title={label}><Trash2 size={16}/></button>;
}
export function Empty({ children, action, label, variant = 'wallet' }) {
  if (!action) return <div className="empty-state"><EmptyArt variant={variant}/><p className="muted">{children}</p></div>;
  return <div className="empty-state"><EmptyArt variant={variant}/><p>{children}</p>
    <button className="button quiet" onClick={action}>{label}</button>
  </div>;
}
export function Metric({ label, value, detail, good }) {
  return <Card className="metric-card"><p className="muted">{label}</p>
    <strong className={good ? 'good' : undefined}>{value}</strong>{detail && <small>{detail}</small>}
  </Card>;
}
const reduced = () => document.documentElement.classList.contains('quiet-motion')
  || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function AnimatedNumber({ value, format = money, opening, introOnly = false }) {
  const [shown, setShown] = useState(() => reduced() || (introOnly && opening !== 'full') ? value : 0);
  const displayed = useRef(shown);
  useEffect(() => {
    const start = displayed.current;
    const full = opening === 'full';
    const duration = motionDuration(full ? '--opening-count' : '--motion-progress');
    const delay = full ? motionDuration('--opening-count-delay') : 0;
    if (!duration || start === value || (introOnly && !full)) {
      displayed.current = value;
      setShown(value);
      return;
    }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const begin = performance.now() + delay;
    let frame;
    const animate = now => {
      const animateValue = !document.hidden && !motion.matches && !document.documentElement.classList.contains('quiet-motion');
      const progress = animateValue ? Math.max(0, Math.min(1, (now - begin) / duration)) : 1;
      displayed.current = start + (value - start) * (1 - Math.pow(1 - progress, 3));
      setShown(displayed.current);
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [value, opening, introOnly]);
  return <><span className="sr-only">{format(value)}</span><span aria-hidden="true">{format(shown)}</span></>;
}

export function Progress({ value, max, label, opening, introOnly = false }) {
  const current = Math.max(0, Math.min(value, max));
  const [ratio, setRatio] = useState(() => introOnly && opening !== 'full' && max ? current / max : 0);
  useEffect(() => {
    const next = max ? current / max : 0;
    if (reduced() || (introOnly && opening !== 'full')) return setRatio(next);
    if (opening === 'full') {
      const timer = setTimeout(() => setRatio(next), motionDuration('--opening-progress-delay'));
      return () => clearTimeout(timer);
    }
    let frame;
    const start = requestAnimationFrame(() => { frame = requestAnimationFrame(() => setRatio(max ? current / max : 0)); });
    return () => { cancelAnimationFrame(start); cancelAnimationFrame(frame); };
  }, [current, max, opening, introOnly]);
  return <div className="progress-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max || 1} aria-valuenow={current}>
    <span className="progress-fill" style={{ transform: `scaleX(${ratio})` }}/>
  </div>;
}
export function ProgressRing({ value, max, opening }) {
  const [ready, setReady] = useState(opening !== 'full');
  useEffect(() => {
    if (opening !== 'full') return setReady(true);
    const timer = setTimeout(() => setReady(true), motionDuration('--opening-progress-delay'));
    return () => clearTimeout(timer);
  }, [opening]);
  const segments = 36;
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const filled = Math.round(ratio * segments);
  return <svg className="opening-ring" viewBox="0 0 56 56" aria-hidden="true">
    <circle className="ring-track" cx="28" cy="28" r="23"/>
    <g transform="translate(28 28)">
      {Array.from({ length: filled }, (_, segment) => <line key={segment} x1="0" y1="-23" x2="4" y2="-23"
        transform={`rotate(${segment * 360 / segments})`} className={ready ? 'ring-on' : 'ring-off'}
        style={{ '--ring-step': segment }}/>)}
    </g>
    <text x="28" y="28" textAnchor="middle" dominantBaseline="central">{integer.format(Math.round(ratio * 100))}%</text>
  </svg>;
}

export function Field({ label, children, ...props }) {
  return <label className="field"><span>{label}</span>{children ?? <input {...props}/>}</label>;
}
export function TextArea({ label, ...props }) {
  return <Field label={label}><textarea rows={3} {...props}/></Field>;
}
export function Select({ label, options, ...props }) {
  return <Field label={label}><select aria-label={label} {...props}>{options.map(option => {
    const [value, text] = Array.isArray(option) ? option : [option, option];
    return <option key={value} value={value}>{text}</option>;
  })}</select></Field>;
}
export function MoneyField({ label, name, initial = 0, onValue, required = false, initialFocus = false, signed = false }) {
  const [value, setValue] = useState(initial || signed ? integer.format(initial) : '');
  return <Field label={label}><span className="money-input"><span aria-hidden="true">Rp</span>
    <input name={name} inputMode={signed ? 'text' : 'numeric'} placeholder="0" value={value} required={required}
      pattern={signed ? '-?[0-9.]*' : undefined} data-initial-focus={initialFocus ? '' : undefined}
      onChange={event => {
        const input = event.currentTarget;
        const raw = input.value;
        const remaining = raw.slice(input.selectionStart).replace(/\D/g, '').length;
        const digits = raw.replace(/\D/g, '');
        const negative = signed && /^\s*(?:Rp\s*)?[-−]/i.test(raw);
        const amount = Number(digits) * (negative ? -1 : 1);
        if (!Number.isSafeInteger(amount)) return;
        const formatted = digits ? (negative ? '-' : '') + integer.format(Math.abs(amount)) : negative ? '-' : '';
        setValue(formatted);
        onValue?.(amount);
        let caret = formatted.length;
        for (let count = remaining; caret > 0 && count > 0;) {
          if (/\d/.test(formatted[--caret])) count--;
        }
        requestAnimationFrame(() => {
          if (document.activeElement === input && input.value === formatted) input.setSelectionRange(caret, caret);
        });
      }}/></span></Field>;
}
export const numberFrom = value => Number(String(value ?? '').replace(/\D/g, ''));
function motionDuration(name) {
  return Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
}

export function Dialog({ config, close, feedback }) {
  const ref = useRef(null);
  const timer = useRef();
  const closing = useRef(false);
  const heading = useId();
  const [error, setError] = useState('');
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector('[data-initial-focus]')?.focus();
    return () => { clearTimeout(timer.current); dialog.close(); };
  }, []);
  function dismiss(afterClose) {
    if (closing.current) return;
    closing.current = true;
    config.beforeClose?.();
    const finish = () => { ref.current.close(); close(); afterClose?.(); };
    const duration = motionDuration('--motion-exit');
    if (!duration) return finish();
    ref.current.dataset.closing = '';
    timer.current = setTimeout(finish, duration);
  }
  return <dialog ref={ref} className={config.sheet ? 'sheet' : config.mobileSheet ? 'mobile-sheet' : undefined} aria-labelledby={heading}
    onCancel={event => { event.preventDefault(); dismiss(); }}
    onClick={event => {
      if (!config.sheet || event.target !== ref.current) return;
      const bounds = ref.current.getBoundingClientRect();
      if (event.clientY < bounds.top || event.clientX < bounds.left || event.clientX > bounds.right) dismiss();
    }}>
    {config.sheet ? <>
      <div className="card-heading"><h2 id={heading}>{config.title}</h2><button data-initial-focus className="button quiet" onClick={() => dismiss()}>Tutup</button></div>
      {typeof config.content === 'function' ? config.content(dismiss) : config.content}
    </> : <form onSubmit={event => {
      event.preventDefault();
      if (closing.current) return;
      try {
        if (config.save && config.save(Object.fromEntries(new FormData(event.currentTarget))) !== false) dismiss();
      } catch (error) { setError(error.message); }
    }}>
      <h2 id={heading}>{config.title}</h2>
      <div className="form-fields">{config.content}</div>
      {error && <p className="error" role="alert">{error}</p>}
      {feedback}
      <div className="form-actions">
        {config.remove && <DeleteButton label="Hapus catatan" onClick={config.remove}/>}
        <button data-initial-focus={config.confirm ? '' : undefined} className="button quiet" type="button" onClick={() => dismiss()}>{config.confirm ? 'Batal' : 'Tutup'}</button>
        {config.save && <button className={`button ${config.danger ? 'danger' : 'primary'}`} type="submit">{config.caption || 'Simpan'}</button>}
      </div>
    </form>}
  </dialog>;
}

export function Toast({ message, undo, backup, onDismiss }) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [closing, setClosing] = useState(false);
  const remaining = useRef(undo || backup ? 10_000 : 5000);
  const action = useRef(onDismiss);
  action.current = onDismiss;
  useEffect(() => {
    if (closing || hover || focus) return;
    const started = performance.now();
    const timer = setTimeout(() => setClosing(true), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (performance.now() - started));
    };
  }, [closing, hover, focus]);
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => action.current(), motionDuration('--motion-exit'));
    return () => clearTimeout(timer);
  }, [closing]);
  return <div className="toast" data-closing={closing ? '' : undefined}
    onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}
    onFocus={() => setFocus(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocus(false); }}>
    <p role="status">{message}</p>
    {backup && !closing && <button className="button primary" onClick={backup}>Unduh cadangan</button>}
    {undo && !closing && <button className="button primary" onClick={() => { undo(); setClosing(true); }}><Undo2 size={16}/>Urungkan</button>}
  </div>;
}
export function Calendar({ date, counts, days }) {
  const week = days === 7;
  const entries = Array.from({ length: days }, (_, index) => {
    const day = addDays(date, index - days + 1);
    return [day, counts[day] || 0];
  });
  const emptyWeek = week && entries.every(([, count]) => count === 0);
  return <div className={week ? 'week-calendar' : 'heatmap'} data-empty-week={emptyWeek || undefined}>
    {entries.map(([day, count]) => {
      const current = week && day === date;
      return <div className={`calendar-cell level-${Math.min(count, 3)}`} key={day}
        aria-current={current ? 'date' : undefined}
        title={`${formatDate(day)} · ${count} langkah selesai`}
        aria-label={`${current ? 'Hari ini, ' : ''}${formatDate(day)}: ${count} selesai`}>
        {week ? <><span>{formatDate(day, { weekday: 'short' })}</span><strong>{count}</strong></> : <span>{Number(day.slice(-2))}</span>}
      </div>;
    })}
  </div>;
}

export function GrowthChart({ points, scenario, targets, milestones, date }) {
  const [month, setMonth] = useState(null);
  const width = 640, height = 230, left = 77, top = 16, bottom = 191, right = width - 24;
  const last = points.length - 1;
  const selected = month === null ? null : Math.min(month, last);
  const max = Math.max(1, ...points, ...scenario, ...targets);
  const min = Math.min(0, ...points, ...scenario);
  const x = index => left + index / Math.max(1, last) * (right - left);
  const y = amount => bottom - (amount - min) / (max - min) * (bottom - top);
  const path = values => values.map((value, index) => `${x(index)},${y(value)}`).join(' ');
  const compact = amount => Math.abs(amount) >= 1e6 ? `Rp ${integer.format(Math.round(amount / 1e6))} jt` : money(Math.round(amount));
  function showAt(event) {
    const svg = event.currentTarget.querySelector('svg');
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    setMonth(Math.max(0, Math.min(last, Math.round((point.x - left) / (right - left) * last))));
  }
  return <figure className="growth-chart">
    <div className="chart-plot" tabIndex={0} role="group" aria-label="Grafik proyeksi saldo. Gunakan panah kiri dan kanan untuk melihat saldo per bulan."
      onPointerMove={event => { if (event.pointerType === 'mouse') showAt(event); }}
      onPointerLeave={event => { if (event.pointerType === 'mouse') setMonth(null); }}
      onClick={showAt}
      onBlur={() => setMonth(null)}
      onKeyDown={event => {
        if (event.key === 'Escape') return setMonth(null);
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        if (event.key === 'Home') return setMonth(0);
        if (event.key === 'End') return setMonth(last);
        setMonth(Math.max(0, Math.min(last, (selected ?? (event.key === 'ArrowRight' ? -1 : last + 1)) + (event.key === 'ArrowRight' ? 1 : -1))));
      }}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Grafik proyeksi saldo per bulan, dengan dan tanpa pengeluaran besar">
        {[0, .25, .5, .75, 1].map(fraction => min + (max - min) * fraction).map(amount => <g key={amount}>
          <line className="chart-grid" x1={left} x2={right} y1={y(amount)} y2={y(amount)}/>
          <text x={left - 9} y={y(amount) + 4} textAnchor="end">{compact(amount)}</text>
        </g>)}
        {[...new Set([0, Math.round(last / 2), last])].map(index =>
          <text key={index} x={x(index)} y={bottom + 24} textAnchor="middle">{index} bln</text>)}
        {[...new Set(targets)].map(target => <line className="chart-target" key={target} x1={left} x2={right} y1={y(target)} y2={y(target)}><title>Target {money(target)}</title></line>)}
        {scenario.length > 0 && <polyline className="chart-scenario" points={path(scenario)}/>}
        <polyline className="chart-base" points={path(points)}/>
        {milestones.map((milestone, index) => milestone && milestone.months <= last && <circle key={index}
          className="chart-achievement" r={5} cx={x(milestone.months)} cy={y(points[milestone.months])}>
          <title>Target {money(targets[index])} tercapai {formatDate(milestone.date)}</title>
        </circle>)}
        {selected !== null && <g>
          <line className="chart-cursor" x1={x(selected)} x2={x(selected)} y1={top} y2={bottom}/>
          <circle className="chart-achievement" r={5} cx={x(selected)} cy={y(points[selected])}/>
        </g>}
      </svg>
    </div>
    {selected !== null && <div className="chart-tooltip" role="status" aria-label="Detail proyeksi">
      <strong>{formatDate(addMonths(date, selected))}</strong>
      <span>Proyeksi dasar: {money(Math.round(points[selected]))}</span>
      {scenario.length > 0 && <span>Dengan pembelian: {money(Math.round(scenario[selected]))}</span>}
      {milestones.map((milestone, index) => milestone?.months === selected && <span key={index}>Target {money(targets[index])} tercapai</span>)}
    </div>}
    <figcaption><span>Proyeksi dasar</span>{scenario.length > 0 && <span className="scenario-legend">Dengan pembelian</span>}
      <span className="target-legend">Target {targets.map(money).join(' / ')}</span>
    </figcaption>
  </figure>;
}
