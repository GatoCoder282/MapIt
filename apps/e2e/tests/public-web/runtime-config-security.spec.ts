import { expect, test } from '@playwright/test';

test('MAP-339: configuración mínima, recursos privados ausentes y rechazo antes de usar datos inválidos', async ({
  page,
  request,
}) => {
  const response = await request.get('/assets/config.json');
  expect(response.ok()).toBe(true);
  const config = (await response.json()) as Record<string, unknown>;
  const allowed = new Set([
    'apiBaseUrl',
    'wsUrl',
    'unleashProxyUrl',
    'unleashClientKey',
    'environment',
    'logLevel',
    'paymentPreviewEnabled',
    'paymentPublicOrigin',
    'consoleBaseUrl',
  ]);
  expect(Object.keys(config).every((key) => allowed.has(key))).toBe(true);
  expect(await (await request.get('/config.json')).json()).toEqual(config);
  for (const path of ['/.env', '/.git/config', '/private.key']) {
    const privateResponse = await request.get(path);
    // A SPA may return its index; it must never return a configuration object.
    expect(
      privateResponse.status() >= 400 ||
        (privateResponse.headers()['content-type'] ?? '').includes('text/html'),
    ).toBe(true);
  }
  const surface = () => page.getByRole('navigation').first();
  await page.goto('/');
  await expect(surface()).toBeVisible();
  const synthetic = 'map339-synthetic-value';
  const consoleOutput: string[] = [];
  const apiRequests: string[] = [];
  page.on('console', (message) => consoleOutput.push(message.text()));
  page.on('request', (req) => {
    if (req.url().startsWith(String(config['apiBaseUrl']))) apiRequests.push(req.method());
  });
  await page.route('**/assets/config.json', (route) =>
    route.fulfill({ json: { ...config, jwtSecret: synthetic } }),
  );
  const failed = page.waitForEvent('console', {
    predicate: (message) => message.text().includes('app.bootstrap.failed'),
  });
  await page.reload();
  await failed;
  await expect(surface()).toHaveCount(0);
  expect(apiRequests).toHaveLength(0);
  expect(consoleOutput.join(' ')).not.toContain(synthetic);
  await page.unroute('**/assets/config.json');
  await page.reload();
  await expect(surface()).toBeVisible();
});
