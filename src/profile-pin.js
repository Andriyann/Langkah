const hex = bytes => Array.from(bytes, byte=>byte.toString(16).padStart(2,'0')).join('');
const decode = value => Uint8Array.from(value.match(/../g), pair=>parseInt(pair,16));
export const pinKey = account => `langkah.pin.${account || 'preview'}`;
export const pinIdleMs = 5 * 60_000;
const iterations = 600000;

export function readPin(storage,key) {
  try {
    const value=JSON.parse(storage.getItem(key));
    return value && /^[a-f0-9]{32}$/.test(value.salt) && /^[a-f0-9]{64}$/.test(value.hash)
      && Number.isSafeInteger(value.failures) && value.failures>=0
      && Number.isSafeInteger(value.retryAt) && value.retryAt>=0 ? value : null;
  } catch { return null; }
}
export function validPin(pin) { return /^\d{6}$/.test(pin); }
async function hashPin(pin,salt) {
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations,salt:decode(salt)},key,256)));
}
export async function createPin(pin) {
  if(!validPin(pin))throw Error('Gunakan tepat enam digit.');
  const salt=hex(crypto.getRandomValues(new Uint8Array(16)));
  return {salt,hash:await hashPin(pin,salt),failures:0,retryAt:0};
}
export async function checkPin(pin,record) {
  if(!validPin(pin))return false;
  const candidate=await hashPin(pin,record.salt);
  let diff=0;
  for(let index=0;index<candidate.length;index++)diff|=candidate.charCodeAt(index)^record.hash.charCodeAt(index);
  return diff===0;
}
export function failedPin(record,now) {
  const failures=Math.min(50,record.failures+1);
  return {...record,failures,retryAt:failures<3?0:now+Math.min(300,2**Math.min(failures,12))*1000};
}
