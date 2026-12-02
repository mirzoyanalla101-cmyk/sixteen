// Run after `npm run build`: make sure nothing secret was bundled into dist/.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const PATTERNS = [/postgres(ql)?:\/\//i, /DATABASE_URL/, /npg_[A-Za-z0-9]{8,}/, /sk-[A-Za-z0-9]{20,}/];
const hits = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else {
      const text = readFileSync(p, 'utf8');
      for (const re of PATTERNS) if (re.test(text)) hits.push(`${p}: ${re}`);
    }
  }
}

if (!existsSync('dist')) {
  console.log('No dist/ yet: run `npm run build` first.');
  process.exit(0);
}
walk('dist');
if (hits.length) {
  console.error(`Possible secrets in the bundle:\n${hits.join('\n')}`);
  process.exit(1);
}
console.log('No secrets found in dist/.');
