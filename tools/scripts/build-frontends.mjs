import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, run, loadEnv } from './_lib.mjs';

loadEnv();
const apps = process.argv[2] ? [process.argv[2]] : ['console', 'public-web'];
if (apps.some((app) => !['console', 'public-web'].includes(app)))
  throw new Error('Invalid frontend application');
const verify = (args) => {
  const status = run(
    process.execPath,
    [join(ROOT, 'tools/scripts/check-client-security.mjs'), ...args],
    { allowFailure: true },
  );
  if (status) process.exit(status);
};
verify(['--sources', ...(existsSync(join(ROOT, '.git')) ? ['--repo'] : [])]);
for (const app of apps) {
  const status = run('pnpm', ['exec', 'ng', 'build', app], { allowFailure: true });
  if (status) process.exit(status);
  verify(['--dist', '--app', app]);
}
