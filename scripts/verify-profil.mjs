import assert from 'node:assert/strict';
import { appearanceIsDark, avatarColors, cleanName, decodeProfile, greetingFor, nicknameFor, readAvatar, saveAvatar, validAvatarSvg } from '../src/profile.js';
assert.equal(cleanName('  Ani\u0000   Putri  '),'Ani Putri');
assert.equal(nicknameFor({displayName:'Ani Putri'}),'Ani');
for (const [hour,label] of [[3,'malam'],[4,'pagi'],[10,'pagi'],[11,'siang'],[14,'siang'],[15,'sore'],[18,'sore'],[19,'malam']]) {
  assert.equal(greetingFor(hour,'Ani'),`Selamat ${label}, Ani`);
}
assert.equal(decodeProfile({theme:'rusak'}).theme,'tunas');
assert.equal(appearanceIsDark({appearance:'system'},true,false),false);
assert.equal(appearanceIsDark({},true,false),true);
const svg = content => `<svg xmlns="http://www.w3.org/2000/svg">${content}</svg>`;
assert.ok(validAvatarSvg(svg('<path d="M0 0"/>')));
for (const body of ['<script/>','<foreignObject/>','<g onload="x"/>','<use href="https://example.com"/>','<path style="fill:url(https://example.com)"/>','x'.repeat(50000)]) assert.equal(validAvatarSvg(svg(body)),false);
assert.equal(saveAvatar({setItem(){throw Error('kuota');}},'x',{kind:'initials',color:avatarColors[0]}),false);
assert.equal(readAvatar({getItem:()=>'{invalid'},'x').invalid,true);
console.log('✓ Profil: nama, sapaan, preferensi, avatar tidak valid dan kegagalan penyimpanan.');

const {dueReminders,reminderCalendar,reminderConfigForServer}=await import('../src/profile-reminders.js');
const prefs={firstReminderDate:'2026-11-01',lastBackupDate:'2026-12-10'};
const empty={finance:{transactions:[]},steps:[]};
const testTime=new Date(2026,11,12,20);
assert.deepEqual(dueReminders(prefs,empty,new Date(2026,11,12,19,59)),[]);
assert.equal(dueReminders(prefs,empty,testTime)[0].id,'transaction');
assert.deepEqual(dueReminders(prefs,{...empty,finance:{transactions:[{createdAt:testTime.toISOString()}]}},testTime),[]);
assert.deepEqual(dueReminders({...prefs,reminderDays:{transaction:{date:'2026-12-12',snooze:+testTime+3600000}}},empty,testTime),[]);
assert.equal(dueReminders({...prefs,reminderDays:{transaction:{date:'2026-12-11',dismissed:true}}},empty,testTime)[0].id,'transaction');
assert.equal(reminderConfigForServer({step:{time:'99:99',days:[9]}}).find(item=>item.id==='step').time,'18:00');
const calendar=reminderCalendar({id:'review',time:'19:00',days:[0]},'https://langkah.example',testTime);
assert.match(calendar,/DTSTART:20261213T190000\r\nRRULE:FREQ=WEEKLY;BYDAY=SU\r\n/);
assert.ok(calendar.includes('TRIGGER:PT0S\r\n'));
assert.ok(calendar.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
console.log('✓ Pengingat: jam lokal, hari, snooze, pergantian tanggal, transaksi selesai, dan iCalendar.');

const {createPin,checkPin,failedPin}=await import('../src/profile-pin.js');
const pin=await createPin('123456');
assert.notEqual(pin.hash,'123456');
assert.ok(await checkPin('123456',pin));
assert.equal(await checkPin('111111',pin),false);
assert.equal(failedPin({...pin,failures:2},10000).retryAt,18000);
assert.equal(failedPin({...pin,failures:10},10000).retryAt,310000);
console.log('✓ PIN lokal: PBKDF2, verifikasi, dan batas jeda percobaan.');

const {cropPlacement,imageSignature}=await import('../src/profile.js');
assert.deepEqual(cropPlacement(400,200,{turn:1,x:1,y:1,zoom:1},256),{scale:1.28,x:0,y:128});
assert.deepEqual(cropPlacement(200,200,{turn:0,x:-5,y:5,zoom:2},256),{scale:2.56,x:-128,y:128});
assert.equal(imageSignature('image/png',Uint8Array.of(137,80,78,71,13,10,26,10)),true);
assert.equal(imageSignature('image/png',new TextEncoder().encode('<svg></svg>')),false);
assert.equal(saveAvatar({setItem(){}},'x',{kind:'photo',dataUrl:'data:image/jpeg;base64,'+'A'.repeat(100001)}),false);
console.log('✓ Foto: penjepitan crop setelah rotasi/zoom, penolakan penyamaran SVG, dan batas penyimpanan.');
