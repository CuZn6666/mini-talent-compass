import { cpSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

// CAP copies source files and resolves .ts before .js. Ship only compiled
// service implementations, without touching the original srv directory.
const dir = 'gen/srv/srv';
for (const name of readdirSync(dir)) {
  if (!name.endsWith('.ts')) continue;
  if (!existsSync(join(dir, name.replace(/\.ts$/, '.js')))) throw new Error('Missing compiled ' + name);
  unlinkSync(join(dir, name));
}
cpSync('db/data', 'gen/srv/db/data', { recursive: true });
