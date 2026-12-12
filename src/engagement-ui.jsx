import { PinSettings } from './profile-pin-ui';
import { ProfileHelp } from './profile-help';
import { ReminderSettings } from './profile-reminder-ui';
import { ProfileIdentity, ProfileTheme } from './profile-ui';
import { IconBadge } from './icons';
import { useEffect, useId, useRef, useState } from 'react';
import { Award, BookmarkPlus, Download, Flame, Leaf, Pause, Play, Target, Trophy, X } from 'lucide-react';
import { formatDate, money } from './model';
import { Card, Field, Heading } from './ui';

const forms = ['Tunas', 'Dua daun', 'Semak kecil', 'Pohon muda'];

export function TunasArt({ stage, happy }) {
  return <svg viewBox="0 0 90 90" aria-hidden="true">
    <ellipse cx="45" cy="78" rx="23" ry="4" fill="#102d20" opacity=".25"/>
    <path d="M45 76c-2-18 1-36 4-52" stroke="var(--tunas-stroke,#294e32)" strokeWidth={stage === 3 ? 8 : 5} fill="none" strokeLinecap="round"/>
    {stage >= 2 && <path d="M21 60C9 55 9 43 17 37c-3-10 7-20 17-18 4-10 22-12 27-3 13-1 18 8 16 17 10 5 11 17 2 23-11 9-41 12-58 4Z" fill={stage === 3 ? 'var(--tunas-leaf,#a8cc60)' : 'var(--tunas-leaf,#b8db6f)'} stroke="var(--tunas-stroke,#294e32)" strokeWidth="2.5"/>}
    {stage < 2 && <path d="M45 49C26 49 24 32 22 26c16 0 27 8 23 23Z" fill="var(--tunas-leaf,#a8cc60)" stroke="var(--tunas-stroke,#294e32)" strokeWidth="2.5"/>}
    <path d={stage >= 2 ? 'M47 44c1-14 9-19 23-19-1 10-9 18-23 19Z' : 'M45 49c-2-15 5-27 21-31 1 15-6 27-21 31Z'}
      fill="var(--lime)" stroke="var(--tunas-stroke,#294e32)" strokeWidth="2.5" strokeLinejoin="round"/>
    {stage === 0 && <path d="M22 26c8 4 16 9 22 20" stroke="var(--tunas-stroke,#294e32)" strokeWidth="1.5" fill="none"/>}
    {stage >= 1 && <path d="M43 56c-10-1-15-8-17-16 11 0 16 5 17 16Z" fill="var(--tunas-shoot,#e6f59d)" stroke="var(--tunas-stroke,#294e32)" strokeWidth="2"/>}
    <path d="M30 68c0-8 7-13 16-13 9 0 16 5 16 13 0 6-7 10-16 10-9 0-16-4-16-10Z" fill="var(--lime)" stroke="var(--tunas-stroke,#294e32)" strokeWidth="2"/>
    <g className="tunas-eyes" fill="var(--lime-text)"><circle cx="40" cy="66" r="1.8"/><circle cx="52" cy="66" r="1.8"/></g>
    <path d={happy ? 'M41 70q5 8 10 0Z' : 'M42 70q4 4 8 0'} fill={happy ? 'var(--tunas-stroke,#294e32)' : 'none'} stroke="var(--tunas-stroke,#294e32)" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>;
}

export function Tunas({ variant, stage, interaction, openTip, saveTip, closeTip, reaction, tipDate, hintSeen }) {
  const [bounce, setBounce] = useState(0);
  const id = useId();
  const button = useRef(null);
  const opened = interaction?.anchor === variant;
  const tip = opened ? interaction.tip : null;
  const hero = variant === 'hero';
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!hero || hintSeen.current || interaction) return;
    const show = setTimeout(() => {
      hintSeen.current = true;
      setHint(true);
    }, 2800);
    return () => clearTimeout(show);
  }, [hero, hintSeen, interaction]);
  useEffect(() => {
    if (!hint) return;
    const hide = setTimeout(() => setHint(false), 4200);
    return () => clearTimeout(hide);
  }, [hint]);
  const happy = opened || reaction?.kind === 'step' || reaction?.kind === 'milestone';
  return <div className={`tunas tunas-${variant}`} onKeyDown={event => {
    if (opened && event.key === 'Escape') { closeTip(); button.current?.focus(); }
  }}>
    <button ref={button} className="tunas-button" aria-label={`Tip Tunas, ${forms[stage]}`} aria-expanded={opened}
      aria-controls={opened ? id : undefined} onClick={() => {
        hintSeen.current = true;
        setHint(false);
        setBounce(value => value + 1);
        if (opened) closeTip(); else openTip(variant);
      }}>
      <span key={`${bounce}:${hero ? reaction?.id || '' : ''}`} className="tunas-body"
        data-tunas-react={bounce || (hero && reaction) ? '' : undefined}>
        <TunasArt stage={stage} happy={happy}/>
      </span>
    </button>
    {hero && hint && !interaction && !reaction && <span className="tunas-hint" aria-hidden="true">Ketuk Tunas untuk membaca tip</span>}
    {hero && reaction && <span className="tunas-reaction" role="status">{reaction.message}</span>}
    {opened && <section id={id} className="tunas-tip" aria-label="Tip Tunas">
      <div className="tunas-tip-title"><strong>{tip?.category === 'surprise' ? 'Kejutan Tunas' : 'Tip dari Tunas'}</strong>
        <button type="button" className="button quiet icon-button" aria-label="Tutup tip" onClick={() => { closeTip(); button.current?.focus(); }}><X size={17}/></button></div>
      <p aria-live="polite">{tip?.text || (tipDate ? `Tip berikutnya tersedia mulai ${formatDate(tipDate)}.` : 'Belum ada tip yang tersedia.')}</p>
      <div className="tunas-tip-actions">
        <button className="button quiet" onClick={() => openTip(variant, true)} disabled={!tip}>Tip lain</button>
        {tip && <button className="button primary" onClick={() => { closeTip(); saveTip(tip); }}><BookmarkPlus size={16}/>Simpan ke Pelajaran</button>}
      </div>
    </section>}
  </div>;
}

const badgeIcons = { streak: Flame, milestone: Target, saving: Trophy, steps: Leaf, reviews: Award };

export function Badges({ badges, newlyUnlocked, acknowledgeBadge }) {
  const unlocked = badges.filter(badge => badge.unlocked).length;
  return <Card className="badges-card">
    <div className="card-heading"><h2 className="themed-heading"><IconBadge name="Medal" tone="goal" size={16}/>Pencapaian</h2><span className="tag">{unlocked} dari {badges.length}</span></div>
    <ul className="badges-grid">{badges.map(badge => {
      const Icon = badgeIcons[badge.kind];
      return <li key={badge.id} className="badge-item" data-unlocked={badge.unlocked}
        data-newly-unlocked={newlyUnlocked.includes(badge.id) ? '' : undefined} onAnimationEnd={() => acknowledgeBadge(badge.id)}>
        <Icon size={19} aria-hidden="true"/><strong>{badge.title}</strong>
        {badge.amount !== undefined && <small>{money(badge.amount)}</small>}
        <small>{badge.unlocked ? 'Terbuka' : 'Belum tercapai'}</small>
      </li>;
    })}</ul>
  </Card>;
}

export function FocusTimer({ name, onComplete, close, duration = 120_000 }) {
  const [running, setRunning] = useState(true);
  const [remaining, setRemaining] = useState(duration);
  const [finished, setFinished] = useState(false);
  const deadline = useRef(Date.now() + duration);
  const remainingRef = useRef(duration);
  const complete = useRef(onComplete);
  complete.current = onComplete;
  useEffect(() => {
    if (!running || finished) return;
    function tick() {
      const now = Math.max(0, deadline.current - Date.now());
      remainingRef.current = now;
      setRemaining(now);
      if (now === 0) {
        clearInterval(interval);
        setFinished(true);
        setRunning(false);
        complete.current();
      }
    }
    const interval = setInterval(tick, 100);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(interval); document.removeEventListener('visibilitychange', tick); };
  }, [running, finished]);
  const seconds = Math.ceil(remaining / 1000);
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  function toggle() {
    if (running) {
      remainingRef.current = Math.max(0, deadline.current - Date.now());
      setRemaining(remainingRef.current);
    } else {
      deadline.current = Date.now() + remainingRef.current;
    }
    setRunning(!running);
  }
  return <div className="focus-timer">
    <p>{name}</p>
    <div className="focus-clock" role="timer" aria-label="Waktu tersisa">
      <svg viewBox="0 0 108 108" aria-hidden="true">
        <circle className="focus-track" cx="54" cy="54" r="46"/>
        <circle className="focus-fill" cx="54" cy="54" r="46" pathLength="100"
          strokeDasharray={`${remaining / duration * 100} 100`} transform="rotate(-90 54 54)"/>
      </svg>
      <strong>{finished ? 'Selesai' : time}</strong>
    </div>
    <div className="record-actions">
      {!finished && <button className="button primary" type="button" onClick={toggle}>{running ? <Pause size={16}/> : <Play size={16}/>}
        {running ? 'Jeda' : 'Lanjutkan'}</button>}
      <button className="button quiet" type="button" onClick={close}>{finished ? 'Tutup' : 'Batalkan fokus'}</button>
    </div>
  </div>;
}

export function SettingsPage({ state, date, prefs, setPrefs, setSection, openBackup, notify, accountControls, ...profileProps }) {
  const settingRows = [
    ['quiet', 'Mode tenang', 'Kurangi gerakan dan matikan animasi diam serta perayaan.'],
    ['vibration', 'Getar', 'Getaran singkat saat langkah diselesaikan, jika perangkat mendukung.'],
    ['sound', 'Suara', 'Bunyi singkat saat sesi fokus yang kamu mulai selesai.']
  ];
  return <div className="page-stack">
    <Heading title="Profil" icon="Contact"/>
    <ProfileIdentity {...{prefs,setPrefs,notify}} {...profileProps}/>
    <ProfileTheme {...{prefs,setPrefs,state,setSection,notify}}/>
    <ReminderSettings {...{prefs,setPrefs,notify}}/>
    <Card><h2 className="themed-heading"><IconBadge name="Palette" tone="info" size={16}/>Tampilan dan interaksi</h2>
      {settingRows.map(([key, label, detail]) => <label className="setting-row" key={key}>
        <span><strong>{label}</strong><small>{detail}</small></span>
        <input type="checkbox" checked={prefs[key]} onChange={event => setPrefs({ [key]: event.target.checked })}/>
      </label>)}
    </Card>
    <Card><h2 className="themed-heading"><IconBadge name="Contact" tone="income" size={16}/>Preferensi</h2><form onSubmit={event => {
      event.preventDefault();
      const birth = new FormData(event.currentTarget).get('birth');
      if (setSection('profile', { ...state.profile, birth })) notify('Tanggal lahir disimpan.');
    }}>
      <Field key={state.profile.birth} label="Tanggal lahir" name="birth" type="date" defaultValue={state.profile.birth} max={date}/>
      <button className="button quiet settings-save" type="submit">Simpan tanggal lahir</button>
      <p>Mata uang · Rupiah (IDR)</p><small>{state.finance.wallets.length ? 'Nominal dompet tercatat dalam rupiah.' : 'Langkah mencatat nominal dalam rupiah.'}</small>
      <p>Bahasa · Indonesia <span className="tag">Bahasa lain segera</span></p>
    </form></Card>
    <PinSettings lock={profileProps.pinLock} ask={profileProps.ask} notify={notify}/>
    <ProfileHelp {...{prefs,setPrefs}} startTour={profileProps.startTour}/>
    <Card><h2 className="themed-heading"><IconBadge name="DatabaseBackup" tone="asset" size={16}/>Data Langkah</h2><p className="muted">Ekspor atau pulihkan cadangan, muat data contoh, atau kosongkan data.</p>
      <button className="button quiet settings-save" onClick={openBackup}><Download size={16}/>Cadangan data</button></Card>
    {accountControls && <Card><h2 className="themed-heading"><IconBadge name="KeyRound" tone="wallet" size={16}/>Akun</h2><div className="settings-account">{accountControls}</div></Card>}
  </div>;
}

export function Celebration({ finish }) {
  const canvas = useRef(null);
  useEffect(() => {
    const node = canvas.current;
    const context = node.getContext('2d');
    if (!context) return finish();
    const width = window.innerWidth, height = window.innerHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    node.width = width * scale;
    node.height = height * scale;
    context.scale(scale, scale);
    const tokens = getComputedStyle(document.documentElement);
    const palette = ['--lime','--progress','--icon-asset','--icon-goal'].map(token=>tokens.getPropertyValue(token).trim());
    const bits = Array.from({ length: 32 }, (_, index) => ({
      x: (Math.random() - .5) * Math.min(330, width), y: Math.random() * -185 - 35,
      spin: (Math.random() - .5) * 7, color: palette[index % palette.length]
    }));
    const start = performance.now();
    let frame;
    function draw(now) {
      const t = (now - start) / 1000;
      if (t >= 1 || document.hidden) { finish(); return; }
      context.clearRect(0, 0, width, height);
      for (const bit of bits) {
        context.save();
        context.globalAlpha = Math.max(0, 1 - t);
        context.translate(width / 2 + bit.x * t, height * .44 + bit.y * t + 130 * t * t);
        context.rotate(bit.spin * t);
        context.fillStyle = bit.color;
        context.fillRect(-2, -3, 4, 6);
        context.restore();
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [finish]);
  return <canvas className="celebration" ref={canvas} aria-hidden="true"/>;
}
