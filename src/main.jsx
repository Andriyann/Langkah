import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, CalendarDays, ChartNoAxesCombined, Compass, Download, Flag, Footprints,
  House, LogOut, Moon, NotebookPen, ShieldCheck, Sun, Upload, Wallet } from 'lucide-react';
import { activity, finances, formatDate, initialState, isDone, plan, readBackup, sampleData, today, uid } from './model';
import { DreamsPage, FinancePage, LifePage, ReflectionPage, SimulationPage, StepsPage, TodayPage } from './pages';
import { editorConfig } from './editors';
import { Dialog } from './ui';
import './styles.css';

const { account, owner } = document.body.dataset;
const isOwner = owner === 'true';
const storageKey = `langkah.v1.${account || 'preview'}`;
const navigation = [
  ['Hari ini', House, TodayPage], ['Impian', Flag, DreamsPage], ['Langkah', Footprints, StepsPage],
  ['Keuangan', Wallet, FinancePage], ['Simulasi', ChartNoAxesCombined, SimulationPage],
  ['Peta Hidup', Compass, LifePage], ['Refleksi', NotebookPen, ReflectionPage]
];

function load() {
  try {
    const saved = localStorage.getItem(storageKey);
    const legacy = saved === null && isOwner ? localStorage.getItem('langkah.v1') : null;
    const raw = saved ?? legacy;
    if (raw === null) return { state: initialState() };
    const state = readBackup(JSON.parse(raw));
    return { state, migrate: legacy !== null };
  } catch {
    return { state: initialState(), warning: 'Data lama tidak dapat dibaca. Pulihkan cadangan jika tersedia.' };
  }
}

function Backup({ state, commit, close, notify }) {
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `langkah-${today()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importFile(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      const restored = readBackup(JSON.parse(await file.text()));
      if (window.confirm('Ganti data Langkah di browser ini dengan isi cadangan?') && commit(restored)) {
        close();
        notify('Cadangan dipulihkan.');
      }
    } catch { notify('File cadangan tidak valid.'); }
  }
  function replace(withSample) {
    if (!window.confirm(withSample ? 'Ganti data saat ini dengan data contoh?' : 'Kosongkan seluruh catatan Langkah di browser ini?')) return;
    if (commit(withSample ? sampleData() : initialState())) {
      close();
      notify(withSample ? 'Data contoh dimuat.' : 'Data dikosongkan.');
    }
  }
  return <>
    <p>Unduh cadangan JSON sebelum memindahkan, mengganti, atau mengosongkan data di browser ini.</p>
    <button className="button quiet" type="button" onClick={download}><Download size={16}/>Unduh JSON</button>
    <label className="field"><span><Upload size={16}/>Pulihkan dari JSON</span><input type="file" accept=".json,application/json" onChange={importFile}/></label>
    <div className="record-actions"><button className="button quiet" type="button" onClick={() => replace(true)}>Muat data contoh</button>
      <button className="button quiet" type="button" onClick={() => replace(false)}>Reset ke Data Kosong</button></div>
  </>;
}

function App() {
  const [loaded] = useState(load);
  const [state, setState] = useState(loaded.state);
  const current = useRef(state);
  const [tab, setTab] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState(loaded.warning || '');
  const [date, setDate] = useState(today);
  const timer = useRef(null);

  useEffect(() => {
    if (loaded.migrate) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(loaded.state));
        localStorage.removeItem('langkah.v1');
      } catch { setNotice('Migrasi data belum tersimpan. Unduh cadangan jika ruang browser penuh.'); }
    }
    const refresh = event => {
      if (event?.persisted && account) location.reload();
      setDate(today());
    };
    const sync = event => {
      if (event.key !== storageKey || !event.newValue) return;
      try {
        current.current = readBackup(JSON.parse(event.newValue));
        setState(current.current);
      } catch { setNotice('Perubahan dari tab lain tidak dapat dibaca.'); }
    };
    window.addEventListener('pageshow', refresh);
    window.addEventListener('storage', sync);
    const tick = setInterval(refresh, 30_000);
    return () => {
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('storage', sync);
      clearInterval(tick);
      clearTimeout(timer.current);
    };
  }, [loaded]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.dark);
  }, [state.dark]);

  function notify(message) {
    setNotice(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(''), 5000);
  }
  function commit(next) {
    try { localStorage.setItem(storageKey, JSON.stringify(next)); }
    catch { notify('Perubahan belum tersimpan. Penyimpanan browser tidak tersedia atau penuh.'); return false; }
    current.current = next;
    setState(next);
    return true;
  }
  function setSection(section, value) {
    return commit({ ...current.current, [section]: value });
  }
  function update(section, item) {
    const list = current.current[section];
    if (section === 'reviews' && list.some(old => old.date === item.date && old.id !== item.id)) {
      throw new Error('Review untuk minggu ini sudah ada. Edit review yang tersimpan.');
    }
    const next = item.id && list.some(old => old.id === item.id)
      ? list.map(old => old.id === item.id ? item : old)
      : [...list, { ...item, id: uid() }];
    return setSection(section, next);
  }
  function remove(section, id) {
    return setSection(section, current.current[section].filter(item => item.id !== id));
  }
  function edit(section, item = current.current[section] && !Array.isArray(current.current[section]) ? current.current[section] : {}) {
    const value = section === 'opening' ? current.current.opening : item;
    setDialog(editorConfig(section, value, date, { update, remove, setSection }));
  }
  function toggle(step) {
    if (step.date && step.date > date) {
      notify('Langkah ini belum masuk tanggal mulai.');
      return;
    }
    const done = isDone(step, date)
      ? step.done.filter(day => step.repeat !== 'once' && day !== date)
      : [...step.done, date];
    update('steps', { ...step, done });
  }

  const financial = finances(state, date), counts = activity(state.steps);
  const goal = plan(state.profile, financial.balances[0], financial.allocated, date);
  const Page = navigation[tab][2];
  return <div className="layout">
    <aside className="sidebar">
      <button className="app-logo" onClick={() => { setTab(0); window.scrollTo(0, 0); }}><span><ArrowUpRight size={23}/></span>Langkah</button>
      <nav aria-label="Menu utama">
        {navigation.map(([label, Icon], index) => <button key={label} aria-current={tab === index ? 'page' : undefined}
          onClick={() => { setTab(index); window.scrollTo(0, 0); }}><Icon size={19}/><span>{label}</span></button>)}
      </nav>
      <div className="sidebar-footer">
        {isOwner && <a href="/akses"><ShieldCheck size={17}/>Kelola akses</a>}
        {account && <form action="/api/access?action=logout" method="post"><button type="submit"><LogOut size={17}/>Keluar</button></form>}
        <button onClick={() => setSection('dark', !state.dark)} aria-pressed={state.dark}>
          {state.dark ? <Sun size={17}/> : <Moon size={17}/>}Mode tampilan
        </button>
      </div>
    </aside>
    <main className="content">
      <header className="topbar"><time dateTime={date}><CalendarDays size={17}/>{formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</time>
        <button className="button quiet" onClick={() => setDialog({ title: 'Cadangan data', backup: true })}><Download size={16}/>Cadangan data</button>
      </header>
      <Page {...{ state, date, financial, goal, counts, edit, update, toggle, remove, setSection }}/>
    </main>
    {dialog && <Dialog config={dialog.backup ? { ...dialog, content: <Backup {...{ state, commit, notify }} close={() => setDialog(null)}/> } : dialog}
      close={() => setDialog(null)}/>}
    <div className="notice" role="status">{notice}</div>
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
