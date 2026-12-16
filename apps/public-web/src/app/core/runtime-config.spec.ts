import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Logger } from '@mapit/logging';
import { localPublicConfig } from '@mapit/api-client';
import { PublicRuntimeConfig } from './runtime-config';

describe('PublicRuntimeConfig — configuración pública segura', () => {
  let store: PublicRuntimeConfig;
  let http: HttpTestingController;
  const logger = { configure: vi.fn(), log: vi.fn() };
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Logger, useValue: logger },
      ],
    });
    store = TestBed.inject(PublicRuntimeConfig);
    http = TestBed.inject(HttpTestingController);
    vi.stubGlobal('location', new URL('http://localhost:4200'));
    vi.clearAllMocks();
  });
  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });
  it('carga configuración real permitida y configura logging', async () => {
    const config = localPublicConfig('public-web');
    const loaded = store.load();
    http.expectOne('/assets/config.json').flush(config);
    await loaded;
    expect(store.config()).toEqual(config);
    expect(Object.isFrozen(store.config())).toBe(true);
    expect(logger.configure).toHaveBeenCalledWith(config);
  });
  it.each(['password', 'jwtSecret', 'privateKey', 'extra', 'tenantId'])(
    'rechaza %s antes de cambiar estado o registrar valores',
    async (field) => {
      const before = store.config();
      const secret = 'synthetic-private-value';
      const loaded = store.load();
      http
        .expectOne('/assets/config.json')
        .flush({ ...localPublicConfig('public-web'), [field]: secret });
      await expect(loaded).rejects.toThrow('Invalid public runtime configuration');
      expect(store.config()).toBe(before);
      expect(logger.configure).not.toHaveBeenCalled();
      expect(JSON.stringify(logger.log.mock.calls)).not.toContain(secret);
    },
  );
  it('solo admite fallback por 404 en desarrollo local y desactiva Unleash implícito', async () => {
    const loaded = store.load();
    http.expectOne('/assets/config.json').flush(null, { status: 404, statusText: 'Not Found' });
    await loaded;
    expect(store.config().unleashProxyUrl).toBe('');
    expect(logger.log).toHaveBeenCalledWith('WARN', 'config.fallback');
  });
  it('fallo de red, 403 y 500 no se convierten en defaults', async () => {
    for (const status of [0, 403, 500]) {
      const loaded = store.load();
      http.expectOne('/assets/config.json').flush(null, { status, statusText: 'Unavailable' });
      await expect(loaded).rejects.toThrow('Public runtime configuration unavailable');
    }
  });
  it('un despliegue no usa localhost si falta el archivo ni acepta configuración de desarrollo', async () => {
    vi.stubGlobal('location', new URL('https://app.example'));
    let loaded = store.load();
    http.expectOne('/assets/config.json').flush(null, { status: 404, statusText: 'Not Found' });
    await expect(loaded).rejects.toThrow('Public runtime configuration unavailable');
    loaded = store.load();
    http.expectOne('/assets/config.json').flush(localPublicConfig('public-web'));
    await expect(loaded).rejects.toThrow('Invalid public runtime configuration');
  });
  it('conserva tokens frontend legítimos con alcance de proyectos wildcard', async () => {
    const config = {
      ...localPublicConfig('public-web'),
      unleashProxyUrl: 'https://flags.example/api/frontend',
      unleashClientKey: '*:development.' + 'a'.repeat(56),
    };
    const loaded = store.load();
    http.expectOne('/assets/config.json').flush(config);
    await loaded;
    expect(store.config().unleashClientKey).toBe(config.unleashClientKey);
  });
});
