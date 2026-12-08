import { expect, test, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { companyAdminFixture } from './company-admin-fixture';

const API = process.env['API_BASE_URL'] ?? 'http://localhost:8080/api/v1';

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'tablet-1024', width: 1024, height: 768 },
  { name: 'desktop-1440', width: 1440, height: 900 },
] as const;

async function assertNoHorizontalOverflow(page: Page, width: number): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(width);
}

async function assertValidCanvasBounds(
  page: Page,
  testId: 'monitor-canvas' | 'map-canvas',
): Promise<{ width: number; height: number }> {
  const locator = page.getByTestId(testId);
  await expect(locator).toBeVisible();
  let bounds: { width: number; height: number } | null = null;
  await expect
    .poll(async () => {
      const box = await locator.boundingBox();
      bounds = box ? { width: box.width, height: box.height } : null;
      return Boolean(bounds && bounds.width >= 240 && bounds.height >= 200);
    })
    .toBe(true);
  return bounds!;
}

test('Monitor y Editor son responsivos en móvil, tablet y escritorio y conservan estado al redimensionar', async ({
  page,
  request,
  baseURL,
}, testInfo) => {
  test.setTimeout(150_000);
  const screenshotDir = process.env['MAPIT_RESPONSIVE_SCREENSHOTS'];
  if (screenshotDir) await mkdir(screenshotDir, { recursive: true });

  const company = await companyAdminFixture(request);
  const login = await request.post(API + '/auth/global-login', {
    data: { email: company.email, password: company.password },
  });
  expect(login.ok()).toBe(true);
  const session = (await login.json()) as { accessToken: string };
  const headers = { Authorization: 'Bearer ' + session.accessToken };
  const create = async (path: string, data: Record<string, unknown>) => {
    const response = await request.post(API + path, { headers, data });
    expect(response.status(), path).toBe(201);
    return ((await response.json()) as { id: string }).id;
  };

  const floor = await create(`/establishments/${company.venueId}/floors`, { name: 'Piso 1' });
  const sector = await create(`/floors/${floor}/sectors`, {
    name: 'Salón principal',
    slug: 'salon-responsive',
    maxCapacity: 40,
  });
  const elementPath = `/sectors/${sector}/elements`;
  const tableId = await create(elementPath, {
    type: 'TABLE',
    label: 'Mesa 06',
    capacity: 4,
    x: 344,
    y: 244,
    width: 112,
    height: 112,
  });
  await Promise.all([
    create(elementPath, {
      type: 'TABLE',
      label: 'Mesa 01',
      capacity: 4,
      x: 164,
      y: 96,
      width: 112,
      height: 112,
      initialState: 'CLEANING',
    }),
    create(elementPath, {
      type: 'TABLE',
      label: 'Mesa 04',
      capacity: 4,
      x: 524,
      y: 244,
      width: 112,
      height: 112,
      initialState: 'OCCUPIED',
    }),
    create(elementPath, {
      type: 'BAR',
      x: 48,
      y: 220,
      width: 66,
      height: 240,
    }),
  ]);

  if (process.env['API_BASE_URL']) {
    const wsUrl = new URL('/ws', API);
    wsUrl.protocol = wsUrl.protocol === 'https:' ? 'wss:' : 'ws:';
    await page.route('**/assets/config.json', async (route) => {
      const response = await route.fetch();
      const config = (await response.json()) as Record<string, unknown>;
      await route.fulfill({
        response,
        json: { ...config, apiBaseUrl: API, wsUrl: wsUrl.toString() },
      });
    });
  }

  await page.addInitScript(
    ({ slug, venueId, selectionKey, session, origin }) => {
      if (location.origin !== origin) return;
      sessionStorage.setItem(
        'mapit.auth.session',
        JSON.stringify({ ...session, tenantSlug: slug }),
      );
      localStorage.setItem(selectionKey, venueId);
    },
    {
      slug: company.slug,
      venueId: company.venueId,
      session,
      selectionKey: `mapit.establishment.${company.tenantId}.${company.userId}`,
      origin: new URL(baseURL!).origin,
    },
  );

  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  const capture = async (fileName: string, fullPage = false) => {
    const target = screenshotDir ? join(screenshotDir, fileName) : testInfo.outputPath(fileName);
    await page.screenshot({ path: target, fullPage, animations: 'disabled' });
  };

  // ── 1. Monitor (/map) across mobile, tablet and desktop ──────────────────
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/map?floorId=${floor}&sectorId=${sector}`);
  await expect(page.getByRole('heading', { name: 'Mapa', exact: true })).toBeVisible({
    timeout: 30_000,
  });
  // Mesa 06 (TABLE) + BAR are both reservable and default to AVAILABLE.
  await expect(page.getByTestId('monitor-count-AVAILABLE')).toHaveText('2');

  // Select central table and verify zoom/fit controls + options panel in mobile.
  await assertValidCanvasBounds(page, 'monitor-canvas');
  await page.getByRole('button', { name: 'Acercar', exact: true }).click();
  await page.getByRole('button', { name: 'Ajustar a pantalla', exact: true }).click();
  await page.getByRole('group', { name: 'Plano del sector' }).press('Enter');
  const monitorPanel = page.getByRole('tabpanel');
  await expect(monitorPanel).toBeVisible();
  await expect(monitorPanel.getByRole('heading', { name: /Mesa 0[146]/ })).toBeVisible();
  const selectedMonitorHeading = (await monitorPanel.getByRole('heading').first().textContent())!;

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await assertNoHorizontalOverflow(page, vp.width);
    await assertValidCanvasBounds(page, 'monitor-canvas');
    // Selection survives every resize/orientation change (AC #6).
    await expect(
      monitorPanel.getByRole('heading', { name: selectedMonitorHeading.trim() }),
    ).toBeVisible();
    if (vp.name === 'mobile-390' || vp.name === 'tablet-768' || vp.name === 'desktop-1440') {
      await capture(`monitor-${vp.name}.png`, vp.name === 'mobile-390');
    }
  }

  // Toggle options panel closed and reopened; canvas bounds stay valid.
  const optionsToggle = page.getByRole('button', { name: 'Opciones', exact: true });
  await optionsToggle.click();
  await expect(optionsToggle).toHaveAttribute('aria-expanded', 'false');
  await assertValidCanvasBounds(page, 'monitor-canvas');
  await optionsToggle.click();
  await expect(optionsToggle).toHaveAttribute('aria-expanded', 'true');
  await assertValidCanvasBounds(page, 'monitor-canvas');

  // ── 2. Editor (/spaces/editor/:sectorId) across mobile, tablet and desktop ─
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/spaces/editor/${sector}?floorId=${floor}`);
  await expect(page.getByRole('heading', { name: 'Editar distribución', exact: true })).toBeVisible(
    {
      timeout: 30_000,
    },
  );

  // On mobile initial load, canvas is immediately visible and panels start collapsed.
  await assertNoHorizontalOverflow(page, 390);
  await assertValidCanvasBounds(page, 'map-canvas');
  const structureToggle = page.getByTestId('map-toggle-structure');
  const propertiesToggle = page.getByTestId('map-toggle-properties');
  await expect(structureToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(propertiesToggle).toHaveAttribute('aria-expanded', 'false');
  await capture('editor-mobile-390-canvas.png');

  // Open elements list, select Mesa 06, enter unsaved geometry draft.
  await page.getByTestId('map-elements-tab').click();
  await expect(structureToggle).toHaveAttribute('aria-expanded', 'true');
  await page.getByTestId('map-element-row').filter({ hasText: 'Mesa 06' }).click();
  await expect(propertiesToggle).toHaveAttribute('aria-expanded', 'true');
  const xInput = page.getByTestId('map-element-x');
  await expect(xInput).toBeVisible();
  await xInput.fill('360');
  await xInput.blur();
  await expect(page.getByTestId('map-save')).toBeEnabled();

  // Zoom, pan toggle, and fit controls remain usable.
  await page.getByRole('button', { name: 'Acercar', exact: true }).click();
  await page.getByRole('button', { name: 'Mover el plano', exact: true }).click();
  await page.getByRole('button', { name: 'Mover el plano', exact: true }).press('Tab');
  await page.getByRole('button', { name: 'Ajustar a pantalla', exact: true }).click();

  // Resize across mobile portrait/landscape, tablet portrait/landscape, and desktop without losing selection or draft.
  const editorViewports = [
    ...VIEWPORTS,
    { name: 'mobile-landscape-844x390', width: 844, height: 390 },
  ] as const;
  for (const vp of editorViewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await assertNoHorizontalOverflow(page, vp.width);
    await assertValidCanvasBounds(page, 'map-canvas');
    await expect(xInput).toHaveValue('360');
    await expect(page.getByTestId('map-save')).toBeEnabled();
    if (vp.name === 'mobile-390' || vp.name === 'tablet-768' || vp.name === 'desktop-1440') {
      await capture(`editor-${vp.name}.png`, vp.name === 'mobile-390');
    }
  }

  // Collapse and reopen panels on desktop; canvas stays valid and draft persists.
  await page.setViewportSize({ width: 1440, height: 900 });
  await structureToggle.click();
  await propertiesToggle.click();
  await assertValidCanvasBounds(page, 'map-canvas');
  await structureToggle.click();
  await propertiesToggle.click();
  await expect(xInput).toHaveValue('360');

  // Persist the draft and confirm backend stored the updated coordinate.
  const [saved] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        new URL(response.url()).pathname.endsWith(`/sectors/${sector}/layout`),
    ),
    page.getByTestId('map-save').click(),
  ]);
  expect(saved.status()).toBe(200);
  const elementsResp = await request.get(API + elementPath, { headers });
  expect(elementsResp.ok()).toBe(true);
  const stored = ((await elementsResp.json()) as Array<{ id: string; x: number }>).find(
    (item) => item.id === tableId,
  );
  expect(stored?.x).toBe(360);

  expect(pageErrors).toEqual([]);
});
