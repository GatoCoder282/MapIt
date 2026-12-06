import { lstatSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { gunzipSync, brotliDecompressSync } from 'node:zlib';
import { ROOT, loadEnv } from './_lib.mjs';
import { validatePublicConfig } from '../../libs/api-client/src/lib/public-runtime-config.ts';

// Values and matching source lines are deliberately never returned or logged.
const RULES = [
  [
    'private-key',
    /-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----[\s\S]{20,}?-----END/,
  ],
  ['github-token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/],
  ['aws-key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['provider-secret', /\b(?:sk_live_|sk_test_|rk_live_)[A-Za-z0-9]{16,}\b/],
  ['embedded-jwt', /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{20,}\b/],
  [
    'credential-url',
    /\b(?:https?|postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s"'<>\\/:]+:[^\s"'<>\\/@]+@[A-Za-z0-9_.-]+/i,
  ],
  [
    'private-assignment',
    /["']?(?:jwt_?secret|signing_?key|private_?key|client_?secret|api_?secret|aws_?secret_?access_?key)["']?\s*[:=]\s*["'][A-Za-z0-9_+/.=-]{16,}["']/i,
  ],
];
const PRIVATE_ENV =
  /^(?:MAPIT_)?(?:JWT_SECRET|UNLEASH_(?:ADMIN_TOKEN|API_TOKEN)|(?:POSTGRES|DATABASE|DB|MAPIT_APP_DB|SUPER_ADMIN|SPRING_MAIL|SMTP|PAYMENT_PROVIDER)_(?:PASSWORD|SECRET|TOKEN|API_KEY)|DATABASE_URL|DB_URL|AWS_SECRET_ACCESS_KEY)$/;

export function inspectText(text, { env = {}, publicAsset = true } = {}) {
  const findings = RULES.filter(([code, pattern]) => {
    if (code !== 'credential-url' || publicAsset) return pattern.test(text);
    return [...text.matchAll(new RegExp(pattern.source, 'gi'))].some(
      ([value]) => !value.includes('${') && value !== 'https://user:password@public.example',
    );
  }).map(([code]) => code);
  const admin = text.match(/\*:\*\.[A-Za-z0-9_-]{20,}/g) ?? [];
  if (admin.some((token) => publicAsset || token !== '*:*.unleash-insecure-admin-token'))
    findings.push('unleash-admin-token');
  if (
    publicAsset &&
    Object.entries(env).some(
      ([key, value]) =>
        PRIVATE_ENV.test(key) &&
        typeof value === 'string' &&
        value.length >= 16 &&
        text.includes(value),
    )
  ) {
    findings.push('server-environment-value');
  }
  return [...new Set(findings)];
}

export function scanFiles(files, { app, env = {}, publicAsset = true } = {}) {
  const findings = [];
  for (const file of files) {
    let text;
    try {
      const stat = lstatSync(file);
      if (stat.isSymbolicLink() || !stat.isFile() || stat.size > 64 * 1024 * 1024) {
        findings.push({ file, code: 'unscannable-resource' });
        continue;
      }
      const bytes = readFileSync(file);
      const options = { maxOutputLength: 64 * 1024 * 1024 };
      text = (
        file.endsWith('.gz')
          ? gunzipSync(bytes, options)
          : file.endsWith('.br')
            ? brotliDecompressSync(bytes, options)
            : bytes
      ).toString('utf8');
    } catch {
      findings.push({ file, code: 'unreadable-resource' });
      continue;
    }
    for (const code of inspectText(text, { env, publicAsset })) findings.push({ file, code });
    if (publicAsset && /\.(?:json|map)(?:\.(?:gz|br))?$/.test(file)) {
      try {
        const visit = (value, depth = 0) => {
          if (depth > 128) throw new Error('Resource nesting limit exceeded');
          if (typeof value === 'string')
            for (const code of inspectText(value, { env, publicAsset }))
              findings.push({ file, code });
          else if (value && typeof value === 'object')
            for (const child of Object.values(value)) visit(child, depth + 1);
        };
        visit(JSON.parse(text));
      } catch {
        findings.push({ file, code: 'invalid-json-resource' });
      }
    }
    if (publicAsset && /^(?:\.env(?:\..*)?|.*\.(?:pem|key|p12|pfx))$/i.test(basename(file)))
      findings.push({ file, code: 'private-resource' });
    if (publicAsset && basename(file) === 'config.json') {
      try {
        validatePublicConfig(app, JSON.parse(text));
      } catch {
        findings.push({ file, code: 'invalid-public-config' });
      }
    }
  }
  return findings;
}

function filesUnder(directory) {
  if (!existsSync(directory)) throw new Error('Required public artifact directory is missing');
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = join(directory, entry.name);
    return entry.isDirectory() ? filesUnder(file) : [file];
  });
}

export function scanPublicDirectory(directory, app, env = {}) {
  if (!['console', 'public-web'].includes(app)) throw new Error('Invalid client application');
  const files = filesUnder(directory);
  const findings = scanFiles(files, { app, env });
  const canonical = join(directory, 'assets/config.json');
  if (!existsSync(canonical)) findings.push({ file: canonical, code: 'missing-public-config' });
  if (app === 'public-web') {
    try {
      const legacy = JSON.parse(readFileSync(join(directory, 'config.json'), 'utf8'));
      const current = JSON.parse(readFileSync(canonical, 'utf8'));
      if (JSON.stringify(legacy) !== JSON.stringify(current))
        findings.push({ file: directory, code: 'legacy-config-drift' });
    } catch {
      findings.push({ file: directory, code: 'legacy-config-missing' });
    }
  }
  return findings;
}

function safePath(file, env) {
  let result = relative(ROOT, file).replaceAll('\\', '/');
  if (inspectText(result, { env }).length) return '[REDACTED_RESOURCE]';
  for (const [key, value] of Object.entries(env)) {
    if (PRIVATE_ENV.test(key) && typeof value === 'string' && value.length >= 16)
      result = result.replaceAll(value, '[REDACTED]');
  }
  return result.replace(/[A-Za-z0-9_-]{40,}/g, '[REDACTED]');
}

function main() {
  loadEnv();
  const args = process.argv.slice(2);
  const findings = [];
  const app = args.includes('--app') ? args[args.indexOf('--app') + 1] : undefined;
  if (args.includes('--root'))
    findings.push(
      ...scanPublicDirectory(resolve(args[args.indexOf('--root') + 1]), app, process.env),
    );
  if (args.includes('--sources'))
    for (const name of ['console', 'public-web']) {
      findings.push(...scanPublicDirectory(join(ROOT, 'apps', name, 'public'), name, process.env));
    }
  if (args.includes('--dist'))
    for (const name of app ? [app] : ['console', 'public-web']) {
      findings.push(...scanPublicDirectory(join(ROOT, 'dist', name, 'browser'), name, process.env));
    }
  if (args.includes('--repo')) {
    const listed = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' });
    if (listed.status !== 0) throw new Error('Cannot inspect tracked repository files');
    findings.push(
      ...scanFiles(
        listed.stdout
          .split('\0')
          .filter(Boolean)
          .map((file) => join(ROOT, file)),
        { publicAsset: false },
      ),
    );
  }
  if (!args.some((arg) => ['--sources', '--dist', '--repo', '--root'].includes(arg)))
    throw new Error('Select --sources, --dist, --repo or --root');
  for (const { file, code } of findings)
    console.error(`Client security: ${code} (${safePath(file, process.env)})`);
  if (findings.length) process.exitCode = 1;
  else console.log('Client configuration and credential checks passed');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch {
    console.error('Client security verification could not complete');
    process.exitCode = 1;
  }
}
