import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync('src/styles.css', 'utf8');
const darkTokens = Object.fromEntries([...css.matchAll(/:root\.dark\s*\{([^}]+)\}/g)]
  .flatMap(([, block]) => [...block.matchAll(/--([\w-]+):\s*#([\da-f]{6})\b/gi)].map(([, key, color]) => [key, color])));
function luminance(hex) {
  const [red, green, blue] = hex.match(/../g).map(pair => {
    const channel = parseInt(pair, 16) / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  return .2126 * red + .7152 * green + .0722 * blue;
}
const surfaces = ['canvas', 'panel', 'surface-raised', 'soft', 'forest'];
const text = ['text', 'muted', 'text-subtle', 'icon-income', 'icon-expense', 'icon-warning', 'icon-info'];
const checks = [...text.flatMap(foreground => surfaces.map(background => [foreground, background, 4.5])),
  ['lime-text', 'lime', 4.5], ...surfaces.flatMap(surface => [['border-control', surface, 3], ['focus-ring', surface, 3]])];
let minimum = Infinity;
for (const [foreground, background, threshold] of checks) {
  const colors = [foreground, background].map(key => luminance(darkTokens[key]));
  const ratio = (Math.max(...colors) + .05) / (Math.min(...colors) + .05);
  assert.ok(ratio >= threshold, `${foreground}/${background}: ${ratio.toFixed(2)} < ${threshold}`);
  if (threshold === 4.5) minimum = Math.min(minimum, ratio);
}
console.log(`${checks.length} pasangan lulus. Kontras teks terendah ${minimum.toFixed(2)}:1.`);
