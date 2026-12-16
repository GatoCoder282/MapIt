import { expect, test } from '@playwright/test';
import { companyAdminFixture } from './company-admin-fixture';

const API = process.env['API_BASE_URL'] ?? 'http://localhost:8080/api/v1';

test('gestiona una reserva interna: detalle, edición, aceptación, llegada y cancelación', async ({
  page,
  request,
  baseURL,
}, testInfo) => {
  test.setTimeout(120_000);
  const company = await companyAdminFixture(request, 'NIGHTCLUB');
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
    name: 'Planta prueba',
  });
  const sector = await create(`/floors/${floor}/sectors`, {
    name: 'Salón',
    slug: 'salon',
    maxCapacity: 40,
  });
  const table = await create(`/sectors/${sector}/elements`, {
    type: 'TABLE',
    label: 'Mesa gestión',
    capacity: 4,
    x: 344,
    y: 244,
    width: 112,
    height: 112,
  });
  const person = await create('/people', { fullName: 'Cliente gestión', phone: '+59170012345' });
  const start = Date.now() + 3_600_000;
  const booking = async (offset: number) =>
    create(`/establishments/${company.venueId}/reservations`, {
      personId: person,
      spaceElementIds: [table],
      startsAt: new Date(start + offset).toISOString(),
      endsAt: new Date(start + offset + 90 * 60_000).toISOString(),
      partySize: 2,
    });
  const id = await booking(0);
  const path = `/establishments/${company.venueId}/reservations/${id}`;
  const original = await request.get(API + path, { headers });
  expect(original.ok()).toBe(true);
  const originalDetail = (await original.json()) as { updatedAt: string };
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
  const open = async () => {
    await page.goto(`/map?floorId=${floor}&sectorId=${sector}`);
    await expect(page.getByRole('heading', { name: 'Mapa', exact: true })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByTestId('monitor-count-RESERVED')).toHaveText('1');
    const canvas = page.getByRole('group', { name: 'Plano del sector', exact: true });
    await canvas.focus();
    await canvas.press('Enter');
    await page.getByRole('tab', { name: 'Mesa', exact: true }).click({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Ver reserva', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Detalles de la reserva', exact: true }),
    ).toBeVisible();
  };
  await open();
  await expect(page.getByRole('button', { name: 'Aceptar reserva', exact: true })).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('reservation-actions.png'), fullPage: true });
  await expect(
    page.getByText('Reserva próxima. Mesa reservada para el horario indicado.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Registrar llegada', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Editar reserva', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Piso', exact: true })).toBeDisabled();
  await expect(page.getByLabel('Fecha de reserva', { exact: true })).toBeFocused();
  const local = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(Date.now() + 5 * 60_000));
  await page.getByLabel('Fecha de reserva', { exact: true }).fill(local.slice(0, 10));
  await page.getByLabel('Hora de inicio', { exact: true }).fill(local.slice(11));
  await page.getByLabel('Personas', { exact: true }).fill('3');
  await page.getByLabel('Notas', { exact: true }).fill('Junto a la ventana');
  await page.screenshot({ path: testInfo.outputPath('reservation-edit.png'), fullPage: true });
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
  await expect(page.getByText('Cambios guardados.', { exact: true })).toBeVisible();
  await expect(page.getByText('Junto a la ventana', { exact: true })).toBeVisible();
  const stale = await request.post(API + path + '/actions', {
    headers,
    data: { action: 'CONFIRM', expectedUpdatedAt: originalDetail.updatedAt },
  });
  expect(stale.status()).toBe(409);
  await page.getByRole('button', { name: 'Aceptar reserva', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Aceptar reserva', exact: true })).toHaveCount(0);
  const arrival = page.getByRole('button', { name: 'Registrar llegada', exact: true });
  await expect(arrival).toBeEnabled();
  await arrival.click();
  await expect(page.getByTestId('monitor-count-OCCUPIED')).toHaveText('1');
  const arrived = await request.get(API + path, { headers });
  await expect
    .poll(async () => {
      const response = await request.get(API + `/establishments/${company.venueId}/reservations`, {
        headers,
      });
      const result = (await response.json()) as {
        items: { id: string; status: string; checkedIn: boolean }[];
      };
      return result.items.find((item) => item.id === id);
    })
    .toMatchObject({ status: 'ACTIVE', checkedIn: true });
  expect(
    ((await arrived.json()) as { reservation: { partySize: number; notes: string } }).reservation,
  ).toMatchObject({ partySize: 3, notes: 'Junto a la ventana' });

  const otherTable = await create(`/sectors/${sector}/elements`, {
    type: 'TABLE',
    label: 'Mesa cancelación',
    capacity: 4,
    x: 40,
    y: 40,
    width: 112,
    height: 112,
  });
  const cancelId = await create(`/establishments/${company.venueId}/reservations`, {
    personId: person,
    spaceElementIds: [otherTable],
    startsAt: new Date(start).toISOString(),
    endsAt: new Date(start + 90 * 60_000).toISOString(),
    partySize: 2,
  });
  await open();
  await page.getByRole('button', { name: 'Cancelar reserva', exact: true }).click();
  const confirmation = page.getByRole('dialog', { name: 'Cancelar reserva', exact: true });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button', { name: 'Conservar reserva', exact: true }).click();
  await expect(confirmation).not.toBeVisible();
  await page.getByRole('button', { name: 'Cancelar reserva', exact: true }).click();
  await page.screenshot({
    path: testInfo.outputPath('reservation-cancel-confirmation.png'),
    fullPage: true,
  });
  await confirmation.getByRole('button', { name: 'Cancelar reserva', exact: true }).click();
  await expect(page.getByText('Cancelada', { exact: true })).toBeVisible();
  const cancelled = await request.get(
    API + `/establishments/${company.venueId}/reservations/${cancelId}`,
    { headers },
  );
  expect(((await cancelled.json()) as { reservation: { status: string } }).reservation.status).toBe(
    'CANCELLED',
  );
  await page.screenshot({
    path: testInfo.outputPath('reservation-management.png'),
    fullPage: true,
  });
});
