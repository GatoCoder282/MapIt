import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dockerUserArgs } from './_lib.mjs';

test('el contenedor de Docker corre como el usuario del host', (t) => {
  assert.deepEqual(dockerUserArgs(1234, 5678), ['--user', '1234:5678']);
  if (typeof process.getuid === 'function') {
    assert.deepEqual(dockerUserArgs(), ['--user', `${process.getuid()}:${process.getgid()}`]);
  } else {
    t.diagnostic('Windows no expone UID/GID: no se añade --user');
    assert.deepEqual(dockerUserArgs(), []);
  }
});
