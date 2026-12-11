import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
const manifest = JSON.parse(await readFile('dist/manifest.webmanifest','utf8'));
for (const key of ['name','short_name','description','lang','id','start_url','scope','display','background_color','theme_color','categories','icons','shortcuts']) assert.ok(manifest[key],key);
assert.equal(manifest.id,'/');
assert.equal(manifest.display,'standalone');
for (const icon of [...manifest.icons,{src:'/apple-touch-icon.png',sizes:'180x180'},{src:'/favicon-32.png',sizes:'32x32'}]) {
  const buffer=await readFile('dist'+icon.src);
  assert.equal(buffer.subarray(1,4).toString(),'PNG');
  assert.equal(buffer.readUInt32BE(16)+'x'+buffer.readUInt32BE(20),icon.sizes);
}
for (const file of ['sw.js','offline.html','favicon.svg','assets/langkah.js','assets/langkah.css']) await access('dist/'+file);
console.log('✓ Manifest, PNG dimensions and production PWA assets.');
