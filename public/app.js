'use strict';
const $ = selector => document.querySelector(selector);
const { account, owner } = document.body.dataset;
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});
const key = `langkah.v1.${account}`;
const date = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,10);
const money = n => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n);
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const id = () => globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
const seed = {version:1,dark:false,goals:[{id:'first',name:'Rp200 juta pertama di usia 24',why:'Membangun ruang untuk pilihan hidupku.',type:'net',target:200000000,current:0,due:''}],steps:[],balances:[],notes:[]};
let state = structuredClone(seed);
let page = 'Hari ini';
let onSave;
let timer;
function notify(message){
  $('#notice').textContent=message;
  clearTimeout(timer);
  timer=setTimeout(()=>$('#notice').textContent='',4200);
}
function valid(s){
  const str = v => typeof v==='string';
  const num = v => Number.isFinite(v) && v>=0;
  const day = v => str(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const rows = (v,check) => Array.isArray(v) && v.every(x=>x && str(x.id) && check(x)) && new Set(v.map(x=>x.id)).size===v.length;
  return s?.version===1 && typeof s.dark==='boolean' &&
    rows(s.goals,x=>str(x.name)&&str(x.why)&&['net','money','count'].includes(x.type)&&num(x.target)&&x.target>0&&num(x.current)&&(x.due===''||day(x.due))) &&
    rows(s.steps,x=>str(x.name)&&str(x.cue)&&str(x.goal)&&['daily','once'].includes(x.repeat)&&Array.isArray(x.done)&&x.done.every(day)) &&
    rows(s.balances,x=>str(x.name)&&['asset','debt'].includes(x.type)&&num(x.amount)) &&
    rows(s.notes,x=>day(x.date)&&str(x.win)&&str(x.learn)&&str(x.next));
}
try {
  const saved = localStorage.getItem(key);
  const legacy = saved === null && owner === 'true' ? localStorage.getItem('langkah.v1') : null;
  const raw = saved ?? legacy;
  if (raw !== null) {
    const parsed = JSON.parse(raw);
    if (!valid(parsed)) throw Error();
    state = parsed;
    if (legacy !== null) {
      localStorage.setItem(key, legacy);
      localStorage.removeItem('langkah.v1');
    }
  }
}
catch {notify('Data lama tidak dapat dibaca. Pulihkan dari cadangan jika tersedia.');}
function commit(next){
  try {localStorage.setItem(key,JSON.stringify(next));}
  catch {notify('Penyimpanan browser tidak tersedia atau penuh. Perubahan belum tersimpan.');return false;}
  state=next;
  render();
  return true;
}
function edit(list,record){
  const next=structuredClone(state);
  const index=next[list].findIndex(x=>x.id===record.id);
  if(index<0)next[list].push(record);else next[list][index]=record;
  return commit(next);
}
const sum = type => state.balances.filter(x=>x.type===type).reduce((a,x)=>a+x.amount,0);
const net = () => sum('asset')-sum('debt');
const done = x => x.repeat==='once' ? x.done.length>0 : x.done.includes(date());
const action = (label,cmd,record='',quiet=false) => `<button class="${quiet?'quiet':''}" data-action="${cmd}" data-id="${esc(record)}">${label}</button>`;
const empty = text => `<p class="muted">${text}</p>`;
function goals(){
  return state.goals.map(g=>{
    const current=g.type==='net'?net():g.current;
    const fmt=g.type==='count'?n=>String(n):money;
    const gap=Math.max(0,g.target-current);
    const days=g.due?(Date.parse(g.due)-Date.parse(date()))/86400000:0;
    const months=days/30.4375;
    const eta=g.due&&gap?(days>0?`${fmt(Math.ceil(gap/months))} per bulan untuk mengejar tenggat (estimasi linear).`:'Tenggat sudah tiba. Tinjau kembali rencanamu.'):'';
    return `<article class="card"><div class="row"><h3>${esc(g.name)}</h3>${action('Edit','goal',g.id,true)}</div><p class="note muted">${esc(g.why)}</p><div class="metric">${fmt(current)} <small>/ ${fmt(g.target)}</small></div><progress aria-label="Progres impian" max="${g.target}" value="${Math.max(0,Math.min(current,g.target))}"></progress><p>${gap?'Sisa '+fmt(gap):'Target tercapai'}</p>${g.due?`<small>Tenggat ${esc(g.due)}. ${eta}</small>`:''}</article>`;
  }).join('')||empty('Tuliskan satu impian yang ingin kamu dekati.');
}
function steps(items,editMode=false){
  return items.map(x=>`<div class="row item"><div><p><strong>${esc(x.name)}</strong></p><small>${esc([x.cue,state.goals.find(g=>g.id===x.goal)?.name,editMode?(x.repeat==='daily'?'Harian':'Sekali'):''].filter(Boolean).join(' · '))}</small></div><div>${action(done(x)?'✓ Selesai':'Tandai selesai','toggle',x.id,done(x))} ${editMode?action('Edit','step',x.id,true):''}</div></div>`).join('')||empty('Belum ada langkah. Pilih tindakan yang bisa kamu mulai dalam dua menit.');
}
function week(){
  return Array.from({length:7},(_,i)=>{
    const d=new Date();d.setDate(d.getDate()+i-6);
    const count=state.steps.filter(x=>x.done.includes(date(d))).length;
    return `<div class="day ${count?'hit':''}">${d.toLocaleDateString('id-ID',{weekday:'short'})}<br><strong>${count}</strong></div>`;
  }).join('');
}
const pages = {
  'Hari ini':()=>`<section class="hero"><p class="kicker">Ruang tumbuhmu</p><h1>Satu langkah kecil.</h1><p>Pilih satu hal yang bisa kamu lakukan hari ini.</p>${action('Tambah langkah','step')}</section><div class="grid"><section class="card"><h2>Langkah hari ini</h2>${steps(state.steps.filter(x=>x.repeat==='daily'||!done(x)||x.done.includes(date())))}</section><section class="card"><h2>7 hari terakhir</h2><p class="muted">Jumlah langkah yang kamu selesaikan setiap hari.</p><div class="week">${week()}</div></section></div><h2>Impianmu</h2>${goals()}`,
  'Impian':()=>`${title('Impian','Tambah impian','goal')}${goals()}`,
  'Langkah':()=>`${title('Langkah','Tambah langkah','step')}<div class="card">${steps(state.steps,true)}</div>`,
  'Keuangan':()=>`${title('Keuangan','Tambah saldo','balance')}<p class="muted">Masukkan saldo terbaru dari Budggt atau sumber lain. Catat dana darurat terpisah hanya jika belum termasuk di saldo rekening.</p><div class="grid"><div class="card"><small>Kekayaan bersih</small><div class="metric">${money(net())}</div></div><div class="card"><small>Aset / Utang</small><div class="metric">${money(sum('asset'))} / ${money(sum('debt'))}</div></div></div><div class="card">${state.balances.map(x=>`<div class="row item"><div><p><strong>${esc(x.name)}</strong></p><small>${x.type==='asset'?'Aset':'Utang'} · ${money(x.amount)}</small></div>${action('Edit','balance',x.id,true)}</div>`).join('')||empty('Belum ada saldo tercatat.')}</div>`,
  'Refleksi':()=>`${title('Refleksi','Tulis refleksi','note')}${[...state.notes].sort((a,b)=>b.date.localeCompare(a.date)).map(x=>`<article class="card"><div class="row"><h3>${esc(x.date)}</h3>${action('Edit','note',x.id,true)}</div><p class="note"><strong>Kemajuan</strong><br>${esc(x.win)}</p><p class="note"><strong>Pelajaran</strong><br>${esc(x.learn)}</p><p class="note"><strong>Langkah berikutnya</strong><br>${esc(x.next)}</p></article>`).join('')||empty('Apa satu hal kecil yang terasa berbeda hari ini?')}`
};
function title(name,label,cmd){return `<div class="row"><h1>${name}</h1>${action(label,cmd)}</div>`;}
function render(){
  document.body.classList.toggle('dark',state.dark);
  $('nav').innerHTML=Object.keys(pages).map(p=>`<button data-action="nav" data-id="${p}" ${p===page?'aria-current="page"':''}>${p}</button>`).join('');
  $('#today').textContent=new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  $('#view').innerHTML=pages[page]();
}
function input(label,name,value='',type='text',attrs=''){
  return `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
}
function area(label,name,value='',required=false){
  return `<label>${label}<textarea name="${name}" ${required?'required':''}>${esc(value)}</textarea></label>`;
}
function select(label,name,value,choices){
  return `<label>${label}<select name="${name}">${choices.map(([k,v])=>`<option value="${esc(k)}" ${k===value?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
}
const forms={
  goal:['goals','Impian',x=>input('Nama impian','name',x.name,'text','required')+area('Kenapa ini penting?','why',x.why)+select('Cara mengukur','type',x.type,[['net','Kekayaan bersih (otomatis dari saldo)'],['money','Nominal rupiah (manual)'],['count','Jumlah (manual)']])+input('Target','target',x.target,'number','min="1" step="1" required')+input('Progres manual','current',x.current??0,'number','min="0" step="1" required')+input('Tenggat (opsional)','due',x.due,'date'),v=>({...v,target:+v.target,current:+(v.current??0)})],
  step:['steps','Langkah',x=>input('Tindakan kecil','name',x.name,'text','required placeholder="Contoh: catat satu pengeluaran"')+input('Kapan atau setelah apa?','cue',x.cue,'text','placeholder="Contoh: setelah makan malam"')+select('Ulangi','repeat',x.repeat,[['daily','Setiap hari'],['once','Sekali']])+select('Hubungkan ke impian','goal',x.goal,[['','Tanpa impian'],...state.goals.map(g=>[g.id,g.name])]),(v,x)=>({...v,done:x.done??[]})],
  balance:['balances','Saldo',x=>input('Nama akun atau aset','name',x.name,'text','required')+select('Jenis','type',x.type,[['asset','Aset'],['debt','Utang']])+input('Saldo saat ini (Rp)','amount',x.amount,'number','min="0" step="1" required'),v=>({...v,amount:+v.amount})],
  note:['notes','Refleksi',x=>input('Tanggal','date',x.date??date(),'date','required')+area('Apa kemajuan kecilmu?','win',x.win,true)+area('Apa yang kamu pelajari?','learn',x.learn)+area('Apa langkah berikutnya?','next',x.next),v=>v]
};
function modal(title,body,save){
  $('#dialog-title').textContent=title;
  $('#fields').innerHTML=body;
  $('#save').hidden=!save;
  onSave=save;
  $('#modal').showModal();
}
function openForm(cmd,record){
  const [list,label,fields,parse]=forms[cmd];
  const old=state[list].find(x=>x.id===record)??{};
  modal((old.id?'Edit ':'Tambah ')+label.toLowerCase(),fields(old)+(old.id?action('Hapus','delete',list+'/'+old.id,true).replace('<button ','<button type="button" '):''),v=>{
    if((v.name!==undefined&&!v.name.trim())||(v.win!==undefined&&!v.win.trim())){notify('Isi kolom wajib terlebih dahulu.');return false;}
    return edit(list,{id:old.id??id(),...parse(v,old)});
  });
  if(cmd==='goal'){
    const form=$('#editor');
    const update=()=>{const manual=form.elements.current;manual.disabled=form.elements.type.value==='net';manual.closest('label').hidden=manual.disabled;};
    form.elements.type.addEventListener('change',update);
    update();
  }
}
$('#editor').addEventListener('submit',e=>{
  e.preventDefault();
  if(onSave?.(Object.fromEntries(new FormData(e.target)))){$('#modal').close();notify('Tersimpan.');}
});
$('#cancel').onclick=()=>$('#modal').close();
$('#theme').onclick=()=>commit({...state,dark:!state.dark});
$('#backup').onclick=()=>modal('Cadangan data',`<p>Unduh salinan untuk memindahkan data ke browser lain. Pemulihan mengganti data yang ada.</p><button type="button" data-action="export">Unduh JSON</button><label>Pulihkan dari JSON<input id="restore" type="file" accept=".json,application/json"></label>`);
document.addEventListener('change',async e=>{
  if(e.target.id!=='restore'||!e.target.files.length)return;
  try{
    const restored=JSON.parse(await e.target.files[0].text());
    if(!valid(restored))throw Error();
    if(confirm('Ganti semua data di perangkat ini dengan isi cadangan?')&&commit(restored)){$('#modal').close();notify('Data dipulihkan.');}
  }catch{notify('File cadangan tidak valid.');}
  e.target.value='';
});
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-action]');
  if(!button)return;
  const {action:cmd,id:record}=button.dataset;
  if(cmd==='nav'){page=record;render();window.scrollTo(0,0);}
  else if(forms[cmd])openForm(cmd,record);
  else if(cmd==='toggle'){
    const x=state.steps.find(s=>s.id===record);
    edit('steps',{...x,done:done(x)?x.done.filter(d=>x.repeat!=='once'&&d!==date()):[...x.done,date()]});
  }else if(cmd==='delete'){
    const [list,item]=record.split('/');
    if(confirm('Hapus catatan ini?')){
      const next={...state,[list]:state[list].filter(x=>x.id!==item)};
      if(list==='goals')next.steps=next.steps.map(x=>x.goal===item?{...x,goal:''}:x);
      if(commit(next))$('#modal').close();
    }
  }else if(cmd==='export'){
    const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='langkah-'+date()+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
});
render();
