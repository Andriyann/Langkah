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
