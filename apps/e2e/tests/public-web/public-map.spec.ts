import { expect, test, type APIRequestContext, type Locator } from '@playwright/test';
import { companyAdminFixture } from '../console/company-admin-fixture';

const API = process.env['API_BASE_URL'] ?? 'http://localhost:8080/api/v1';
const SECTOR_WIDTH = 520;
const SECTOR_HEIGHT = 360;
// El mapa operativo usa menos margen en superficies angostas.
const FIT = { compactWidth: 380, compactMargin: 24, defaultMargin: 52, maxScale: 1.35 };
const SECTOR_MAP = 'Plano del sector: Salón mapa';
const SECTOR_REGION = 'Plano del sector';

type Point = { x: number; y: number };
type Pixel = [number, number, number];

const FLOOR: Pixel = [0x31, 0x2e, 0x81];
const AVAILABLE: Pixel = [0x05, 0x96, 0x69];
const RESERVED: Pixel = [0xd9, 0x77, 0x06];

function fitScale(width: number, height: number): number {
  const margin = width < FIT.compactWidth ? FIT.compactMargin : FIT.defaultMargin;
  return Math.min((width - margin) / SECTOR_WIDTH, (height - margin) / SECTOR_HEIGHT, FIT.maxScale);
}

/** Lee píxeles del canvas de Konva a partir de coordenadas del modelo del sector. */
async function canvasPixels(map: Locator, layer: number, points: Point[]) {
  return map.locator('canvas').evaluateAll(
    (nodes, { layer, points, sector, fit }) => {
      const canvas = nodes[layer] as HTMLCanvasElement | undefined;
      const context = canvas?.getContext('2d');
      const rect = canvas?.getBoundingClientRect();
      if (!canvas || !context || !rect?.width || !rect.height) return [];
      const ratio = canvas.width / rect.width;
      const margin = rect.width < fit.compactWidth ? fit.compactMargin : fit.defaultMargin;
      const scale = Math.min(
        (rect.width - margin) / sector.width,
        (rect.height - margin) / sector.height,
        fit.maxScale,
      );
      const offsetX = (rect.width - sector.width * scale) / 2;
      const offsetY = (rect.height - sector.height * scale) / 2;
      return points.map(({ x, y }) => {
        const data = context.getImageData(
          Math.round((offsetX + x * scale) * ratio),
          Math.round((offsetY + y * scale) * ratio),
          1,
          1,
        ).data;
        return [data[0], data[1], data[2]] as [number, number, number];
      });
    },
    {
      layer,
      points,
      sector: { width: SECTOR_WIDTH, height: SECTOR_HEIGHT },
      fit: FIT,
    },
  );
}

/** Ventana de 3×3 alrededor del punto: absorbe el antialias del trazo. */
function around({ x, y }: Point): Point[] {
  return [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: x + dx, y: y + dy })));
}

const near = (pixel: Pixel, target: Pixel, tolerance = 24) =>
  pixel.every((value, index) => Math.abs(value - target[index]!) <= tolerance);

function create(
  request: APIRequestContext,
  headers: Record<string, string>,
  path: string,
  data: Record<string, unknown>,
) {
  return request.post(API + path, { headers, data }).then(async (response) => {
    expect(response.status(), await response.text()).toBe(201);
    return (await response.json()) as { id: string; updatedAt: string };
  });
}

test('el plano público es fiel, se actualiza en vivo y conserva la selección al ampliarlo', async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(120_000);
  const company = await companyAdminFixture(request);
  const login = await request.post(API + '/auth/global-login', {
    data: { email: company.email, password: company.password },
  });
  expect(login.ok()).toBe(true);
  const session = (await login.json()) as { accessToken: string };
  const headers = { Authorization: `Bearer ${session.accessToken}` };
  const floor = await create(request, headers, `/establishments/${company.venueId}/floors`, {
    name: 'Planta mapa público',
  });
  const sector = await create(request, headers, `/floors/${floor.id}/sectors`, {
    name: 'Salón mapa',
    slug: 'salon-mapa',
    maxCapacity: 20,
  });
  const table = await create(request, headers, `/sectors/${sector.id}/elements`, {
    type: 'TABLE',
    label: 'Mesa mapa',
    capacity: 4,
    x: 200,
    y: 140,
    width: 120,
    height: 100,
  });
  const saved = await request.put(API + `/sectors/${sector.id}/layout`, {
    headers,
    data: {
      appearance: {
        room: { floorColor: '#312e81', wallColor: '#111827', floorPattern: 'plain' },
        elements: { [table.id]: { variant: 'oval' } },
      },
      sector: { width: SECTOR_WIDTH, height: SECTOR_HEIGHT, updatedAt: sector.updatedAt },
      elements: [
        {
          id: table.id,
          x: 200,
          y: 140,
          width: 120,
          height: 100,
          rotation: 0,
          updatedAt: table.updatedAt,
        },
      ],
    },
  });
  expect(saved.status(), await saved.text()).toBe(200);

  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/La_Paz' }).format(
    new Date(Date.now() + 2 * 86_400_000),
  );
  await page.route('**/assets/config.json', async (route) => {
    const response = await route.fetch();
    const config = (await response.json()) as Record<string, unknown>;
    await route.fulfill({
      response,
      json: { ...config, unleashProxyUrl: '', unleashClientKey: '' },
    });
  });
  const mapResponses: string[] = [];
  page.on('response', (response) => {
    if (new URL(response.url()).pathname.endsWith('/availability/map'))
      mapResponses.push(response.url());
  });
  await page.goto(`/elegir-espacio/${company.slug}/sede?date=${date}&startTime=18:00`);
  await expect(page.getByTestId(`space-${table.id}`)).toBeVisible({ timeout: 30_000 });
  // La conexión STOMP reconsulta el mapa; esa segunda respuesta garantiza que la
  // suscripción pública está viva antes de crear la reserva.
  await expect.poll(() => mapResponses.length, { timeout: 20_000 }).toBeGreaterThanOrEqual(2);

  const inline = page.getByRole('img', { name: SECTOR_MAP, exact: true });
  await expect(inline).toBeVisible();
  await expect
    .poll(async () =>
      (await canvasPixels(inline, 0, [{ x: 60, y: 310 }])).some((pixel) => near(pixel, FLOOR)),
    )
    .toBe(true);
  const topBorder = () => canvasPixels(inline, 1, around({ x: 260, y: 140 }));
  const bottomBorder = () => canvasPixels(inline, 1, around({ x: 260, y: 240 }));
  await expect
    .poll(async () => (await topBorder()).some((pixel) => near(pixel, AVAILABLE)))
    .toBe(true);
  await expect
    .poll(async () => (await bottomBorder()).some((pixel) => near(pixel, AVAILABLE)))
    .toBe(true);

  await page.getByTestId('expand-map').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const expanded = dialog.getByRole('img', { name: SECTOR_MAP, exact: true });
  const box = (await expanded.boundingBox())!;
  const scale = fitScale(box.width, box.height);
  await expanded.click({
    position: {
      x: (box.width - SECTOR_WIDTH * scale) / 2 + 260 * scale,
      y: (box.height - SECTOR_HEIGHT * scale) / 2 + 190 * scale,
    },
  });
  await expect(page.getByTestId('availability-selection')).toContainText('Mesa mapa');
  await expect(page.getByTestId(`space-${table.id}`)).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Cerrar mapa', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('availability-selection')).toContainText('Mesa mapa');
  await expect(page.getByRole('region', { name: SECTOR_REGION, exact: true })).toBeFocused();

  await page.evaluate(() => {
    (window as unknown as Record<string, unknown>)['__publicMap'] = 'kept';
  });
  const reservation = await request.post(
    `${API}/public/tenants/${company.slug}/establishments/sede/reservations`,
    {
      data: {
        date,
        startTime: '18:00',
        spaceElementIds: [table.id],
        customer: { fullName: 'Cliente Mapa', email: `mapa-${company.slug}@mapit.test` },
      },
    },
  );
  expect(reservation.status(), await reservation.text()).toBe(201);
  await expect(page.getByTestId(`space-${table.id}`)).toHaveCount(0, { timeout: 20_000 });
  await expect
    .poll(async () => (await topBorder()).some((pixel) => near(pixel, RESERVED)), {
      timeout: 20_000,
    })
    .toBe(true);
  await expect
    .poll(() => page.evaluate(() => (window as unknown as Record<string, unknown>)['__publicMap']))
    .toBe('kept');
  await expect(page).not.toHaveURL(/login/);
  await page.screenshot({ path: testInfo.outputPath('public-map-live.png'), fullPage: true });
});
