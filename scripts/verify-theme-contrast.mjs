import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css = readFileSync('src/profile-theme.css','utf8');
const luminance = hex => hex.match(/../g).map(x=>parseInt(x,16)/255)
  .reduce((total,c,i)=>total+[.2126,.7152,.0722][i]*(c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4),0);
const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
const blocks=[...css.matchAll(/:root\[data-theme="([^"]+)"\]([^\{]+)\{([^}]+)\}/g)];
assert.equal(blocks.length,8);
for(const [,theme,mode,body] of blocks){
  const token=Object.fromEntries([...body.matchAll(/--([\w-]+):\s*#([\da-f]{6})\b/gi)].map(([,k,v])=>[k,v]));
  const dark=mode.trim()==='.dark';
  const semantic=(dark?'5be49b ff8a7a fbbf24 7dd3fc d9f27e':'18734b b33e36 805300 2865ad 526b15').split(' ');
  for(const surface of ['canvas','panel','soft']){
    for(const key of ['text','muted']) assert.ok(ratio(token[key],token[surface])>=4.5,theme+key);
    for(const key of ['border-control','progress','focus-ring']) assert.ok(ratio(token[key],token[surface])>=3,theme+key);
    if (!dark) assert.equal(token["icon-warning"], "805300");
    for(const tone of semantic) assert.ok(ratio(tone,token[surface])>=4.5,theme+tone);
  }
  assert.ok(ratio(token['lime-text'],token.lime)>=4.5,theme);
  for(const key of ['hero-text','hero-muted']) assert.ok(ratio(token[key],token.forest)>=4.5,theme+key);
}
console.log('✓ Empat palet tambahan, mode terang dan gelap. Tunas diperiksa oleh verifikasi kontras dasar.');
