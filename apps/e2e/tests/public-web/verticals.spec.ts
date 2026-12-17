import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { companyAdminFixture, type CompanyVertical } from '../console/company-admin-fixture';

const API = process.env['API_BASE_URL'] ?? 'http://localhost:8080/api/v1';

// Public reservation URLs contain access capabilities, so this suite does not retain browser media.
test.use({ trace: 'off', screenshot: 'off', video: 'off' });

function futureDate(days: number): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(Date.now() + days * 86_400_000));
}

async function seedVenue(
  request: APIRequestContext,
  vertical: CompanyVertical,
  type: string,
  label: string,
  capacity: number,
) {
  const company = await companyAdminFixture(request, vertical);
  const headers = { Authorization: `Bearer ${company.accessToken}` };
  const create = async (path: string, data: Record<string, unknown>): Promise<string> => {
    const response = await request.post(API + path, { headers, data });
    expect(response.status(), path).toBe(201);
    return ((await response.json()) as { id: string }).id;
  };
  const floorId = await create(`/establishments/${company.venueId}/floors`, {
    name: 'Planta principal',
  });
  const sectorId = await create(`/floors/${floorId}/sectors`, {
    name: 'Sala principal',
    slug: 'sala-principal',
    maxCapacity: 20,
  });
  const elementId = await create(`/sectors/${sectorId}/elements`, {
    type,
    label,
    capacity,
    x: 40,
    y: 40,
    width: 80,
    height: 60,
    rotation: 0,
  });
  const establishment = await request.get(API + `/establishments/${company.venueId}`, { headers });
  expect(establishment.status()).toBe(200);
  expect(await establishment.json()).toMatchObject({
    id: company.venueId,
    type: vertical,
    timezone: 'America/La_Paz',
  });
  const elements = await request.get(API + `/sectors/${sectorId}/elements`, { headers });
  expect(elements.status()).toBe(200);
  expect(await elements.json()).toContainEqual(
    expect.objectContaining({ id: elementId, type, label, capacity }),
  );
  return { ...company, headers, floorId, sectorId, elementId, label };
}

async function expectProfile(
  request: APIRequestContext,
  venue: Awaited<ReturnType<typeof seedVenue>>,
  vertical: CompanyVertical,
  bookingMode: string,
  type: string,
) {
  const response = await request.get(API + `/establishments/${venue.venueId}/vertical-profile`, {
    headers: venue.headers,
  });
  expect(response.status()).toBe(200);
  const profile = (await response.json()) as {
    establishmentType: string;
    bookingMode: string;
    enabled: boolean;
    allowedElementTypes: string[];
    reservableElementTypes: string[];
  };
  expect(profile).toMatchObject({ establishmentType: vertical, bookingMode, enabled: true });
  expect(profile.allowedElementTypes).toContain(type);
  expect(profile.reservableElementTypes).toContain(type);
  return profile;
}

async function bookSameDay(
  page: Page,
  request: APIRequestContext,
  venue: Awaited<ReturnType<typeof seedVenue>>,
  date: string,
  startTime: string,
  endTime: string,
  people: number,
) {
  const publicAuthorization: string[] = [];
  page.on('request', (outgoing) => {
    if (outgoing.url().startsWith(API + '/public/') && outgoing.headers()['authorization'])
      publicAuthorization.push(outgoing.method());
  });
  await page.goto(`/disponibilidad/${venue.slug}/sede?date=${date}`);
  await page.getByLabel('Fecha de reserva', { exact: true }).fill(date);
  await page.getByLabel('Hora de inicio', { exact: true }).fill(startTime);
  await page.getByLabel('Hora de fin', { exact: true }).fill(endTime);
  await page.getByLabel('Personas', { exact: true }).fill(String(people));
  const mapResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/establishments/sede/availability/map?') &&
      response.request().method() === 'GET',
  );
  await page.getByRole('button', { name: 'Buscar espacios', exact: true }).click();
  const map = await mapResponse;
  expect(map.status()).toBe(200);
  const body = (await map.json()) as {
    date: string;
    startTime: string;
    endTime: string;
    floors: { sectors: { elements: { id: string; label: string; selectable: boolean }[] }[] }[];
  };
  expect(body).toMatchObject({ date, startTime, endTime });
  expect(
    body.floors.flatMap((floor) => floor.sectors.flatMap((sector) => sector.elements)),
  ).toContainEqual(
    expect.objectContaining({ id: venue.elementId, label: venue.label, selectable: true }),
  );
  await page.getByTestId('availability-choose').click();
  await page.getByTestId('space-' + venue.elementId).click();
  await expect(page.getByTestId('availability-selection')).toContainText(venue.label);
  await page.getByTestId('availability-continue').click();
  await expect(page.getByTestId('booking-descriptor')).toContainText(venue.label);
  await page.getByLabel('Nombre completo').fill('Cliente de prueba');
  await page.getByLabel('Correo electrónico').fill('cliente@mapit.test');
  const created = page.waitForResponse(
    (response) =>
      response.url().endsWith('/establishments/sede/reservations') &&
      response.request().method() === 'POST',
  );
  await page.getByTestId('booking-submit').click();
  const reservation = await created;
  expect(reservation.status()).toBe(201);
  const saved = (await reservation.json()) as {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    spaceElementIds: string[];
  };
  expect(saved).toMatchObject({ date, startTime, endTime, spaceElementIds: [venue.elementId] });
  await expect(page.getByTestId('checkout-summary')).toContainText(venue.label);
  const staffReservations = await request.get(API + '/reservations', {
    headers: venue.headers,
    params: { establishmentId: venue.venueId },
  });
  expect(staffReservations.status()).toBe(200);
  expect(await staffReservations.json()).toContainEqual(expect.objectContaining({ id: saved.id }));
  expect(publicAuthorization).toEqual([]);
  return reservation;
}

test('discoteca: zona VIP reservada por intervalo del mismo día', async ({ page, request }) => {
  test.setTimeout(120_000);
  const venue = await seedVenue(request, 'NIGHTCLUB', 'SECTOR_ZONE', 'Zona VIP', 6);
  await expectProfile(request, venue, 'NIGHTCLUB', 'NIGHT', 'SECTOR_ZONE');
  const date = futureDate(30);
  await bookSameDay(page, request, venue, date, '19:00', '21:00', 2);
});

test('salón: butaca numerada reservada y conflicto real', async ({ page, request }) => {
  test.setTimeout(120_000);
  const venue = await seedVenue(request, 'EVENT_HALL', 'SEAT', 'Fila A · 1', 1);
  await expectProfile(request, venue, 'EVENT_HALL', 'EVENT', 'SEAT');
  const reservation = await bookSameDay(page, request, venue, futureDate(31), '18:00', '20:00', 1);
  const conflict = await request.post(reservation.url(), {
    data: reservation.request().postDataJSON() as unknown,
  });
  expect(conflict.status()).toBe(409);
});

test('hotel: perfil STAY, habitación persistida y mapa público de día', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const venue = await seedVenue(request, 'HOTEL', 'ROOM', 'Habitación 101', 2);
  const profile = await expectProfile(request, venue, 'HOTEL', 'STAY', 'ROOM');
  expect(profile).toMatchObject({ minNights: 1, maxNights: 30 });
  const date = futureDate(32);
  const map = await request.get(
    API + `/public/tenants/${venue.slug}/establishments/sede/availability/map`,
    { params: { date } },
  );
  expect(map.status()).toBe(200);
  const body = (await map.json()) as {
    mode: string;
    floors: { sectors: { elements: { id: string; type: string; label: string }[] }[] }[];
  };
  expect(body.mode).toBe('DAY');
  expect(
    body.floors.flatMap((floor) => floor.sectors.flatMap((sector) => sector.elements)),
  ).toContainEqual(
    expect.objectContaining({ id: venue.elementId, type: 'ROOM', label: venue.label }),
  );
  await page.goto(`/disponibilidad/${venue.slug}/sede?date=${date}`);
  await expect(page.getByLabel('Fecha de reserva', { exact: true })).toHaveValue(date);
  await expect(page).not.toHaveURL(/login/);
});
