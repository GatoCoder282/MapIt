import { expect, test } from '@playwright/test';
import { companyAdminFixture } from './company-admin-fixture';

test('el dashboard de la empresa muestra sus paneles y permite navegar en escritorio y tablet', async ({
  page,
  request,
}, testInfo) => {
  const company = await companyAdminFixture(request);
  await page.addInitScript(
    ({ tenantId, userId, venueId }) =>
      localStorage.setItem(`mapit.establishment.${tenantId}.${userId}`, venueId),
    company,
  );
  await page.goto('/login');
  await page.getByTestId('login-email').fill(company.email);
  await page.getByTestId('login-password').fill(company.password);
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/\/home$/, { timeout: 15_000 });
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Gestiona, analiza y haz crecer',
  );

  const openNavigation = page.getByRole('button', { name: 'Abrir navegación', exact: true });
  if (await openNavigation.isVisible()) {
    await openNavigation.click();
    const navigation = page.getByRole('navigation', { name: 'Navegación móvil', exact: true });
    await expect(navigation.getByRole('link', { name: 'Inicio', exact: true })).toBeVisible();
    await expect(navigation.getByRole('link', { name: 'Negocios', exact: true })).toBeVisible();
    await page
      .getByRole('complementary', { name: 'Consola', exact: true })
      .getByRole('button', { name: 'Cerrar navegación', exact: true })
      .click();
    await expect(navigation).toBeHidden();
  } else {
    const navigation = page.getByRole('navigation', { name: 'Consola', exact: true });
    await expect(navigation.getByRole('link', { name: 'Inicio', exact: true })).toBeVisible();
    await expect(navigation.getByRole('link', { name: 'Negocios', exact: true })).toBeVisible();
  }

  await expect(page.getByRole('combobox', { name: 'Idioma', exact: true })).toBeVisible();
  for (const kpi of ['negocios', 'reservas', 'ocupacion']) {
    await expect(page.getByTestId('home-kpi-' + kpi)).toBeVisible();
  }
  await expect(page.getByTestId('home-panel-ocupacion')).toBeVisible();
  for (const name of [
    'Ocupación en vivo',
    'Crecimiento de negocios',
    'Reservas y pagos',
    'Accesos rápidos',
  ]) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
  await page.screenshot({ path: testInfo.outputPath('home-dashboard.png'), fullPage: true });
});
