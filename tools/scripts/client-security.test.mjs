import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { localPublicConfig } from '../../libs/api-client/src/lib/public-runtime-config.ts';
import { inspectText, scanFiles, scanPublicDirectory } from './check-client-security.mjs';
import { ROOT } from './_lib.mjs';

test('el scanner cubre claves, credenciales, mapas de fuente y secretos servidor conocidos sin falsos positivos de token frontend', () => {
  const token = 'default:staging.' + 'f'.repeat(32);
  assert.deepEqual(inspectText(JSON.stringify({ unleashClientKey: token })), []);
  assert.ok(inspectText('gh' + 'p_' + 'a'.repeat(36)).includes('github-token'));
  assert.ok(inspectText('AK' + 'IA' + 'X'.repeat(16)).includes('aws-key'));
  assert.ok(inspectText('sk_' + 'live_' + 'b'.repeat(30)).includes('provider-secret'));
  assert.ok(
    inspectText(
      '-----BEGIN ' + 'PRIVATE KEY-----\n' + 'a'.repeat(40) + '\n-----END PRIVATE KEY-----',
    ).includes('private-key'),
  );
  assert.ok(
    inspectText(['https:/', '/someone:synthetic', '@host.example'].join('')).includes(
      'credential-url',
    ),
  );
  const secret = 'opaque-' + 'p'.repeat(30);
  assert.ok(
    inspectText(JSON.stringify({ sourcesContent: [secret] }), {
      env: { JWT_SECRET: secret },
    }).includes('server-environment-value'),
  );
  assert.deepEqual(
    inspectText('postgres://${DB_USER}:${DB_PASSWORD}@database', { publicAsset: false }),
    [],
  );
  assert.ok(inspectText('postgres://${DB_USER}:${DB_PASSWORD}@database').length);
});

test('el verificador CLI falla intencionadamente con artefactos contaminados y no imprime el secreto', () => {
  const directory = mkdtempSync(join(tmpdir(), 'map339-'));
  const secret = 'gh' + 'p_' + 'q'.repeat(36);
  try {
    mkdirSync(join(directory, 'assets'));
    writeFileSync(
      join(directory, 'assets/config.json'),
      JSON.stringify(localPublicConfig('console')),
    );
    assert.deepEqual(scanPublicDirectory(directory, 'console'), []);
    writeFileSync(join(directory, 'main.js.map'), JSON.stringify({ sourcesContent: [secret] }));
    const cli = spawnSync(
      process.execPath,
      ['tools/scripts/check-client-security.mjs', '--root', directory, '--app', 'console'],
      { cwd: ROOT, encoding: 'utf8' },
    );
    assert.equal(cli.status, 1);
    assert.ok(!`${cli.stdout}${cli.stderr}`.includes(secret));
    assert.ok(cli.stderr.includes('github-token'));
    writeFileSync(
      join(directory, 'assets/config.json'),
      JSON.stringify({ ...localPublicConfig('console'), privateConfig: 'forbidden' }),
    );
    assert.ok(
      scanPublicDirectory(directory, 'console').some(
        (finding) => finding.code === 'invalid-public-config',
      ),
    );
  } finally {
    assert.ok(resolve(directory).startsWith(resolve(tmpdir()) + sep + 'map339-'));
    rmSync(directory, { recursive: true, force: true });
  }
});

test('la ruta legacy debe ser idéntica y los artefactos ausentes no producen falsos éxitos', () => {
  const directory = mkdtempSync(join(tmpdir(), 'map339-'));
  try {
    mkdirSync(join(directory, 'assets'));
    writeFileSync(
      join(directory, 'assets/config.json'),
      JSON.stringify(localPublicConfig('public-web')),
    );
    assert.ok(
      scanPublicDirectory(directory, 'public-web').some((f) => f.code === 'legacy-config-missing'),
    );
    writeFileSync(join(directory, 'config.json'), JSON.stringify(localPublicConfig('public-web')));
    assert.deepEqual(scanPublicDirectory(directory, 'public-web'), []);
    writeFileSync(join(directory, '.env'), 'PRIVATE_CONFIG=synthetic');
    assert.ok(
      scanPublicDirectory(directory, 'public-web').some((f) => f.code === 'private-resource'),
    );
  } finally {
    assert.ok(resolve(directory).startsWith(resolve(tmpdir()) + sep + 'map339-'));
    rmSync(directory, { recursive: true, force: true });
  }
  assert.throws(() => scanPublicDirectory(join(directory, 'missing'), 'console'));
});

test('escanea contenido JSON escapado y artefactos comprimidos', () => {
  const directory = mkdtempSync(join(tmpdir(), 'map339-'));
  try {
    mkdirSync(join(directory, 'assets'));
    writeFileSync(
      join(directory, 'assets/config.json'),
      JSON.stringify(localPublicConfig('console')),
    );
    const synthetic = 'gh' + 'p_' + 'r'.repeat(36);
    writeFileSync(join(directory, 'main.js.gz'), gzipSync(synthetic));
    writeFileSync(join(directory, 'main.js.br'), brotliCompressSync(synthetic));
    const escaped = [...synthetic]
      .map((character) => '\\u' + character.charCodeAt(0).toString(16).padStart(4, '0'))
      .join('');
    writeFileSync(join(directory, 'main.js.map'), '{"sourcesContent":["' + escaped + '"]}');
    const findings = scanPublicDirectory(directory, 'console');
    assert.ok(findings.some((f) => f.file.endsWith('.gz') && f.code === 'github-token'));
    assert.ok(findings.some((f) => f.file.endsWith('.br') && f.code === 'github-token'));
    assert.ok(findings.some((f) => f.file.endsWith('.map') && f.code === 'github-token'));
    writeFileSync(join(directory, 'broken.js.map'), '{');
    assert.ok(
      scanPublicDirectory(directory, 'console').some((f) => f.code === 'invalid-json-resource'),
    );
  } finally {
    assert.ok(resolve(directory).startsWith(resolve(tmpdir()) + sep + 'map339-'));
    rmSync(directory, { recursive: true, force: true });
  }
});

test('JSONC de herramientas no es configuración cliente, pero sigue bajo escaneo de credenciales', () => {
  const directory = mkdtempSync(join(tmpdir(), 'map339-'));
  try {
    const file = join(directory, 'tsconfig.app.json');
    writeFileSync(file, '{\n // comentario válido JSONC\n "compilerOptions": {}\n}');
    assert.deepEqual(scanFiles([file], { publicAsset: false }), []);
    assert.ok(
      scanFiles([file], { app: 'console' }).some((f) => f.code === 'invalid-json-resource'),
    );
    writeFileSync(file, '// ' + 'gh' + 'p_' + 's'.repeat(36));
    assert.ok(scanFiles([file], { publicAsset: false }).some((f) => f.code === 'github-token'));
  } finally {
    assert.ok(resolve(directory).startsWith(resolve(tmpdir()) + sep + 'map339-'));
    rmSync(directory, { recursive: true, force: true });
  }
});
