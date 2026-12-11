import { Resvg } from '@resvg/resvg-js';
import { readFile, writeFile } from 'node:fs/promises';
const original = await readFile('public/favicon.svg', 'utf8');
for (const [name, size, mask] of [['icon-192',192],['icon-512',512],['icon-maskable',512,true],['apple-touch-icon',180],['favicon-32',32]]) {
  const svg = mask ? original.replace('<rect', '<rect').replace('rx="16"', 'rx="0"').replace('<path', '<g transform="translate(8 8) scale(.75)"><path').replace('</svg>', '</g></svg>') : original;
  await writeFile('public/'+name+'.png', new Resvg(svg, {fitTo:{mode:'width',value:size},background:'#143628'}).render().asPng());
}
