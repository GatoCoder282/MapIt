import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  localPublicConfig,
  validatePublicConfig,
} from '../../libs/api-client/src/lib/public-runtime-config.ts';
import { buildConfig } from './frontend-config.mjs';

test('ambas apps aceptan la allowlist mínima y los entornos desplegados', () => {
  for (const app of ['console', 'public-web']) {
    assert.deepEqual(validatePublicConfig(app, localPublicConfig(app)), localPublicConfig(app));
    for (const environment of ['staging', 'production']) {
      const generated = buildConfig(app, {
        API_BASE_URL: 'https://api.example/api/v1',
        CONSOLE_BASE_URL: 'https://console.example',
        APP_ENV: environment,
        PUBLIC_WEB_URL: 'https://public.example',
      });
      assert.equal(validatePublicConfig(app, generated, false).environment, environment);
    }
  }
});

test('rechaza todo campo desconocido o privado, incluidos objetos privilegiados y tipos inválidos', () => {
  const base = localPublicConfig('console');
  for (const property of [
    'jwtSecret',
    'password',
    'DB_URL',
    'privateKey',
    'tenantId',
    '__proto__',
    'constructor',
    'extra',
  ]) {
    const input = JSON.parse(JSON.stringify(base));
    Object.defineProperty(input, property, { value: 'synthetic-value', enumerable: true });
    assert.throws(
      () => validatePublicConfig('console', input),
      /^Error: Invalid public runtime configuration$/,
    );
  }
  for (const input of [
    null,
    [],
    true,
    {},
    { ...base, apiBaseUrl: 5 },
    { ...base, logLevel: 'TRACE' },
    { ...base, paymentPreviewEnabled: 'true' },
    { ...base, environment: 'unknown' },
    { ...base, mapIncidentThresholds: { critical: 1, urgent: 2, preventive: 3, secret: 4 } },
  ]) {
    assert.throws(() => validatePublicConfig('console', input));
  }
  assert.throws(() =>
    validatePublicConfig('public-web', {
      ...localPublicConfig('public-web'),
      mapIncidentThresholds: {},
    }),
  );
  assert.throws(() =>
    validatePublicConfig('console', { ...base, consoleBaseUrl: 'https://console.example' }),
  );
});

test('bloquea URLs con credenciales, queries, esquemas inseguros y destinos administrativos', () => {
  const base = localPublicConfig('console');
  for (const apiBaseUrl of [
    ['https:/', '/user:pass', '@api.example/api/v1'].join(''),
    'javascript:alert(1)',
    'http://api.example/api/v1',
    'https://api.example/api/v1?token=bad',
    'https://api.example/api/v1#bad',
    'https://api.example/actuator/api/v1',
    'https://api.example/%61dmin/api/v1',
  ])
    assert.throws(() => validatePublicConfig('console', { ...base, apiBaseUrl }));
  assert.throws(() => validatePublicConfig('console', base, false));
  assert.throws(() =>
    validatePublicConfig('console', {
      ...base,
      paymentPublicOrigin: 'https://public.example/path',
    }),
  );
});

test('Unleash público conserva proxy local/frontend, rechaza admin, SDK, pares incompletos y reutilización de secretos servidor', () => {
  const base = localPublicConfig('console');
  const token = 'default:staging.' + 'x'.repeat(32);
  assert.ok(
    validatePublicConfig('console', {
      ...base,
      unleashProxyUrl: 'https://flags.example/api/frontend',
      unleashClientKey: token,
    }),
  );
  assert.ok(
    validatePublicConfig('console', {
      ...base,
      unleashProxyUrl: 'http://localhost:3063/proxy',
      unleashClientKey: 'public-dev-key',
    }),
  );
  for (const [unleashProxyUrl, unleashClientKey] of [
    ['https://flags.example/api/frontend', '*:*.' + 'x'.repeat(32)],
    ['https://flags.example/api/client', token],
    ['https://flags.example/api/admin', token],
    ['https://flags.example/api/frontend', ''],
    ['', token],
    ['https://flags.example/proxy', 'public-dev-key'],
  ])
    assert.throws(() =>
      validatePublicConfig('console', { ...base, unleashProxyUrl, unleashClientKey }),
    );
  assert.throws(() =>
    buildConfig('console', {
      API_BASE_URL: 'https://api.example/api/v1',
      UNLEASH_FRONTEND_URL: 'https://flags.example/api/frontend',
      UNLEASH_FRONTEND_TOKEN: token,
      UNLEASH_API_TOKEN: token,
    }),
  );
});

test('la generación ignora variables privadas y nunca refleja valores inválidos en errores', () => {
  const secret = 'private-' + 'z'.repeat(40);
  const generated = buildConfig('console', {
    API_BASE_URL: 'https://api.example/api/v1',
    JWT_SECRET: secret,
    DB_URL: secret,
    OTHER_PRIVATE: secret,
  });
  assert.ok(!JSON.stringify(generated).includes(secret));
  for (const env of [
    { API_BASE_URL: secret },
    { API_BASE_URL: 'https://api.example/api/v1', APP_ENV: secret },
    { API_BASE_URL: 'https://api.example/api/v1', LOG_LEVEL: secret },
  ]) {
    assert.throws(
      () => buildConfig('console', env),
      (error) => !error.message.includes(secret),
    );
  }
});

test('alcances frontend * y [] son válidos; *:* y tokens de usuario no lo son', () => {
  const base = {
    ...localPublicConfig('console'),
    unleashProxyUrl: 'https://flags.example/api/frontend',
  };
  for (const project of ['default', '*', '[]']) {
    const token = project + ':development.' + 'a'.repeat(56);
    assert.equal(
      validatePublicConfig('console', { ...base, unleashClientKey: token }).unleashClientKey,
      token,
    );
    assert.equal(
      buildConfig('console', {
        API_BASE_URL: 'https://api.example/api/v1',
        UNLEASH_FRONTEND_URL: base.unleashProxyUrl,
        UNLEASH_FRONTEND_TOKEN: token,
      }).unleashClientKey,
      token,
    );
  }
  for (const token of ['*:*.' + 'a'.repeat(56), 'user:' + 'a'.repeat(56)]) {
    assert.throws(() => validatePublicConfig('console', { ...base, unleashClientKey: token }));
  }
});
