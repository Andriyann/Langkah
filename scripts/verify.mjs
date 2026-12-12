import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
for (const name of readdirSync(new URL('.', import.meta.url)).filter(file => /^verify-.*\.mjs$/.test(file)).sort()) {
  execFileSync(process.execPath, ['scripts/' + name], { stdio: 'inherit' });
}
