export const themes = ['tunas','samudra','senja','anggur','grafit'];
export const avatarColors = ['#d9f27e','#8cf0e9','#ffcb85','#f6bbdf','#deef78','#b9d7ff','#ffd1c8','#ded2ff'];
export const avatarStyles = ['lorelei','notionists','open-peeps','pixel-art'];
export const profileDefaults = {displayName:'',nickname:'',theme:'tunas',appearance:undefined,profileIntroSeen:false,seenChangelog:''};
export const cleanName = (value, max = 40) => typeof value === 'string'
  ? Array.from(value.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().replace(/\s+/gu,' ')).slice(0,max).join('').trim() : '';
export const nicknameFor = prefs => cleanName(prefs.nickname,20) || cleanName(prefs.displayName).split(' ')[0];
export function greetingFor(hour,name='') {
  const greeting = hour < 4 || hour >= 19 ? 'Selamat malam' : hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : 'Selamat sore';
  return name ? greeting + ', ' + name : greeting;
}
export function decodeProfile(value) {
  return {
    displayName:cleanName(value.displayName), nickname:cleanName(value.nickname,20),
    theme:themes.includes(value.theme) ? value.theme : 'tunas',
    appearance:['light','dark','system'].includes(value.appearance) ? value.appearance : undefined,
    profileIntroSeen:value.profileIntroSeen === true,
    seenChangelog:typeof value.seenChangelog === 'string' ? value.seenChangelog.slice(0,40) : ''
  };
}
export const appearanceIsDark = (prefs, legacy, system) => prefs.appearance === 'system' ? system : prefs.appearance ? prefs.appearance === 'dark' : legacy;
export function applyProfileTheme(prefs, legacy) {
  const root = document.documentElement;
  const dark = appearanceIsDark(prefs,legacy,matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = prefs.theme || 'tunas';
  root.classList.toggle('dark',dark);
  const color = getComputedStyle(root).getPropertyValue('--canvas').trim();
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => { if (color) meta.content = color; });
}
export const avatarKey = account => `langkah.avatar.${account || 'preview'}`;
export function validAvatar(input) {
  if (!input || typeof input !== 'object' || JSON.stringify(input).length > 100000) return false;
  if (input.kind === 'initials') return avatarColors.includes(input.color);
  if (input.kind === 'photo') return /^data:image\/(webp|jpeg);base64,[a-z0-9+/]+=*$/i.test(input.dataUrl || '');
  if (input.kind !== 'dicebear' || !avatarStyles.includes(input.style) || !/^[a-f0-9]{16}$/.test(input.seed || '')) return false;
  try {
    const prefix = 'data:image/svg+xml,';
    return input.dataUrl.startsWith(prefix) && validAvatarSvg(decodeURIComponent(input.dataUrl.slice(prefix.length)));
  } catch { return false; }
}
export function readAvatar(storage,key) {
  try { const avatar = JSON.parse(storage.getItem(key)); return {avatar:validAvatar(avatar) ? avatar : null, invalid:avatar !== null && !validAvatar(avatar)}; }
  catch { return {avatar:null,invalid:true}; }
}
export function saveAvatar(storage,key,avatar) {
  if (!validAvatar(avatar)) return false;
  try { storage.setItem(key,JSON.stringify(avatar)); return true; } catch { return false; }
}
export function validAvatarSvg(svg) {
  if (typeof svg !== 'string' || new TextEncoder().encode(svg).length > 50000 || !/^\s*<svg[\s>]/.test(svg)
      || !/\bxmlns=["']http:\/\/www\.w3\.org\/2000\/svg["']/.test(svg)
      || /<!DOCTYPE|<!ENTITY|<\?|<\/?(?:[\w.-]+:)?(?:script|foreignObject|style|image|animate\w*|set|a)\b|\s(?:[\w.-]+:)?on[\w-]+\s*=|@import|url\s*\((?!\s*[\x22\x27]?#)|\s(?:[\w.-]+:)?(?:href|src)\s*=\s*(?!["\x27]#[\w.-]+["\x27])/i.test(svg)) return false;
  if ([...svg.matchAll(/\sstyle=(["'])(.*?)\1/gi)].some(([, , value]) =>
    !['mask-type:alpha','mix-blend-mode:difference'].includes(value))) return false;
  if (typeof DOMParser === 'undefined') return true;
  const xml = new DOMParser().parseFromString(svg,'image/svg+xml');
  if (xml.querySelector('parsererror') || xml.documentElement.localName !== 'svg'
      || xml.documentElement.namespaceURI !== 'http://www.w3.org/2000/svg') return false;
  return [...xml.getElementsByTagName('*')].every(element => [...element.attributes].every(attr => {
    if (/^on/i.test(attr.localName)) return false;
    if (['href','src'].includes(attr.localName)) return /^#[\w.-]+$/.test(attr.value);
    if (attr.localName === 'style') return ['mask-type:alpha','mix-blend-mode:difference'].includes(attr.value);
    return !/url\s*\((?!\s*["']?#)|@import/i.test(attr.value);
  }));
}

export function cropPlacement(width,height,crop,size) {
  const rotated = crop.turn % 2;
  const wide = rotated ? height : width;
  const high = rotated ? width : height;
  const zoom = Math.max(1,Math.min(4,crop.zoom));
  const scale = Math.max(size/wide,size/high) * zoom;
  const clamp = (value,limit)=>Math.max(-limit,Math.min(limit,value));
  return {
    scale,
    x:clamp(crop.x*size,Math.max(0,(wide*scale-size)/2)),
    y:clamp(crop.y*size,Math.max(0,(high*scale-size)/2))
  };
}
export function imageSignature(type, bytes) {
  if (type==='image/jpeg') return bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
  if (type==='image/png') return [137,80,78,71,13,10,26,10].every((value,index)=>bytes[index]===value);
  const ascii = (offset,length) => String.fromCharCode(...bytes.slice(offset,offset+length));
  return type==='image/webp' && ascii(0,4)==='RIFF' && ascii(8,4)==='WEBP';
}
