import { useEffect, useRef, useState } from 'react';
import { Card, Field } from './ui';
import { IconBadge } from './icons';
import { checkPin, createPin, failedPin, pinIdleMs, readPin, validPin } from './profile-pin';

const caveat='PIN hanya membantu mencegah intip biasa. PIN tidak mengenkripsi data. Login Google tetap menjadi pengaman utama.';
export function useLocalPin(storageKey) {
  const [record,setRecord]=useState(()=>{try{return readPin(localStorage,storageKey);}catch{return null;}});
  const [locked,setLocked]=useState(Boolean(record));
  const seen=useRef(Date.now());
  function persist(next) {
    if(next)localStorage.setItem(storageKey,JSON.stringify(next));
    else localStorage.removeItem(storageKey);
    setRecord(next);
  }
  function change(next){persist(next);seen.current=Date.now();setLocked(false);}
  useEffect(()=>{
    function sync(event){
      if(event.key!==storageKey)return;
      const latest=readPin(localStorage,storageKey);
      if(latest?.hash!==record?.hash)setLocked(Boolean(latest));
      setRecord(latest);
    }
    window.addEventListener('storage',sync);
    return()=>window.removeEventListener('storage',sync);
  },[storageKey,record]);
  useEffect(()=>{
    if(!record||locked)return;
    let timer;
    function lock(){clearTimeout(timer);setLocked(true);}
    function activity(){
      if(Date.now()-seen.current>=pinIdleMs){lock();return;}
      seen.current=Date.now();clearTimeout(timer);timer=setTimeout(lock,pinIdleMs);
    }
    function visibility(){if(!document.hidden&&Date.now()-seen.current>=pinIdleMs)lock();}
    timer=setTimeout(lock,Math.max(0,pinIdleMs-(Date.now()-seen.current)));
    for(const type of ['pointerdown','keydown','scroll'])window.addEventListener(type,activity,{passive:true});
    document.addEventListener('visibilitychange',visibility);
    return()=>{clearTimeout(timer);for(const type of ['pointerdown','keydown','scroll'])window.removeEventListener(type,activity);
      document.removeEventListener('visibilitychange',visibility);};
  },[Boolean(record),locked]);
  async function unlock(pin){
    if(!record)throw Error('Kunci lokal tidak tersedia.');
    const latest = readPin(localStorage,storageKey);
    const active = latest?.hash===record.hash && latest.failures>record.failures ? latest : record;
    if(active.retryAt>Date.now()) throw Error('Tunggu sebelum mencoba kembali.');
    const valid=await checkPin(pin,active);
    const check=readPin(localStorage,storageKey);
    if(check?.hash!==active.hash)throw Error('PIN berubah di tab lain. Muat ulang Langkah.');
    if(!valid){
      const next=failedPin(check.failures>active.failures?check:active,Date.now());
      try{persist(next);}catch{setRecord(next);}
      throw Error('PIN belum cocok.');
    }
    change({...active,failures:0,retryAt:0});
  }
  return {record,locked,unlock,change,lock:()=>setLocked(true)};
}

export function PinSettings({lock,notify,ask}) {
  const [editing,setEditing]=useState(false), [error,setError]=useState(''), [busy,setBusy]=useState(false);
  async function save(event){
    event.preventDefault();
    if(busy)return;
    const form=new FormData(event.currentTarget);
    setError('');setBusy(true);
    try {
      if(lock.record && !await checkPin(form.get('old'),lock.record))throw Error('PIN saat ini belum cocok.');
      if(!validPin(form.get('pin')) || form.get('pin')!==form.get('repeat'))throw Error('Masukkan enam digit yang sama pada kedua kolom.');
      lock.change(await createPin(form.get('pin')));
      setEditing(false);notify('PIN lokal disimpan.');
    } catch(failure){setError(failure.message);} finally{setBusy(false);}
  }
  const supported=Boolean(globalThis.crypto?.subtle);
  return <Card><h2 className="themed-heading"><IconBadge name="KeyRound" tone="wallet" size={16}/>Kunci PIN lokal</h2>
    <p className="muted">{caveat} Setelah lima menit tanpa aktivitas, Langkah akan meminta PIN lagi.</p>
    {supported ? <div className="transaction-choices">
      <button type="button" className="button quiet" onClick={()=>{setEditing(!editing);setError('');}}>{lock.record?'Ubah PIN':'Aktifkan PIN'}</button>
      {lock.record && <>
        <button type="button" className="button quiet" onClick={lock.lock}>Kunci sekarang</button>
        <button type="button" className="button quiet" onClick={()=>ask({title:'Nonaktifkan PIN?',message:'Langkah akan berhenti meminta PIN lokal di perangkat ini.',
          caption:'Nonaktifkan',run:()=>{lock.change(null);notify('PIN lokal dinonaktifkan.');return true;}})}>Nonaktifkan PIN</button>
      </>}
    </div>:<p>PIN lokal tersedia saat Langkah dibuka lewat koneksi aman.</p>}
    {editing&&<form className="profile-fields" onSubmit={save}>
      {lock.record&&<Field label="PIN saat ini" name="old" type="password" inputMode="numeric" autoComplete="current-password" pattern="[0-9]{6}" required/>}
      <Field label="PIN baru (6 digit)" name="pin" type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{6}" required/>
      <Field label="Ulangi PIN" name="repeat" type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{6}" required/>
      {error&&<p role="alert" className="error">{error}</p>}
      <button type="submit" className="button primary" disabled={busy}>Simpan PIN</button>
    </form>}
  </Card>;
}

export function PinGate({lock,email}) {
  const [error,setError]=useState(''), [busy,setBusy]=useState(false), [now,tick]=useState(Date.now);
  useEffect(()=>{const timer=setInterval(()=>tick(Date.now()),1000);return()=>clearInterval(timer);},[]);
  const wait=Math.max(0,Math.ceil(((lock.record?.retryAt || 0)-now)/1000));
  return <main className="profile-pin-gate"><Card>
    <h1>Langkah terkunci</h1><p className="muted">{caveat}</p>
    <form className="profile-fields" onSubmit={async event=>{
      event.preventDefault();if(busy||wait)return;
      const pin=new FormData(event.currentTarget).get('pin');
      event.currentTarget.reset();setBusy(true);setError('');
      try{await lock.unlock(pin);}catch(failure){setError(failure.message);}finally{setBusy(false);}
    }}>
      <Field label="PIN lokal" name="pin" type="password" inputMode="numeric" autoComplete="current-password" pattern="[0-9]{6}" required autoFocus/>
      {error&&<p role="alert" className="error">{error}</p>}
      {wait>0&&<p role="status">Coba lagi dalam {wait} detik.</p>}
      <button type="submit" className="button primary" disabled={busy||wait>0}>Buka Langkah</button>
    </form>
    {email&&<form action="/api/access?action=logout" method="post"><button type="submit" className="button quiet">Keluar dari akun</button></form>}
  </Card></main>;
}
