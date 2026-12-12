import { pinKey } from './profile-pin';
import { PinGate, useLocalPin } from './profile-pin-ui';
import { ProfileTour } from './profile-help';
import { ActiveReminder } from './profile-reminder-ui';
import { Avatar } from './profile-avatar';
import { AvatarEditor, ProfileNames } from './profile-ui';
import { applyProfileTheme, avatarKey, readAvatar, saveAvatar, nicknameFor } from './profile';
import { dueLoans } from './loan-payment-ui';
import { preserveMigration } from './loan-migration';
import { InstallApp, PwaUpdate } from './pwa';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, CalendarDays, ChartNoAxesCombined, Compass, Download, Flag, Flame, Footprints,
  Ellipsis, House, LogOut, NotebookPen, Settings, ShieldCheck, Upload, CircleDollarSign } from 'lucide-react';
import { activity, consecutive, finances, formatDate, initialState, isDone, plan, readBackup, sampleData, today, uid } from './model';
import { DreamsPage, FinancePage, LifePage, ReflectionPage, SimulationPage, StepsPage, TodayPage } from './pages';
import { editorConfig, quickStep } from './editors';
import { Dialog, Toast } from './ui';
import { Opening, useOpening } from './opening';
import { achievements, chooseTip, growth, nextTipDate, readUi, uiKey, writeUi } from './engagement';
import { openTransactionEditor } from './finance-ui';
import { AllocationFlow } from './finance-motion-ui';
import { allocationPath, completedGoals } from './finance-motion';
import { Celebration, FocusTimer, SettingsPage, Tunas } from './engagement-ui';
import './styles.css';
import './profile-theme.css';

const { account, owner } = document.body.dataset;
const isOwner = owner === 'true';
const storageKey = `langkah.v1.${account || 'preview'}`;
const preferenceKey = uiKey(account);
const initialPrefs = readUi(preferenceKey);
let legacyDark = false;
try { legacyDark = JSON.parse(localStorage.getItem(storageKey) ?? (isOwner ? localStorage.getItem('langkah.v1') : null))?.dark === true; } catch {}
applyProfileTheme(initialPrefs,legacyDark);
const navigation = [
  ['Hari ini', House, TodayPage], ['Impian', Flag, DreamsPage], ['Langkah', Footprints, StepsPage],
  ['Keuangan', CircleDollarSign, FinancePage], ['Simulasi', ChartNoAxesCombined, SimulationPage],
  ['Peta Hidup', Compass, LifePage], ['Refleksi', NotebookPen, ReflectionPage], ['Profil', Settings, SettingsPage]
];

function load() {
  try {
    const saved = localStorage.getItem(storageKey);
    const legacy = saved === null && isOwner ? localStorage.getItem('langkah.v1') : null;
    const raw = saved ?? legacy;
    if (raw === null) return { state: initialState() };
    const parsed = JSON.parse(raw);
    const state = readBackup(parsed);
    return { state, raw, v3: parsed.version === 3, migrate: legacy !== null || parsed.version !== state.version, legacySource: legacy !== null };
  } catch {
    return { state: initialState(), warning: 'Data lama tidak dapat dibaca. Pulihkan cadangan jika tersedia.' };
  }
}

function downloadFile(content, type, name) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadBackup(state) {
  downloadFile(JSON.stringify(state, null, 2), 'application/json', `langkah-${today()}.json`);
}

function Backup({ state, replaceState, close, notify, ask, onExport }) {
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
      data: withSample ? sampleData(today(), true) : initialState(),
      success: withSample ? 'Data contoh dimuat.' : 'Data dikosongkan.'
    });
  }
  return <>
    <p>Unduh cadangan JSON sebelum memindahkan, mengganti, atau mengosongkan data di browser ini.</p>
    <button className="button quiet" type="button" onClick={onExport}><Download size={16}/>Unduh JSON</button>
    <label className="field"><span><Upload size={16}/>Pulihkan dari JSON</span><input type="file" accept=".json,application/json" onChange={importFile}/></label>
    <div className="record-actions"><button className="button quiet" type="button" onClick={() => replace(true)}>Muat data contoh</button>
      <button className="button quiet" type="button" onClick={() => replace(false)}>Reset ke Data Kosong</button></div>
  </>;
}

function App() {
  const pinLock = useLocalPin(pinKey(account));
  const [profileAvatar,setProfileAvatar] = useState(() => {
    try { return readAvatar(localStorage,avatarKey(account)); } catch { return {avatar:null,invalid:true}; }
  });
  const [prefs, setUi] = useState(() => readUi(preferenceKey));
  const prefsRef = useRef(prefs);
  const [opening, finishOpening] = useOpening(prefs.quiet);
  const [interaction, setInteraction] = useState(null);
  const [reaction, setReaction] = useState(null);
  const [focus, setFocus] = useState(null);
  const focusRun = useRef(null);
  const tunasHintSeen = useRef(false);
  const audioContext = useRef(null);
  const [allocationFlow, setAllocationFlow] = useState(null);
  const [goalFlash, setGoalFlash] = useState(null);
  const previousGoals = useRef(null);
  const [celebration, setCelebration] = useState(false);
  const celebrated = useRef(new Set());
  const surprise = useRef(null);
  const [newlyUnlocked, setNewlyUnlocked] = useState([]);
  const previousBadges = useRef(null);
  const previousStreak = useRef(null);
  const endCelebration = useCallback(() => setCelebration(false), []);
  const closeTip = () => setInteraction(null);
  const [loaded] = useState(load);
  const migrationPending = useRef(loaded.migrate);
  const [state, setState] = useState(loaded.state);
  const current = useRef(state);
  const [tab, setTab] = useState(0);
  const [financeTab, setFinanceTab] = useState('Ringkasan');
  const [dialog, setDialog] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [tourOpen,setTourOpen]=useState(false);
  const [more, setMore] = useState(false);
  const [notices, setNotices] = useState(() => loaded.warning ? [{ id: uid(), message: loaded.warning }] : []);
  const [date, setDate] = useState(today);
  const pageRef = useRef(null);
  const moveFocus = useRef(false);

  function setPrefs(patch) {
    const next = { ...prefsRef.current, ...patch };
    prefsRef.current = next;
    setUi(next);
    if(!writeUi(preferenceKey, next)) notify('Preferensi berlaku selama sesi ini. Ruang penyimpanan tidak tersedia.');
  }

  function updateAvatar(value) {
    try {
      value = {...value,updatedAt:new Date().toISOString()};
      if (saveAvatar(localStorage,avatarKey(account),value)) {
        setProfileAvatar({avatar:value,invalid:false});
        return true;
      }
    } catch {}
    notify('Avatar belum tersimpan. Coba kosongkan ruang perangkat.');
    return false;
  }
  function openAvatar() {
    setDialog({title:'Ganti foto atau avatar',sheet:true,dialogKey:uid(),
      content:dismiss => <AvatarEditor current={profileAvatar.avatar} name={prefs.displayName} save={updateAvatar} dismiss={dismiss}/>});
  }
  useEffect(()=>{
    if (!account || opening || prefsRef.current.profileIntroSeen || prefsRef.current.displayName || location.search) return;
    setPrefs({profileIntroSeen:true});
    setDialog(currentDialog => currentDialog || {title:'Mau dipanggil apa?',sheet:true,dialogKey:uid(),
      content:dismiss => <div className="profile-fields"><p>Kamu bisa mengubahnya kapan saja di Profil.</p>
        <ProfileNames prefs={prefsRef.current} intro save={values=>{setPrefs(values);dismiss(()=>openAvatar());}}/>
        <button type="button" className="button quiet" onClick={()=>dismiss()}>Lewati</button></div>});
  },[opening]);

  useEffect(() => {
    function sync(event) {
      if (event.key !== preferenceKey) return;
      const next = readUi(preferenceKey);
      prefsRef.current = next;
      setUi(next);
    }
    function visible() { document.documentElement.classList.toggle('document-hidden', document.hidden); }
    window.addEventListener('storage', sync);
    document.addEventListener('visibilitychange', visible);
    visible();
    return () => {
      window.removeEventListener('storage', sync);
      document.removeEventListener('visibilitychange', visible);
      audioContext.current?.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('quiet-motion', prefs.quiet);
    if (prefs.quiet) endCelebration();
  }, [prefs.quiet, endCelebration]);

  useEffect(() => {
    if (opening === 'full') setPrefs({ lastIntro: today() });
  }, [opening]);

  useEffect(() => {
    if (!reaction) return;
    const timer = setTimeout(() => setReaction(null), 4000);
    return () => clearTimeout(timer);
  }, [reaction]);

  useEffect(() => {
    if (loaded.migrate) {
      try {
        preserveMigration(localStorage, storageKey, loaded);
        localStorage.setItem(storageKey, JSON.stringify(loaded.state));
        migrationPending.current = false;
      } catch { notify('Migrasi data belum tersimpan. Unduh cadangan jika ruang browser penuh.', undefined, () => downloadBackup(loaded.state)); }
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
    const query = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => applyProfileTheme(prefs,state.dark);
    apply();
    query.addEventListener('change',apply);
    return () => query.removeEventListener('change',apply);
  }, [state.dark,prefs.theme,prefs.appearance]);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    const heading = pageRef.current.querySelector('h1');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: true });
  }, [tab]);

  function notify(message, undo, backup) {
    setNotices(previous => [...previous.filter(item => item.undo), { id: uid(), message, undo, backup }]);
  }
  function selectTab(index) {
    if (index !== tab) {
      closeTip();
      moveFocus.current = true;
      setTab(index);
    }
    window.scrollTo(0, 0);
  }
  function commit(next) {
    try {
      if (migrationPending.current) preserveMigration(localStorage, storageKey, loaded);
      localStorage.setItem(storageKey, JSON.stringify(next));
      migrationPending.current = false;
    }
    catch {
      setStorageBlocked(true);
      notify(storageError, undefined, () => downloadBackup(current.current));
      return false;
    }
    setStorageBlocked(false);
    current.current = next;
    setState(next);
    return true;
  }
  function replaceState(next) {
    if (!commit(next)) return false;
    previousGoals.current = null;
    previousBadges.current = null;
    setAllocationFlow(null);
    setGoalFlash(null);
    setNotices([]);
    return true;
  }
  function commitFinance(finance) {
    try {
      return commit(readBackup({ ...current.current, finance }));
    } catch (error) {
      notify(error.message);
      return false;
    }
  }
  function sectionItems(section) {
    return section === 'transactions' ? current.current.finance.transactions : current.current[section];
  }
  function setSection(section, value) {
    if (section === 'transactions') return commitFinance({ ...current.current.finance, transactions: value });
    return commit({ ...current.current, [section]: value });
  }
  function update(section, item) {
    const list = sectionItems(section);
    if (section === 'reviews' && list.some(old => old.date === item.date && old.id !== item.id)) {
      throw new Error('Review untuk minggu ini sudah ada. Edit review yang tersimpan.');
    }
    const next = item.id && list.some(old => old.id === item.id)
      ? list.map(old => old.id === item.id ? item : old)
      : [...list, { ...item, id: uid() }];
    return setSection(section, next);
  }
  function addQuickStep(name) {
    if (!name.trim()) return false;
    if (!update('steps', quickStep(name))) return false;
    notify('Langkah ditambahkan.');
    return true;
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
        const list = sectionItems(section);
        const position = list.findIndex(item => item.id === id);
        if (position < 0) return true;
        const item = list[position];
        if (!setSection(section, list.filter(entry => entry.id !== id))) return false;
        afterRemove?.();
        notify('Catatan dihapus.', () => {
          const latest = sectionItems(section);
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
    const config = editorConfig(section, item, date, {
      update, remove: (list, id) => remove(list, id, () => setDialog(null)), setSection
    });
    setDialog({ ...config, save: values => {
      const saved = config.save(values);
      if (saved !== false) notify('Perubahan tersimpan.');
      return saved;
    }});
  }
  function vibrate() {
    if (prefsRef.current.vibration && !document.hidden) navigator.vibrate?.(10);
  }
  function celebrate(kind) {
    if (prefsRef.current.quiet || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const key = `${preferenceKey}.celebrated.${kind}`;
    if (celebrated.current.has(kind)) return;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch { /* The in-memory limiter still applies. */ }
    celebrated.current.add(kind);
    setCelebration(true);
  }
  function respond(kind, message) {
    setReaction({ kind, message, id: uid() });
  }
  function markDone(step, day) {
    if (!update('steps', { ...step, done: [...step.done, day] })) return false;
    respond('step', 'Satu langkah selesai!');
    vibrate();
    return true;
  }
  function toggle(step) {
    const day = today();
    const latest = current.current.steps.find(item => item.id === step.id);
    if (!latest) return;
    if (latest.date && latest.date > day) {
      notify('Langkah ini belum masuk tanggal mulai.');
      return;
    }
    if (isDone(latest, day)) {
      update('steps', { ...latest, done: latest.done.filter(value => latest.repeat !== 'once' && value !== day) });
      return;
    }
    markDone(latest, day);
  }

  function startFocus(step) {
    if (step.date && step.date > today()) {
      notify('Langkah ini belum masuk tanggal mulai.');
      return;
    }
    const token = uid();
    focusRun.current = token;
    setFocus({ step, token });
    if (prefsRef.current.sound && window.AudioContext) {
      try {
        audioContext.current ||= new AudioContext();
        audioContext.current.resume().catch(() => {});
      } catch { /* The timer is usable without sound. */ }
    }
  }
  function playFocusSound() {
    const audio = audioContext.current;
    if (!prefsRef.current.sound || audio?.state !== 'running' || document.hidden) return;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    const start = audio.currentTime;
    tone.type = 'sine';
    tone.frequency.setValueAtTime(520, start);
    tone.frequency.setValueAtTime(660, start + .09);
    volume.gain.setValueAtTime(.045, start);
    volume.gain.exponentialRampToValueAtTime(.001, start + .25);
    tone.connect(volume);
    volume.connect(audio.destination);
    tone.start(start);
    tone.stop(start + .25);
  }
  function finishFocus(session) {
    if (focusRun.current !== session.token) return;
    focusRun.current = null;
    const step = current.current.steps.find(item => item.id === session.step.id);
    const day = today();
    if (!step || (step.date && step.date > day)) {
      notify('Sesi fokus selesai. Langkah sudah tidak tersedia untuk hari ini.');
      return;
    }
    if (!isDone(step, day) && !markDone(step, day)) return;
    playFocusSound();
    celebrate('focus');
    notify('Fokus dua menit selesai.');
  }

  const financial = useMemo(() => finances(state, date), [state.finance, date]);
  const counts = useMemo(() => activity(state.steps), [state.steps]);
  const goal = plan(state.profile, financial.mainGoalBalance, financial.mainAllocationThisMonth, date);
  const streak = consecutive(counts, date);
  const { badges, bestStreak } = useMemo(() => achievements(state, date, financial.mainGoalBalance, counts, financial.months),
    [date, state.reviews, state.profile.target, state.profile.next, financial.mainGoalBalance, financial.months, counts]);
  const stage = growth(bestStreak, financial.mainGoalBalance, state.profile.target);
  const badgeSignature = badges.filter(badge => badge.unlocked).map(badge => badge.id).join(',');
  useEffect(() => {
    const unlocked = badgeSignature ? badgeSignature.split(',') : [];
    const previous = previousBadges.current;
    previousBadges.current = unlocked;
    if (!previous) return;
    const fresh = unlocked.filter(id => !previous.includes(id));
    setNewlyUnlocked(existing => [...new Set([...existing.filter(id => unlocked.includes(id)), ...fresh])]);
    if (fresh.some(id => id.startsWith('milestone-'))) {
      respond('milestone', 'Milestone impian tercapai!');
      celebrate('milestone');
    }
  }, [badgeSignature]);
  const reached = useMemo(() => completedGoals(state, financial.goals), [state.finance.goals, state.profile, financial.goals]);
  useEffect(() => {
    const wasComplete = previousGoals.current;
    previousGoals.current = new Set(reached.map(item => item.id));
    if (!wasComplete) return;
    const fresh = reached.filter(item => !item.archived && !wasComplete.has(item.id));
    if (!fresh.length) return;
    const item = fresh[0];
    setGoalFlash({ id: item.id, sequence: uid() });
    const message = fresh.length === 1 ? `Tujuan ${item.name} tercapai!` : `${fresh.length} tujuan tercapai!`;
    notify(message);
    respond('milestone', message);
    celebrate('milestone');
  }, [reached]);
  useEffect(() => {
    if (!goalFlash) return;
    const timer = setTimeout(() => setGoalFlash(null), 1300);
    return () => clearTimeout(timer);
  }, [goalFlash]);
  useEffect(() => {
    if (!allocationFlow) return;
    const timer = setTimeout(() => setAllocationFlow(null), 5500);
    return () => clearTimeout(timer);
  }, [allocationFlow]);
  useEffect(() => {
    const previous = previousStreak.current;
    previousStreak.current = { date, streak };
    if (!streak && ((previous?.streak > 0 && previous.date !== date) || (!previous && bestStreak > 0))) {
      respond('encourage', 'Kamu bisa mulai lagi dari satu langkah kecil.');
    }
  }, [date, streak, bestStreak]);

  function openTip(anchor, another = false) {
    const latest = readUi(preferenceKey, prefsRef.current);
    if (surprise.current === null) surprise.current = Math.random() < 1 / 7;
    const special = !another && surprise.current;
    surprise.current = false;
    const seenTips = { ...latest.seenTips, ...prefsRef.current.seenTips };
    const tip = chooseTip({ seen: seenTips, date, hour: new Date().getHours(), streak, financial, loanDue: dueLoans(current.current.finance,date).length > 0, surprise: special });
    if (tip) setPrefs({ seenTips: { ...seenTips, [tip.id]: date } });
    const nickname = nicknameFor(prefsRef.current);
    setInteraction({ anchor, tip:tip && special && nickname ? {...tip,text:`Semangat, ${nickname}! ${tip.text}`} : tip });
  }
  function saveTip(tip) {
    edit('lessons', { name: tip.category === 'surprise' ? 'Kejutan dari Tunas' : 'Tip dari Tunas', detail: tip.text, date });
  }
  const tunas = { stage, interaction, openTip, saveTip, closeTip, reaction, hintSeen: tunasHintSeen, tipDate: nextTipDate(prefs.seenTips, date) };
  const storageError = 'Perubahan belum tersimpan. Penyimpanan browser tidak tersedia atau penuh.';
  const storageFeedback = storageBlocked && <div role="alert"><p>{storageError}</p>
    <button type="button" className="button quiet" onClick={() => downloadBackup(current.current)}>Unduh cadangan</button></div>;
  const openBackup = () => setDialog({ title: 'Cadangan data', backup: true });
  const acknowledgeBadge = id => setNewlyUnlocked(existing => existing.filter(value => value !== id));
  function updateFinance(apply, message, walletId, reversible = false) {
    const previous = current.current.finance;
    const next = apply(previous);
    if (!commit(readBackup({ ...current.current, finance: next }))) return false;
    if (walletId) setPrefs({ lastWalletId: walletId });
    if (message) notify(message, reversible ? () => {
      if (current.current.finance !== next) {
        notify('Perubahan tidak bisa diurungkan karena data keuangan sudah berubah.');
        return;
      }
      if (commitFinance(previous)) notify('Perubahan diurungkan.');
    } : undefined);
    return true;
  }
  const financeWorkspace = {
    lastWalletId: prefs.lastWalletId,
    loanFeedback: closed => {
      vibrate();
      if (closed) {
        respond('milestone', 'Satu pinjaman sudah lunas!');
        celebrate('loan-paid');
      }
    },
    form: config => setDialog({ ...config, mobileSheet: true, dialogKey: uid() }),
    detail: (title, content) => setDialog({ title, content, sheet: true, dialogKey: uid() }),
    confirm: ask,
    notify,
    change: updateFinance,
    changeState: (apply, message) => {
      if (!commit(readBackup(apply(current.current)))) return false;
      notify(message);
      return true;
    },
    immediate: (apply, message) => {
      try { updateFinance(apply, message); } catch (error) { notify(error.message); }
    },
    removeTransaction: id => remove('transactions', id),
    showAllocation: id => {
      const event = allocationPath(current.current, id, today());
      if (event) setAllocationFlow(event);
    }
  };
  const recordTransaction = (entry, draft) => openTransactionEditor(financeWorkspace,
    current.current, today(), prefsRef.current.lastWalletId, entry, draft);
  useEffect(() => {
    const url = new URL(location.href);
    let action = url.searchParams.get('aksi');
    try { action ||= sessionStorage.getItem('langkah.pending-action'); sessionStorage.removeItem('langkah.pending-action'); } catch {}
    if (!['tambah-langkah', 'catat-transaksi'].includes(action)) return;
    if (action === 'tambah-langkah') { setTab(2); edit('steps'); }
    else { setTab(3); setFinanceTab('Transaksi'); recordTransaction(); }
    url.searchParams.delete('aksi');
    history.replaceState(history.state, '', url);
  }, []);
  function openReminder(id) {
    if (id === 'transaction') { selectTab(3); recordTransaction(); }
    else if (id === 'step') selectTab(2);
    else if (id === 'review') selectTab(6);
    else if (id === 'backup') { selectTab(7); openBackup(); }
  }
  useEffect(()=>{
    const url = new URL(location.href);
    const reminder = url.searchParams.get('pengingat');
    if (['step','review','backup'].includes(reminder)) {
      url.searchParams.delete('pengingat');
      history.replaceState(history.state,'',url);
      openReminder(reminder);
    }
    const open = event => { if (['transaction','step','review','backup'].includes(event.data?.langkahReminder)) openReminder(event.data.langkahReminder); };
    navigator.serviceWorker?.addEventListener('message',open);
    return ()=>navigator.serviceWorker?.removeEventListener('message',open);
  },[]);
  function exportProfileBackup() {
    downloadBackup(current.current);
    setPrefs({lastBackupDate:today()});
  }
  const recordAllocation = destination => openTransactionEditor(financeWorkspace,
    current.current, today(), prefsRef.current.lastWalletId, undefined, { type: 'allocation', destination });
  const goPage = label => selectTab(navigation.findIndex(([name]) => name === label));
  const showWealth = () => { setFinanceTab('Tujuan & Aset'); goPage('Keuangan'); };
  const Page = navigation[tab][2];
  const primary = [0, 2, 3];
  const secondary = [1, 4, 5, 6, 7];
  const menuButton = (index, onClick, className) => {
    const [label, Icon] = navigation[index];
    return <button className={className} key={label} aria-current={tab === index ? 'page' : undefined}
      onClick={onClick}><Icon size={19} aria-hidden="true"/><span>{label}</span></button>;
  };
  const accountActions = className => <>
    {isOwner && <a className={className} href="/akses"><ShieldCheck size={17}/>Kelola akses</a>}
    {account && <form action="/api/access?action=logout" method="post"><button className={className} type="submit"><LogOut size={17}/>Keluar</button></form>}
  </>;
  if (pinLock.locked) return <PinGate lock={pinLock} email={account}/>;
  return <div className="layout" data-opening={opening || undefined}
    onClickCapture={() => { if (opening) finishOpening(); }}
    onKeyDownCapture={event => { if (opening && (event.key === 'Tab' || event.key === 'Escape')) finishOpening(); }}>
    {opening === 'full' && <Opening finish={finishOpening}/>}
    {celebration && !prefs.quiet && <Celebration finish={endCelebration}/>}
    <aside className="sidebar">
      <button className="app-logo" onClick={() => selectTab(0)}><span data-opening-anchor><ArrowUpRight size={23}/></span>Langkah</button>
      <nav aria-label="Menu utama">
        {navigation.map((_, index) => menuButton(index, () => selectTab(index)))}
      </nav>
      <div className="sidebar-footer">
        <button className="button quiet profile-chip" aria-label="Buka Profil" onClick={()=>selectTab(7)}>
          <Avatar avatar={profileAvatar.avatar} name={prefs.displayName}/><span>{prefs.displayName || 'Profil'}</span>
        </button>
        <div className="sidebar-streak"><Tunas variant="sidebar" {...tunas}/>
          <div><strong><Flame size={15} aria-hidden="true"/>{streak} hari</strong><small>Streak aktif</small></div>
        </div>
        {accountActions()}
      </div>
    </aside>
    <nav className="mobile-nav" aria-label="Menu utama">
      {primary.map(index => menuButton(index, () => selectTab(index)))}
      <button onClick={() => setMore(true)} aria-haspopup="dialog" aria-expanded={more}
        aria-current={secondary.includes(tab) ? 'page' : undefined}><Ellipsis size={20} aria-hidden="true"/>Lainnya</button>
    </nav>
    <main className="content">
      <header className="topbar"><span className="mobile-brand" data-opening-anchor aria-label="Langkah"><ArrowUpRight size={18}/></span><time dateTime={date}><CalendarDays size={17}/>{formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</time>
        <Tunas variant="header" {...tunas}/>
        <button className="button quiet profile-chip profile-chip-mobile" aria-label="Buka Profil" onClick={()=>selectTab(7)}>
          <Avatar avatar={profileAvatar.avatar} name={prefs.displayName} size={32}/>
        </button>
      </header>
      <div className="page-entry" key={tab} ref={pageRef}>
        <ActiveReminder {...{prefs,setPrefs,state}} open={openReminder} visible={tab===0 || tab===3}/>
        <Page {...{ state, date, financial, goal, counts, edit, update, toggle, remove, setSection, opening, tunas, badges, newlyUnlocked, acknowledgeBadge, startFocus, prefs, setPrefs, openBackup, notify, addQuickStep, recordTransaction, financeWorkspace, recordAllocation, goPage, showWealth, financeTab, setFinanceTab, goalFlash }}
          downloadCsv={(content, name) => downloadFile(content, 'text/csv;charset=utf-8', name)}
          exportBackup={exportProfileBackup} startTour={()=>setTourOpen(true)}
          pinLock={pinLock} ask={ask} streak={streak} avatar={profileAvatar.avatar} avatarInvalid={profileAvatar.invalid} {...{openAvatar,updateAvatar}}
          profileAccount={{email:account,owner:isOwner}}
          accountControls={account || isOwner ? accountActions('button quiet') : null}/>
      </div>
    </main>
    {tourOpen && <ProfileTour navigate={(index,kind)=>{if(kind)setFinanceTab(kind);selectTab(index);}} close={()=>{
      setTourOpen(false);selectTab(7);requestAnimationFrame(()=>document.querySelector('.profile-tour-launch')?.focus());
    }}/>}
    {more && <Dialog close={() => setMore(false)} config={{
      title: 'Lainnya', sheet: true, content: dismiss => <div className="sheet-menu">
        {secondary.map(index => menuButton(index, () => dismiss(() => selectTab(index)), 'button quiet'))}
        <hr/>{accountActions('button quiet')}
      </div>
    }}/>}
    {focus && <Dialog config={{
      title: 'Fokus dua menit', sheet: true, beforeClose: () => { focusRun.current = null; },
      content: dismiss => <FocusTimer name={focus.step.name} onComplete={() => finishFocus(focus)} close={() => dismiss()}/>
    }} close={() => { focusRun.current = null; setFocus(null); }}/>}
    {dialog && <Dialog key={dialog.dialogKey} config={dialog.backup ? { ...dialog, content: <Backup {...{ state, replaceState, notify, ask }} onExport={exportProfileBackup} close={() => setDialog(null)}/> } : dialog}
      feedback={confirmation ? null : storageFeedback} close={() => { setStorageBlocked(false); setDialog(null); }}/>}
    {confirmation && <Dialog config={{
      title: confirmation.title, caption: confirmation.caption, content: <p>{confirmation.message}</p>,
      confirm: true, danger: true, save: confirmation.run
    }} feedback={storageFeedback} close={() => { setStorageBlocked(false); setConfirmation(null); }}/>}
    <AllocationFlow flow={allocationFlow}/>
    <PwaUpdate/><InstallApp prefs={prefs} setPrefs={setPrefs} banner/>
    <div className="toast-stack">{notices.map(item => <Toast key={item.id} message={item.message} undo={item.undo} backup={item.backup}
      onDismiss={() => setNotices(previous => previous.filter(notice => notice.id !== item.id))}/>)}</div>
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
