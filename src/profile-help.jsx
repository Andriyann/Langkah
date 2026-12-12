import { useEffect, useState } from 'react';
import { Card } from './ui';
import { IconBadge } from './icons';
import { InstallApp } from './pwa';
import { changelog,currentBuild } from './changelog';

const tour = [
  {title:'Hari ini',tab:0,selector:'.opening-hero',text:'Lihat langkah hari ini dan pengingat yang sedang menunggu.'},
  {title:'Catat transaksi',tab:3,finance:'Ringkasan',selector:'.finance-record',text:'Pakai tombol ini untuk mencatat pengeluaran, pemasukan, atau transfer.'},
  {title:'Budget',tab:3,finance:'Budget',selector:'.budget-hero',text:'Atur rencana pengeluaran dan lihat sisa anggaran.'},
  {title:'Tujuan',tab:3,finance:'Tujuan & Aset',selector:'.finance-workspace .section-heading',text:'Pantau tujuan dan aset yang sedang kamu bangun.'},
  {title:'Profil',tab:7,selector:'.profile-identity',text:'Ubah sapaan, avatar, tema, dan pengingat dari Profil.'}
];
export function ProfileTour({navigate,close}) {
  const [step,setStep]=useState(0);
  const item=tour[step];
  useEffect(()=>{
    navigate(item.tab,item.finance);
    let target;
    const frame=requestAnimationFrame(()=>{
      target=document.querySelector(item.selector);
      if(target){target.dataset.profileTour='';target.scrollIntoView({block:'nearest',behavior:'instant'});}
      document.querySelector('.profile-tour-panel h2')?.focus();
    });
    const escape=event=>{if(event.key==='Escape')close();};
    window.addEventListener('keydown',escape);
    return ()=>{cancelAnimationFrame(frame);if(target)delete target.dataset.profileTour;window.removeEventListener('keydown',escape);};
  },[step]);
  return <div className="profile-tour-panel" role="region" aria-label="Tutorial Langkah">
    <h2 tabIndex={-1}>{item.title}</h2><p>{item.text}</p>
    <div className="transaction-choices">
      <button type="button" className="button quiet" onClick={close}>Lewati</button>
      {step>0 && <button type="button" className="button quiet" onClick={()=>setStep(step-1)}>Kembali</button>}
      <button type="button" className="button primary" onClick={()=>step===tour.length-1?close():setStep(step+1)}>{step===tour.length-1?'Selesai':'Lanjut'}</button>
    </div>
  </div>;
}
export function ProfileHelp({prefs,setPrefs,startTour}) {
  const fresh=prefs.seenChangelog!==currentBuild;
  return <Card><h2 className="themed-heading"><IconBadge name="LibraryBig" tone="info" size={16}/>Bantuan</h2>
    <button type="button" className="button quiet profile-tour-launch" onClick={startTour}>Mulai tutorial</button>
    <details onToggle={event=>{if(event.currentTarget.open&&fresh)setPrefs({seenChangelog:currentBuild});}}>
      <summary>Yang Baru {fresh && <span className="tag">Baru</span>}</summary>
      <ul>{changelog.map(item=><li key={item.title}><strong>{item.title}</strong><p>{item.detail}</p></li>)}</ul>
    </details>
    <InstallApp {...{prefs,setPrefs}}/>
    <details><summary>Tentang</summary>
      <p>Versi build · {currentBuild}</p>
      <p>Data Langkah tersimpan di perangkat ini.</p>
      <p><a href="https://www.dicebear.com/licenses/" target="_blank" rel="noreferrer">DiceBear · CC0 1.0</a> untuk Lorelei (Lisa Wischofsky), Notionists (Zoish), Open Peeps (Pablo Stanley), dan Pixel Art (DiceBear).</p>
    </details>
  </Card>;
}
