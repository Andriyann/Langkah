import { useEffect, useRef, useState } from 'react';
import { avatarColors, avatarStyles, validAvatarSvg } from './profile';
import { Field } from './ui';

export function Avatar({ avatar, name, size = 40, decorative = true }) {
  const words = name?.trim().split(/\s+/).filter(Boolean) || [];
  const initials = words.length ? [words[0], ...(words.length > 1 ? words.slice(-1) : [])].map(word => Array.from(word)[0]).join('').toUpperCase() : '↗';
  return <span className="profile-avatar" style={{width:size,height:size,background:avatar?.color || 'var(--lime)'}}
    aria-hidden={decorative || undefined} role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : `Avatar ${name || 'Langkah'}`}>
    {avatar?.dataUrl ? <img src={avatar.dataUrl} alt=""/> : initials}
  </span>;
}

const seed = () => Array.from(crypto.getRandomValues(new Uint8Array(8)),value=>value.toString(16).padStart(2,'0')).join('');
const endpoint = (style,value,color) => `https://api.dicebear.com/11.x/${style}/svg?seed=${value}&backgroundColor=${color.slice(1)}`;
const styles = {lorelei:'Lorelei',notionists:'Notionists','open-peeps':'Open Peeps','pixel-art':'Pixel Art'};
const mime = ['image/jpeg','image/png','image/webp'];
const clamp = (value,limit) => Math.max(-limit,Math.min(limit,value));

function paint(canvas, bitmap, crop, size) {
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.height = size;
  const rotated = crop.turn % 2;
  const width = rotated ? bitmap.height : bitmap.width, height = rotated ? bitmap.width : bitmap.height;
  const scale = Math.max(size/width,size/height) * crop.zoom;
  const x = clamp(crop.x * size,(width * scale - size)/2);
  const y = clamp(crop.y * size,(height * scale - size)/2);
  ctx.translate(size/2+x,size/2+y);
  ctx.rotate(crop.turn*Math.PI/2);
  ctx.drawImage(bitmap,-bitmap.width*scale/2,-bitmap.height*scale/2,bitmap.width*scale,bitmap.height*scale);
}
function outputPhoto(bitmap,crop) {
  const canvas = document.createElement('canvas');
  paint(canvas,bitmap,crop,256);
  for (const quality of [.84,.68,.52,.36,.2]) {
    let dataUrl = canvas.toDataURL('image/webp',quality);
    if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL('image/jpeg',quality);
    if (dataUrl.length <= 80000) return dataUrl;
  }
  throw Error('Foto hasil pangkas masih terlalu besar.');
}
const startingCrop = {x:0,y:0,zoom:1,turn:0};

export function AvatarEditor({ current, name, save, dismiss }) {
  const [tab,setTab] = useState('initials');
  const [color,setColor] = useState(current?.color || avatarColors[0]);
  const [style,setStyle] = useState(current?.style || avatarStyles[0]);
  const [seeds,setSeeds] = useState([]);
  const [picked,setPicked] = useState('');
  const [failed,setFailed] = useState(0);
  const [bitmap,setBitmap] = useState(null);
  const [crop,setCrop] = useState(startingCrop);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const preview = useRef(null), pointers = useRef(new Map()), lastRandom = useRef(0), request = useRef(null), fileGeneration = useRef(0);
  useEffect(()=>{ if (bitmap && preview.current) paint(preview.current,bitmap,crop,256); },[bitmap,crop,tab]);
  useEffect(()=>()=>bitmap?.close(),[bitmap]);
  useEffect(()=>()=>{request.current?.abort(); fileGeneration.current++;},[]);
  function randomize() {
    if (performance.now()-lastRandom.current < 500 && seeds.length) return;
    lastRandom.current = performance.now();
    setSeeds(Array.from({length:12},seed));
    setFailed(0);
    setPicked('');
  }
  function changeTab(next) {
    setError('');
    setTab(next);
    if (next === 'dicebear' && !seeds.length) randomize();
  }
  async function chooseFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const generation = ++fileGeneration.current;
    if (!mime.includes(file.type) || file.size > 10*1024*1024) { setError('Pilih JPEG, PNG, atau WebP hingga 10 MB.'); return; }
    try {
      const image = await createImageBitmap(file,{imageOrientation:'from-image'});
      if (generation !== fileGeneration.current) { image.close(); return; }
      setBitmap(image); setCrop(startingCrop); setError('');
    } catch { if(generation===fileGeneration.current) setError('Foto belum dapat dibuka. Coba versi JPEG atau PNG.'); }
  }
  async function submit() {
    if (busy) return;
    setError('');
    setBusy(true);
    const controller = new AbortController();
    request.current = controller;
    try {
      let value = {kind:'initials',color};
      if (tab === 'photo') value = {kind:'photo',dataUrl:outputPhoto(bitmap,crop)};
      if (tab === 'dicebear') {
        const response = await fetch(endpoint(style,picked,color),{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,redirect:'error'});
        if (!response.ok || !response.headers.get('content-type')?.includes('image/svg+xml')) throw Error('Avatar belum bisa diunduh.');
        const markup = await response.text();
        if (!validAvatarSvg(markup)) throw Error('Avatar belum bisa divalidasi. Coba pilihan lain.');
        value = {kind:'dicebear',style,seed:picked,color,dataUrl:'data:image/svg+xml,'+encodeURIComponent(markup)};
      }
      if (!controller.signal.aborted && save({...value,updatedAt:new Date().toISOString()})) dismiss();
    } catch (failure) { if (!controller.signal.aborted) setError(failure instanceof TypeError ? 'Koneksi belum tersedia. Coba lagi atau gunakan inisial.' : failure.message || 'Coba lagi atau gunakan inisial.'); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  function move(event) {
    const memory = pointers.current, before = memory.get(event.pointerId);
    if (!before) return;
    const after = [event.clientX,event.clientY];
    const other = [...memory].find(([id])=>id !== event.pointerId)?.[1];
    memory.set(event.pointerId,after);
    const width = event.currentTarget.getBoundingClientRect().width;
    if (other) {
      const distance = point => Math.hypot(point[0]-other[0],point[1]-other[1]);
      setCrop(value=>({...value,zoom:Math.max(1,Math.min(4,value.zoom*distance(after)/Math.max(1,distance(before))))}));
    } else setCrop(value=>({...value,x:clamp(value.x+(after[0]-before[0])/width,2),y:clamp(value.y+(after[1]-before[1])/width,2)}));
  }
  return <div className="profile-fields">
    <p className="muted">Avatar diambil dari DiceBear hanya saat kamu membuka tab Avatar. Yang dikirim hanya kode acak, tanpa nama atau email.</p>
    <div className="transaction-choices" role="group" aria-label="Sumber avatar">
      {[['initials','Inisial'],['photo','Foto'],['dicebear','Avatar']].map(([key,label])=><button key={key}
        className="transaction-chip" type="button" disabled={busy} aria-pressed={tab===key} onClick={()=>changeTab(key)}>{label}</button>)}
    </div>
    {tab==='initials' && <Avatar avatar={{color}} name={name} size={88} decorative={false}/>}
    {tab!=='photo' && <div className="transaction-choices" role="group" aria-label="Warna latar">
      {avatarColors.map((item,index)=><button key={item} type="button" disabled={busy} className="transaction-chip profile-swatch"
        style={{background:item}} aria-label={`Warna ${index+1}`} aria-pressed={color===item} onClick={()=>{setColor(item);setFailed(0);}}>{color===item?'✓':''}</button>)}
    </div>}
    {tab==='photo' && <>
      <Field label="Pilih foto" type="file" accept={mime.join(',')} onChange={chooseFile}/>
      <Field label="Ambil foto" type="file" accept={mime.join(',')} capture="user" onChange={chooseFile}/>
      {bitmap && <>
        <canvas className="profile-crop" ref={preview} tabIndex={0} aria-label="Pratinjau foto. Gunakan panah untuk menggeser, plus atau minus untuk zoom."
          onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);pointers.current.set(event.pointerId,[event.clientX,event.clientY]);}}
          onPointerMove={move} onPointerUp={event=>pointers.current.delete(event.pointerId)} onPointerCancel={event=>pointers.current.delete(event.pointerId)}
          onKeyDown={event=>{
            const delta={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,-.05],ArrowDown:[0,.05]}[event.key];
            if (!delta && !['+','=','-'].includes(event.key)) return;
            event.preventDefault();
            setCrop(value=>delta?{...value,x:clamp(value.x+delta[0],2),y:clamp(value.y+delta[1],2)}
              :{...value,zoom:Math.max(1,Math.min(4,value.zoom+(event.key==='-'?-.1:.1)))});
          }}/>
        <Field label="Zoom foto" type="range" min="1" max="4" step=".05" value={crop.zoom} onChange={event=>setCrop({...crop,zoom:Number(event.target.value)})}/>
        <button type="button" className="button quiet" onClick={()=>setCrop({...crop,turn:(crop.turn+1)%4,x:0,y:0})}>Putar 90°</button>
      </>}
    </>}
    {tab==='dicebear' && <>
      <div className="transaction-choices" role="group" aria-label="Gaya avatar">{avatarStyles.map(key=><button key={key} type="button"
        className="transaction-chip" disabled={busy} aria-pressed={style===key} onClick={()=>{setStyle(key);setPicked('');setFailed(0);}}>{styles[key]}</button>)}</div>
      <div className="profile-avatar-grid">{seeds.map((value,index)=><button key={style+value+color} type="button" className="transaction-chip"
        aria-label={`Avatar ${index+1}`} aria-pressed={picked===value} disabled={busy} onClick={()=>setPicked(value)}>
        <img src={endpoint(style,value,color)} alt="" referrerPolicy="no-referrer" onError={event=>{event.currentTarget.hidden=true;setFailed(n=>n+1);}}/>
        {picked===value && <span aria-hidden="true">✓</span>}
      </button>)}</div>
      {failed>0 && <p role="status">Sebagian avatar belum bisa dimuat. Inisial tetap tersedia.</p>}
      <button type="button" className="button quiet" disabled={busy} onClick={randomize}>{failed?'Coba lagi':'Acak lagi'}</button>
    </>}
    {error && <p role="alert" className="error">{error}</p>}
    <button type="button" className="button primary" disabled={busy || (tab==='photo'&&!bitmap) || (tab==='dicebear'&&!picked)}
      onClick={submit}>{busy?'Menyimpan…':'Simpan avatar'}</button>
  </div>;
}
