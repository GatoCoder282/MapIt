import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dockerGeneratorArgs } from './openapi-generator-docker.mjs';

test('la selección real de plataforma conserva la identidad del proceso Linux', () => {
  const args = dockerGeneratorArgs('/workspace', '7.26.0');
  const index = args.indexOf('--user');
  if (process.platform === 'linux') {
    assert.notEqual(index, -1);
    assert.equal(args[index + 1], `${process.getuid()}:${process.getgid()}`);
  } else {
    assert.equal(index, -1);
  }
});

test('Linux genera con el UID y GID del caller, incluso si difieren', () => {
  assert.deepEqual(
    dockerGeneratorArgs('/workspace', '7.26.0', {
      platform: 'linux',
      uid: 1001,
      gid: 1002,
    }),
    [
      'run',
      '--rm',
      '--user',
      '1001:1002',
      '-v',
      '/workspace:/local',
      'openapitools/openapi-generator-cli:v7.26.0',
    ],
  );
});

test('Windows conserva el bind mount y no necesita APIs POSIX de identidad', () => {
  assert.deepEqual(
    dockerGeneratorArgs('R:\\MapIt', '7.26.0', {
      platform: 'win32',
      uid: undefined,
      gid: undefined,
    }),
    ['run', '--rm', '-v', 'R:\\MapIt:/local', 'openapitools/openapi-generator-cli:v7.26.0'],
  );
});

test('otros hosts conservan el comportamiento existente', () => {
  const args = dockerGeneratorArgs('/workspace', '7.26.0', {
    platform: 'darwin',
    uid: 501,
    gid: 20,
  });
  assert.equal(args.includes('--user'), false);
});

test('Linux rechaza identidades inválidas en lugar de usar root por omisión', () => {
  for (const value of [-1, NaN, Infinity, '1001']) {
    assert.throws(
      () =>
        dockerGeneratorArgs('/workspace', '7.26.0', {
          platform: 'linux',
          uid: value,
          gid: 1002,
        }),
      /UID\/GID/,
    );
    assert.throws(
      () =>
        dockerGeneratorArgs('/workspace', '7.26.0', {
          platform: 'linux',
          uid: 1001,
          gid: value,
        }),
      /UID\/GID/,
    );
  }
});
