import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, CalendarDays, ChartNoAxesCombined, Compass, Download, Flag, Footprints,
  Ellipsis, House, LogOut, Moon, NotebookPen, ShieldCheck, Sun, Upload, Wallet } from 'lucide-react';
import { activity, finances, formatDate, initialState, isDone, plan, readBackup, sampleData, today, uid } from './model';
import { DreamsPage, FinancePage, LifePage, ReflectionPage, SimulationPage, StepsPage, TodayPage } from './pages';
import { editorConfig } from './editors';
import { Dialog, Toast } from './ui';
import { Opening, useOpening } from './opening';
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

function Backup({ state, replaceState, close, notify, ask }) {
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
      replaceData({
        title: 'Pulihkan cadangan?',
        message: 'Cadangan ini akan mengganti data Langkah yang tersimpan di browser.',
        caption: 'Pulihkan data',
        data: restored,
        success: 'Cadangan dipulihkan.'
      });
    } catch { notify('File cadangan tidak valid.'); }
  }
  function replaceData({ title, message, caption, data, success }) {
    ask({ title, message, caption, run: () => {
      if (!replaceState(data)) return false;
      close();
      notify(success);
      return true;
    }});
  }
  function replace(withSample) {
    replaceData({
      title: withSample ? 'Muat data contoh?' : 'Kosongkan data?',
      message: withSample ? 'Data contoh akan mengganti data Langkah yang tersimpan di browser.'
        : 'Seluruh catatan Langkah di browser ini akan dihapus. Unduh cadangan jika ingin menyimpannya.',
      caption: withSample ? 'Muat contoh' : 'Kosongkan data',
      data: withSample ? sampleData() : initialState(),
      success: withSample ? 'Data contoh dimuat.' : 'Data dikosongkan.'
    });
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
  const [opening, finishOpening] = useOpening();
  const [loaded] = useState(load);
  const [state, setState] = useState(loaded.state);
  const current = useRef(state);
  const [tab, setTab] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [more, setMore] = useState(false);
  const [notices, setNotices] = useState(() => loaded.warning ? [{ id: uid(), message: loaded.warning }] : []);
  const [date, setDate] = useState(today);
  const pageRef = useRef(null);
  const moveFocus = useRef(false);

  useEffect(() => {
    if (loaded.migrate) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(loaded.state));
        localStorage.removeItem('langkah.v1');
      } catch { notify('Migrasi data belum tersimpan. Unduh cadangan jika ruang browser penuh.'); }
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
      } catch { notify('Perubahan dari tab lain tidak dapat dibaca.'); }
    };
    window.addEventListener('pageshow', refresh);
    window.addEventListener('storage', sync);
    const tick = setInterval(refresh, 30_000);
    return () => {
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('storage', sync);
      clearInterval(tick);
    };
  }, [loaded]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.dark);
  }, [state.dark]);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    const heading = pageRef.current.querySelector('h1');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: true });
  }, [tab]);

  function notify(message, undo) {
    setNotices(previous => [...previous.filter(item => item.undo), { id: uid(), message, undo }]);
  }
  function selectTab(index) {
    if (index !== tab) {
      moveFocus.current = true;
      setTab(index);
    }
    window.scrollTo(0, 0);
  }
  function commit(next) {
    try { localStorage.setItem(storageKey, JSON.stringify(next)); }
    catch { notify('Perubahan belum tersimpan. Penyimpanan browser tidak tersedia atau penuh.'); return false; }
    current.current = next;
    setState(next);
    return true;
  }
  function replaceState(next) {
    if (!commit(next)) return false;
    setNotices([]);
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
  function ask(config) {
    setConfirmation(config);
  }
  function remove(section, id, afterRemove) {
    ask({
      title: 'Hapus catatan?',
      message: section === 'steps' ? 'Langkah dan riwayat penyelesaiannya akan dihapus.' : 'Catatan ini akan dihapus dari Langkah.',
      caption: 'Hapus',
      run: () => {
        const list = current.current[section];
        const position = list.findIndex(item => item.id === id);
        if (position < 0) return true;
        const item = list[position];
        if (!setSection(section, list.filter(entry => entry.id !== id))) return false;
        afterRemove?.();
        notify('Catatan dihapus.', () => {
          const latest = current.current[section];
          if (latest.some(entry => entry.id === id || (section === 'reviews' && entry.date === item.date))) {
            notify('Catatan tidak dipulihkan karena sudah ada entri untuk catatan tersebut.');
            return;
          }
          const restored = [...latest];
          restored.splice(position, 0, item);
          if (setSection(section, restored)) notify('Catatan dipulihkan.');
        });
        return true;
      }
    });
  }
  function edit(section, item = current.current[section] && !Array.isArray(current.current[section]) ? current.current[section] : {}) {
    const value = section === 'opening' ? current.current.opening : item;
    const config = editorConfig(section, value, date, {
      update, remove: (list, id) => remove(list, id, () => setDialog(null)), setSection
    });
    setDialog({ ...config, save: values => {
      const saved = config.save(values);
      if (saved !== false) notify('Perubahan tersimpan.');
      return saved;
    }});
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
  const primary = [0, 2, 3];
  const secondary = [1, 4, 5, 6];
  const menuButton = (index, onClick, className) => {
    const [label, Icon] = navigation[index];
    return <button className={className} key={label} aria-current={tab === index ? 'page' : undefined}
      onClick={onClick}><Icon size={19} aria-hidden="true"/><span>{label}</span></button>;
  };
  const accountActions = className => <>
    {isOwner && <a className={className} href="/akses"><ShieldCheck size={17}/>Kelola akses</a>}
    {account && <form action="/api/access?action=logout" method="post"><button className={className} type="submit"><LogOut size={17}/>Keluar</button></form>}
    <button className={className} onClick={() => setSection('dark', !state.dark)} aria-pressed={state.dark}>
      {state.dark ? <Sun size={17}/> : <Moon size={17}/>}Mode tampilan
    </button>
  </>;
  return <div className="layout" data-opening={opening || undefined}
    onClickCapture={() => { if (opening) finishOpening(); }}
    onKeyDownCapture={event => { if (opening && (event.key === 'Tab' || event.key === 'Escape')) finishOpening(); }}>
    {opening === 'full' && <Opening finish={finishOpening}/>}
    <aside className="sidebar">
      <button className="app-logo" onClick={() => selectTab(0)}><span data-opening-anchor><ArrowUpRight size={23}/></span>Langkah</button>
      <nav aria-label="Menu utama">
        {navigation.map((_, index) => menuButton(index, () => selectTab(index)))}
      </nav>
      <div className="sidebar-footer">{accountActions()}</div>
    </aside>
    <nav className="mobile-nav" aria-label="Menu utama">
      {primary.map(index => menuButton(index, () => selectTab(index)))}
      <button onClick={() => setMore(true)} aria-haspopup="dialog" aria-expanded={more}
        aria-current={secondary.includes(tab) ? 'page' : undefined}><Ellipsis size={20} aria-hidden="true"/>Lainnya</button>
    </nav>
    <main className="content">
      <header className="topbar"><span className="mobile-brand" data-opening-anchor aria-label="Langkah"><ArrowUpRight size={18}/></span><time dateTime={date}><CalendarDays size={17}/>{formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</time>
        <button className="button quiet" onClick={() => setDialog({ title: 'Cadangan data', backup: true })}><Download size={16}/>Cadangan data</button>
      </header>
      <div className="page-entry" key={tab} ref={pageRef}>
        <Page {...{ state, date, financial, goal, counts, edit, update, toggle, remove, setSection, opening }}/>
      </div>
    </main>
    {more && <Dialog close={() => setMore(false)} config={{
      title: 'Lainnya', sheet: true, content: dismiss => <div className="sheet-menu">
        {secondary.map(index => menuButton(index, () => dismiss(() => selectTab(index)), 'button quiet'))}
        <hr/>{accountActions('button quiet')}
      </div>
    }}/>}
    {dialog && <Dialog config={dialog.backup ? { ...dialog, content: <Backup {...{ state, replaceState, notify, ask }} close={() => setDialog(null)}/> } : dialog}
      close={() => setDialog(null)}/>}
    {confirmation && <Dialog config={{
      title: confirmation.title, caption: confirmation.caption, content: <p>{confirmation.message}</p>,
      confirm: true, danger: true, save: confirmation.run
    }} close={() => setConfirmation(null)}/>}
    <div className="toast-stack">{notices.map(item => <Toast key={item.id} message={item.message} undo={item.undo}
      onDismiss={() => setNotices(previous => previous.filter(notice => notice.id !== item.id))}/>)}</div>
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
