import { useEffect, useState } from 'react';
import { Card, Field } from './ui';
import { IconBadge } from './icons';
import { dueReminders, localReminderDate, reminderCalendar, reminderConfigForServer, reminderTypes, weekdays } from './profile-reminders';

export function ReminderSettings({prefs,setPrefs,notify}) {
  function patch(id,values) { setPrefs({reminders:{...prefs.reminders,[id]:{...prefs.reminders[id],...values}}}); }
  function download(item) {
    const url=URL.createObjectURL(new Blob([reminderCalendar(item,location.origin)],{type:'text/calendar;charset=utf-8'}));
    const anchor=document.createElement('a'); anchor.href=url;anchor.download='langkah-'+item.id+'.ics';anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function system(event) {
    if(!event.target.checked){setPrefs({reminderSystem:false});return;}
    if(!('Notification' in window)||!('serviceWorker' in navigator)){notify('Notifikasi tidak tersedia di perangkat ini. Gunakan kalender.');return;}
    try{
      const permission=await Notification.requestPermission();
      if(permission==='granted')setPrefs({reminderSystem:true});
      else notify('Izin belum diberikan. Pengingat kalender tetap tersedia.');
    }catch{notify('Pengingat sistem belum tersedia. Coba kalender perangkat.');}
  }
  return <Card><h2 className="themed-heading"><IconBadge name="CalendarClock" tone="goal" size={16}/>Pengingat</h2>
    <p className="muted">Untuk pengingat saat Langkah tertutup, tambahkan jadwal ke kalender perangkat.</p>
    {reminderConfigForServer(prefs.reminders).map(item=><details key={item.id}>
      <summary>{reminderTypes[item.id].title} · {item.enabled?item.time:'Mati'}</summary>
      <div className="profile-fields">
        <label className="setting-row"><span>Aktifkan pengingat</span><input type="checkbox" checked={item.enabled} onChange={event=>patch(item.id,{enabled:event.target.checked})}/></label>
        <Field label="Jam pengingat" type="time" value={item.time} onChange={event=>{if(event.target.value)patch(item.id,{time:event.target.value});}}/>
        <div className="transaction-choices" role="group" aria-label="Hari pengingat">
          <button type="button" className="transaction-chip" onClick={()=>patch(item.id,{days:[0,1,2,3,4,5,6]})}>Setiap hari</button>
          <button type="button" className="transaction-chip" onClick={()=>patch(item.id,{days:[1,2,3,4,5]})}>Senin–Jumat</button>
          {weekdays.map((day,index)=><button key={day} aria-pressed={item.days.includes(index)} type="button" className="transaction-chip"
            onClick={()=>{const days=item.days.includes(index)?item.days.filter(key=>key!==index):[...item.days,index];if(days.length)patch(item.id,{days});}}>{day}</button>)}
        </div>
        {item.id==='transaction' && <label className="setting-row"><span>Lewati bila sudah mencatat hari ini</span>
          <input type="checkbox" checked={prefs.skipRecorded!==false} onChange={event=>setPrefs({skipRecorded:event.target.checked})}/></label>}
        <button type="button" className="button quiet" onClick={()=>download(item)}>Tambahkan ke kalender</button>
      </div>
    </details>)}
    <label className="setting-row"><span><strong>Notifikasi sistem</strong><small>Saat Langkah masih berjalan. Di iPhone, pasang Langkah ke Layar Utama.</small></span>
      <input type="checkbox" checked={Boolean(prefs.reminderSystem)} onChange={system}/></label>
  </Card>;
}

export function ActiveReminder({prefs,setPrefs,state,open,visible}) {
  const [time,setTime]=useState(()=>new Date());
  useEffect(()=>{
    const tick=()=>setTime(new Date());
    const timer=setInterval(tick,30_000);
    document.addEventListener('visibilitychange',tick); window.addEventListener('focus',tick);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);window.removeEventListener('focus',tick);};
  },[]);
  useEffect(()=>{if(!prefs.firstReminderDate)setPrefs({firstReminderDate:localReminderDate(new Date())});},[prefs.firstReminderDate]);
  const item=dueReminders(prefs,state,time)[0];
  const date=localReminderDate(time);
  const record=item && prefs.reminderDays?.[item.id]?.date===date?prefs.reminderDays[item.id]:{};
  function mark(patch){setPrefs({reminderDays:{...prefs.reminderDays,[item.id]:{...record,date,...patch}}});}
  useEffect(()=>{
    if(!item || !prefs.reminderSystem || record.notified || !('Notification' in window)
        || Notification.permission!=='granted' || !('serviceWorker' in navigator))return;
    let alive=true;
    navigator.serviceWorker.getRegistration().then(registration=>{
      if(!registration || !alive)return;
      mark({notified:true});
      return registration.showNotification(reminderTypes[item.id].title,{body:'Saat kamu siap, buka Langkah.',
        tag:'langkah-'+item.id+'-'+date,data:{reminder:item.id}});
    }).catch(()=>{});
    return()=>{alive=false;};
  },[item?.id,date,prefs.reminderSystem,record.notified]);
  if(!item || !visible)return null;
  return <Card className="profile-reminder"><div className="finance-heading"><IconBadge name="CalendarClock" tone="goal"/>
    <h2>{reminderTypes[item.id].title}</h2></div>
    <div className="transaction-choices">
      <button type="button" className="button primary" onClick={()=>{mark({dismissed:true});open(item.id);}}>{item.id==='transaction'?'Catat sekarang':'Buka sekarang'}</button>
      <button type="button" className="button quiet" onClick={()=>mark({snooze:+new Date()+3600000})}>Nanti (1 jam)</button>
      <button type="button" className="button quiet" onClick={()=>mark({dismissed:true})}>Lewati hari ini</button>
    </div>
  </Card>;
}
