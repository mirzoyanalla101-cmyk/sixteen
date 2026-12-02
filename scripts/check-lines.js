// Fails if any source file is longer than the agreed ~150 lines.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const LIMIT = 150;
const ROOTS = ['src', 'api', 'scripts'];
const EXT = /\.(js|jsx|css)$/;
const bad = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (EXT.test(name)) {
      const lines = readFileSync(p, 'utf8').split('\n').length;
      if (lines > LIMIT) bad.push(`${p}: ${lines} lines`);
    }
  }
}

ROOTS.forEach(walk);
if (bad.length) {
  console.error(`Files over ${LIMIT} lines:\n${bad.join('\n')}`);
  process.exit(1);
}
console.log(`All files under ${LIMIT} lines.`);
