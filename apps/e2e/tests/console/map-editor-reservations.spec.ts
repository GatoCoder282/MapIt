import { expect, test } from '@playwright/test';
import { companyAdminFixture } from './company-admin-fixture';

const API = process.env['API_BASE_URL'] ?? 'http://localhost:8080/api/v1';

/** HU-4.01/HU-5.01: el editor nunca copia el estado operativo ni se bloquea con
 * una mesa que tiene reservas activas. */
test('copia el diseño de una mesa reservada y restaura la mesa cuando el servidor rechaza su baja', async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(180_000);
  const company = await companyAdminFixture(request);
  const login = await request.post(API + '/auth/global-login', {
    data: { email: company.email, password: company.password },
  });
  expect(login.ok()).toBe(true);
  const session = (await login.json()) as { accessToken: string };
  const headers = { Authorization: 'Bearer ' + session.accessToken };
  const create = async (path: string, data: Record<string, unknown>) => {
    const response = await request.post(API + path, { headers, data });
    expect(response.status(), await response.text()).toBe(201);
    return ((await response.json()) as { id: string }).id;
  };
  const floor = await create(`/establishments/${company.venueId}/floors`, {
    name: 'Planta reservas',
  });
  const sector = await create(`/floors/${floor}/sectors`, {
    name: 'Salón',
    slug: 'salon',
    maxCapacity: 40,
  });
  const table = await create(`/sectors/${sector}/elements`, {
    type: 'TABLE',
    label: 'Mesa reservada',
    capacity: 4,
    x: 344,
    y: 244,
    width: 112,
    height: 112,
  });
  const person = await create('/people', { fullName: 'Cliente reservas', phone: '+59170088888' });
  const start = Date.now() + 3_600_000;
  const reservation = await create(`/establishments/${company.venueId}/reservations`, {
    personId: person,
    spaceElementIds: [table],
    startsAt: new Date(start).toISOString(),
    endsAt: new Date(start + 90 * 60_000).toISOString(),
    partySize: 2,
  });

  await page.addInitScript(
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
    { session, company, origin: new URL(baseURL!).origin },
  );
  await page.route('**/assets/config.json', async (route) => {
    const response = await route.fetch();
    const config = (await response.json()) as Record<string, unknown>;
    await route.fulfill({
      response,
      json: { ...config, apiBaseUrl: API, unleashProxyUrl: '', unleashClientKey: '' },
    });
  });

  const save = async () => {
    const pending = page.waitForResponse(
      (response) => response.request().method() === 'PUT' && response.url().includes('/layout'),
    );
    await page.getByTestId('map-save').click();
    return pending;
  };

  await page.goto(`/spaces/editor/${sector}?floorId=${floor}`);
  await page.getByTestId('map-elements-tab').click();
  const rows = page.getByTestId('map-element-row');
  const reservedRow = rows.filter({ hasText: 'Mesa reservada' });
  await expect(reservedRow).toHaveCount(1);

  // 1) Copiar y pegar la mesa reservada y mover la original: la copia nace
  //    DISPONIBLE, la reserva sigue anclada a la mesa original y se guarda.
  await reservedRow.click();
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Control+v');
  await expect(rows).toHaveCount(2);
  const x = page.getByTestId('map-element-x');
  // La copia queda seleccionada: espera a que la tarjeta refleje su geometría,
  // si no se renombra o mueve la mesa equivocada (la carta llega tarde al DOM).
  await expect(x).toHaveValue('368');
  await page.getByTestId('element-metadata-label').fill('Mesa copia');
  await page.getByTestId('element-metadata-label').blur();
  await expect(rows.filter({ hasText: 'Mesa copia' })).toHaveCount(1);
  await rows.filter({ hasText: 'Mesa reservada' }).click();
  await expect(page.getByTestId('element-metadata-label')).toHaveValue('Mesa reservada');
  await expect(x).toHaveValue('344');
  await x.fill('384');
  await x.blur();
  expect((await save()).status()).toBe(200);
  await expect(page.getByRole('alert')).toHaveCount(0);

  const elements = (await (
    await request.get(API + `/sectors/${sector}/elements`, { headers })
  ).json()) as Array<{ id: string; label: string; state: string; x: number }>;
  expect(elements).toHaveLength(2);
  expect(elements.find(({ id }) => id === table)?.label).toBe('Mesa reservada');
  expect(elements.find(({ id }) => id === table)?.x).toBe(384);
  expect(elements.find(({ label }) => label === 'Mesa copia')?.state).toBe('AVAILABLE');
  const keptResponse = await request.get(
    API + `/establishments/${company.venueId}/reservations/${reservation}`,
    { headers },
  );
  expect(keptResponse.status()).toBe(200);
  const kept = (await keptResponse.json()) as { reservation: { spaceElementIds: string[] } };
  expect(kept.reservation.spaceElementIds).toContain(table);

  // 2) Borrar la mesa con reserva: el servidor lo rechaza y el editor la restaura.
  await rows.filter({ hasText: 'Mesa reservada' }).click();
  page.once('dialog', (dialog) => void dialog.accept());
  await page.keyboard.press('Delete');
  await expect(rows).toHaveCount(1);
  expect((await save()).status()).toBe(409);
  await expect(page.getByRole('alert')).toContainText('reservas activas');
  await expect(rows.filter({ hasText: 'Mesa reservada' })).toHaveCount(1);

  // 3) El editor sigue utilizable: copiar y pegar de nuevo vuelve a guardarse.
  await rows.filter({ hasText: 'Mesa reservada' }).click();
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Control+v');
  await expect(rows).toHaveCount(3);
  expect((await save()).status()).toBe(200);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
