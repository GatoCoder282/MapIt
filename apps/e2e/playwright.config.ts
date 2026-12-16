import { defineConfig, devices } from '@playwright/test';

/**
 * Configuración de los tests E2E de MapIt.
 *
 * Staff en escritorio/tablet y público anónimo en escritorio/móvil.
 * Incorporación de empresas corre después de las cuatro superficies.
 */
const CONSOLE_URL = process.env['CONSOLE_URL'] ?? 'http://localhost:4200';
const PUBLIC_URL = process.env['PUBLIC_WEB_URL'] ?? 'http://localhost:4300';
const isolatedConsoleTests = /console\/(my-account|notification-center-live)\.spec\.ts/;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,

  // En CI, un `test.only` olvidado haría pasar el pipeline sin correr el resto.
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  workers: process.env['CI'] ? 1 : 2,
  // El stack externo puede tardar más de 5 s en montar Angular tras una recarga.
  expect: { timeout: 15_000 },

  reporter: process.env['CI']
    ? [['html', { open: 'never' }], ['github']]
    : [['html', { open: 'never' }], ['list']],

  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    // RNF07: la consola se usa en tablet durante la operación.
    testIdAttribute: 'data-testid',
  },

  // Baseline única cross-OS: el spec de login fija su propio viewport
  // (1440x900), así que sin {-projectName}/{-platform} console y
  // console-tablet —y win32 y linux— comparten la misma referencia.
  snapshotPathTemplate: '{snapshotDir}/{testFileDir}/{testFileName}-snapshots/{arg}{ext}',

  projects: [
    {
      name: 'console',
      testMatch: /console\/.*\.spec\.ts/,
      testIgnore: isolatedConsoleTests,
      use: { ...devices['Desktop Chrome'], baseURL: CONSOLE_URL },
    },
    {
      name: 'console-tablet',
      testMatch: /console\/.*\.spec\.ts/,
      // Las flags compartidas se ensayan una sola vez o en sus configuraciones seriales.
      testIgnore: [isolatedConsoleTests, /console\/platform-settings\.spec\.ts/],
      // El "modo operación" en recepción se usa en tablet (RNF07): mismo
      // viewport de iPad, con Chromium. El WebKit de Playwright se crashea
      // en el flujo del shell (renderer) y en CI es inestable; el objetivo
      // aquí es probar el viewport, no el motor — el staff usa tablets con Chrome.
      use: {
        ...devices['iPad Pro 11'],
        browserName: 'chromium',
        defaultBrowserType: 'chromium',
        baseURL: CONSOLE_URL,
      },
    },
    {
      name: 'public-web',
      testMatch: /public-web\/.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], baseURL: PUBLIC_URL },
    },
    {
      name: 'public-web-mobile',
      testMatch: /public-web\/.*\.spec\.ts/,
      // El cliente final reserva desde el móvil.
      use: { ...devices['Pixel 7'], baseURL: PUBLIC_URL },
    },
    {
      name: 'business-onboarding',
      testMatch: /business-onboarding\/.*\.spec\.ts/,
      dependencies: ['console', 'console-tablet', 'public-web', 'public-web-mobile'],
      use: { ...devices['Desktop Chrome'], baseURL: PUBLIC_URL },
    },
  ],
});
