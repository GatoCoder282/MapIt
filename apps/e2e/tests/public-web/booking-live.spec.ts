import { expect, test, type Page } from '@playwright/test';
import { companyAdminFixture } from '../console/company-admin-fixture';

const API = process.env['API_BASE_URL'] ?? 'http://localhost:8080/api/v1';
const CONSOLE = process.env['CONSOLE_URL'] ?? 'http://localhost:4200';

test('reserva anónima real desde la web pública y mesa reservada en la consola', async ({
  page,
  request,
  context,
}, testInfo) => {
  test.setTimeout(120_000);
  const company = await companyAdminFixture(request);
  const login = await request.post(API + '/auth/global-login', {
    data: { email: company.email, password: company.password },
  });
  expect(login.ok()).toBe(true);
  const session = (await login.json()) as { accessToken: string };
  const headers = { Authorization: `Bearer ${session.accessToken}` };
  const create = async (path: string, data: Record<string, unknown>) => {
    const response = await request.post(API + path, { headers, data });
    expect(response.status(), await response.text()).toBe(201);
    return ((await response.json()) as { id: string }).id;
  };
  const floor = await create(`/establishments/${company.venueId}/floors`, {
    name: 'Planta pública',
  });
  const sector = await create(`/floors/${floor}/sectors`, {
    name: 'Salón público',
    slug: 'salon-publico',
    maxCapacity: 20,
  });
  const table = await create(`/sectors/${sector}/elements`, {
    type: 'TABLE',
    label: 'Mesa pública',
    capacity: 4,
    x: 344,
    y: 244,
    width: 112,
    height: 112,
  });
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/La_Paz' }).format(
    new Date(Date.now() + 86_400_000),
  );
  const scope = `/public/tenants/${company.slug}/establishments/sede`;
  const configure = async (target: Page) =>
    target.route('**/assets/config.json', async (route) => {
      const response = await route.fetch();
      const config = (await response.json()) as Record<string, unknown>;
      await route.fulfill({
        response,
        json: { ...config, apiBaseUrl: API, unleashProxyUrl: '', unleashClientKey: '' },
      });
    });
  await configure(page);
  await page.goto(`/elegir-espacio/${company.slug}/sede?date=${date}&startTime=18:00`);
  await expect(page.getByTestId(`space-${table}`)).toBeVisible({ timeout: 30_000 });
  await page.getByTestId(`space-${table}`).click();
  await page.getByTestId('availability-continue').click();
  await expect(page.getByLabel('Nombre completo')).toBeEnabled({ timeout: 15_000 });
  await page.getByLabel('Nombre completo').fill('Visitante Reserva Pública');
  await page.getByLabel('Correo electrónico').fill(`cliente-${company.slug}@mapit.test`);
  await page.getByLabel('Prefijo de país').selectOption('+591');
  await page.getByLabel('Número de celular').fill('70012345');
  const reservationUrl = API + scope + '/reservations';
  let savedBody = '';
  await page.route(reservationUrl, async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    const response = await route.fetch({ maxRedirects: 0 });
    // Captura la respuesta real antes de que la SPA navegue al pago.
    savedBody = await response.text();
    await route.fulfill({ response, body: savedBody });
  });
  const savedResponse = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url() === reservationUrl,
  );
  await page.getByRole('button', { name: 'Confirmar reserva', exact: true }).click();
  const saved = await savedResponse;
  expect(saved.status(), savedBody).toBe(201);
  expect(saved.request().headers()['authorization']).toBeUndefined();
  const reservation = JSON.parse(savedBody) as { id: string; status: string };
  expect(reservation.status).toBe('CREATED');
  await expect(page).toHaveURL(new RegExp(`/pago/${company.slug}/sede/${reservation.id}`), {
    timeout: 15_000,
  });
  await expect(page.getByTestId('checkout-summary')).toContainText('Mesa pública', {
    timeout: 15_000,
  });
  await expect(page).not.toHaveURL(/login/);
  await page.screenshot({
    path: testInfo.outputPath('public-reservation-created.png'),
    fullPage: true,
  });
  const publicPayload: unknown = saved.request().postDataJSON();
  const duplicate = await request.post(API + scope + '/reservations', { data: publicPayload });
  expect(duplicate.status(), await duplicate.text()).toBe(409);
  const persisted = await request.get(API + `/reservations?establishmentId=${company.venueId}`, {
    headers,
  });
  expect(persisted.ok()).toBe(true);
  const records = (await persisted.json()) as {
    id: string;
    status: string;
    createdBy?: string | null;
  }[];
  const stored = records.find((item) => item.id === reservation.id);
  expect(stored).toMatchObject({ id: reservation.id, status: 'CREATED' });
  expect(stored?.createdBy ?? null).toBeNull();

  const staff = await context.newPage();
  await staff.setViewportSize({ width: 1440, height: 1000 });
  await staff.addInitScript(
    ({ session, company, origin }) => {
      if (location.origin !== origin) return;
      sessionStorage.setItem(
        'mapit.auth.session',
        JSON.stringify({ ...session, tenantSlug: company.slug }),
      );
      localStorage.setItem(
        `mapit.establishment.${company.tenantId}.${company.userId}`,
        company.venueId,
      );
    },
    { session, company, origin: new URL(CONSOLE).origin },
  );
  await configure(staff);
  await staff.goto(`${CONSOLE}/map?floorId=${floor}&sectorId=${sector}`);
  await expect(staff.getByRole('heading', { name: 'Mapa', exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(staff.getByTestId('monitor-count-RESERVED')).toHaveText('1');
  await expect(staff.getByTestId('monitor-count-AVAILABLE')).toHaveText('0');
  await staff.getByRole('group', { name: 'Plano del sector', exact: true }).press('Enter');
  await staff.getByRole('button', { name: 'Ver reserva', exact: true }).click();
  await expect(staff.getByText('Visitante Reserva Pública', { exact: true })).toBeVisible();
  await expect(staff.getByText(reservation.id, { exact: true })).toBeVisible();
  await staff.screenshot({
    path: testInfo.outputPath('public-reservation-in-console.png'),
    fullPage: true,
  });
});
