import { dayCount, isDate } from './dates.js';

export const reminderTypes = {
  transaction:{title:'Catat transaksi harian',time:'20:00',enabled:true},
  step:{title:'Langkah harian',time:'18:00',enabled:false},
  review:{title:'Refleksi mingguan',time:'19:00',enabled:false},
  backup:{title:'Cadangan data',time:'20:00',enabled:true}
};
export const localReminderDate = date => new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
export const weekdays = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const everyDay = [0,1,2,3,4,5,6];
const validTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export function reminderConfigForServer(config) {
  return Object.entries(reminderTypes).map(([id,defaults])=>{
    const stored=config?.[id];
    const days = Array.isArray(stored?.days) ? [...new Set(stored.days.filter(day=>Number.isInteger(day)&&day>=0&&day<=6))].sort() : null;
    return { id, enabled:typeof stored?.enabled==='boolean'?stored.enabled:defaults.enabled,
      time:validTime(stored?.time)?stored.time:defaults.time, days:days?.length?days:id==='review'?[0]:[...everyDay] };
  });
}
export function decodeReminders(value) {
  const date = input => isDate(input) ? input : '';
  return {
    reminders:Object.fromEntries(reminderConfigForServer(value.reminders).map(({id,...config})=>[id,config])),
    reminderSystem:value.reminderSystem===true, skipRecorded:value.skipRecorded!==false,
    firstReminderDate:date(value.firstReminderDate), lastBackupDate:date(value.lastBackupDate),
    reminderDays:Object.fromEntries(Object.keys(reminderTypes).flatMap(id=>{
      const item=value.reminderDays?.[id];
      return item && isDate(item.date) ? [[id,{date:item.date, dismissed:item.dismissed===true,
        snooze:Number.isFinite(item.snooze)?item.snooze:0, notified:item.notified===true}]] : [];
    }))
  };
}
export function dueReminders(prefs, state, now = new Date()) {
  const date = localReminderDate(now);
  const localDate = d => { const instant=new Date(d); return Number.isFinite(+instant) ? localReminderDate(instant) : ''; };
  const clock = String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  const checks = {
    transaction:()=>prefs.skipRecorded===false || !state.finance.transactions.some(row=>localDate(row.createdAt)===date),
    step:()=>!state.steps.some(step=>step.done.includes(date)),
    review:()=>true,
    backup:()=>dayCount(prefs.lastBackupDate || prefs.firstReminderDate || date,date)>14
  };
  return reminderConfigForServer(prefs.reminders).filter(item=>{
    const mark=prefs.reminderDays?.[item.id];
    return item.enabled && item.days.includes(now.getDay()) && clock>=item.time && checks[item.id]()
      && (mark?.date!==date || (!mark.dismissed && !(mark.snooze>+now)));
  });
}
const escape = value => String(value).replace(/\\/g,'\\\\').replace(/\r\n|\n|\r/g,'\\n').replace(/[;,]/g,'\\$&');
function fold(line) {
  const encoder=new TextEncoder();
  let output='',length=0;
  for(const char of line){
    const width=encoder.encode(char).length;
    if(length+width>75){output+='\r\n ';length=1;}
    output+=char;length+=width;
  }
  return output;
}
export function reminderCalendar(item, origin, now = new Date()) {
  const start = new Date(now);
  const [hour,minute]=item.time.split(':').map(Number);
  start.setHours(hour,minute,0,0);
  while (!item.days.includes(start.getDay()) || start < now) start.setDate(start.getDate()+1);
  const day = localReminderDate(start).replaceAll('-','');
  const time = item.time.replace(':','')+'00';
  const byDay = ['SU','MO','TU','WE','TH','FR','SA'];
  const target = origin + (item.id==='transaction'?'/?aksi=catat-transaksi':`/?pengingat=${item.id}`);
  const title=escape(reminderTypes[item.id].title);
  const rule=item.days.length===7?'FREQ=DAILY':'FREQ=WEEKLY;BYDAY='+item.days.map(key=>byDay[key]).join(',');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Langkah//Pengingat Profil//ID','BEGIN:VEVENT',
    'UID:profil-'+item.id+'@langkah','DTSTAMP:'+now.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z'),
    'DTSTART:'+day+'T'+time,'RRULE:'+rule,'SUMMARY:'+title,'URL:'+escape(target),
    'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:'+title,'END:VALARM','END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
