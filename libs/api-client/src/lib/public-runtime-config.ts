/** Public data only. Shared by Angular and Node 24's native TypeScript loader. */
export type ClientApp = 'console' | 'public-web';
export const CLIENT_ENVIRONMENTS = ['development', 'test', 'staging', 'production'] as const;
export const CLIENT_LOG_LEVELS = ['DEBUG', 'INFO', 'WARN', 'ERROR', 'OFF'] as const;

export interface PublicRuntimeSettings {
  readonly apiBaseUrl: string;
  readonly wsUrl: string;
  readonly unleashProxyUrl: string;
  /** Public proxy key or provisioned Frontend API token; never a server SDK/admin token. */
  readonly unleashClientKey: string;
  readonly environment: (typeof CLIENT_ENVIRONMENTS)[number];
  readonly logLevel?: (typeof CLIENT_LOG_LEVELS)[number];
  readonly paymentPreviewEnabled?: boolean;
  readonly paymentPublicOrigin?: string | null;
}
export interface ConsoleRuntimeSettings extends PublicRuntimeSettings {
  readonly mapIncidentThresholds?: {
    readonly critical: number;
    readonly urgent: number;
    readonly preventive: number;
  };
}
export interface PublicWebRuntimeSettings extends PublicRuntimeSettings {
  readonly consoleBaseUrl: string;
}

export const PUBLIC_CONFIG_KEYS = [
  'apiBaseUrl',
  'wsUrl',
  'unleashProxyUrl',
  'unleashClientKey',
  'environment',
  'logLevel',
  'paymentPreviewEnabled',
  'paymentPublicOrigin',
] as const;
function invalid(): never {
  throw new Error('Invalid public runtime configuration');
}
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

export function isLocalConfigHost(hostname: string): boolean {
  return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname);
}

/** No input values or arbitrary property names are reflected in validation errors. */
function url(value: unknown, ws: boolean, development: boolean): URL {
  if (typeof value !== 'string' || !value || value !== value.trim() || value.length > 2048)
    invalid();
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return invalid();
  }
  const secure = parsed.protocol === (ws ? 'wss:' : 'https:');
  const local =
    development && isLocalConfigHost(parsed.hostname) && parsed.protocol === (ws ? 'ws:' : 'http:');
  if (
    (!secure && !local) ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    value.includes('\\') ||
    [...value].some((character) => character.charCodeAt(0) <= 32)
  )
    invalid();
  let pathname: string;
  try {
    pathname = decodeURIComponent(parsed.pathname);
  } catch {
    return invalid();
  }
  if (/(?:^|\/)(?:admin|actuator|configprops|env)(?:\/|$)/i.test(pathname)) invalid();
  return parsed;
}

export function localPublicConfig(app: 'console'): ConsoleRuntimeSettings;
export function localPublicConfig(app: 'public-web'): PublicWebRuntimeSettings;
export function localPublicConfig(
  app: ClientApp,
): ConsoleRuntimeSettings | PublicWebRuntimeSettings;
export function localPublicConfig(
  app: ClientApp,
): ConsoleRuntimeSettings | PublicWebRuntimeSettings {
  return Object.freeze({
    apiBaseUrl: 'http://localhost:8080/api/v1',
    wsUrl: 'ws://localhost:8080/ws',
    unleashProxyUrl: '',
    unleashClientKey: '',
    environment: 'development',
    logLevel: 'INFO',
    paymentPreviewEnabled: false,
    paymentPublicOrigin: null,
    ...(app === 'public-web' ? { consoleBaseUrl: 'http://localhost:4200' } : {}),
  });
}

export function validatePublicConfig(
  app: 'console',
  input: unknown,
  allowDevelopment?: boolean,
): ConsoleRuntimeSettings;
export function validatePublicConfig(
  app: 'public-web',
  input: unknown,
  allowDevelopment?: boolean,
): PublicWebRuntimeSettings;
export function validatePublicConfig(
  app: ClientApp,
  input: unknown,
  allowDevelopment?: boolean,
): ConsoleRuntimeSettings | PublicWebRuntimeSettings;
export function validatePublicConfig(
  app: ClientApp,
  input: unknown,
  allowDevelopment = true,
): ConsoleRuntimeSettings | PublicWebRuntimeSettings {
  if (!record(input)) invalid();
  const allowed = new Set<string>([
    ...PUBLIC_CONFIG_KEYS,
    app === 'console' ? 'mapIncidentThresholds' : 'consoleBaseUrl',
  ]);
  if (Object.keys(input).some((key) => !allowed.has(key))) invalid();
  const defaults = localPublicConfig(app);
  const candidate = { ...defaults, ...input };
  if (!CLIENT_ENVIRONMENTS.some((env) => env === candidate.environment)) invalid();
  const development = ['development', 'test'].includes(candidate.environment);
  if (development && !allowDevelopment) invalid();
  if (!Object.hasOwn(input, 'apiBaseUrl')) invalid();
  const api = url(candidate.apiBaseUrl, false, development);
  if (!api.pathname.replace(/\/$/, '').endsWith('/api/v1')) invalid();
  const ws = url(candidate.wsUrl, true, development);
  if (!ws.pathname.replace(/\/$/, '').endsWith('/ws')) invalid();
  if (
    candidate.logLevel !== undefined &&
    !CLIENT_LOG_LEVELS.some((level) => level === candidate.logLevel)
  )
    invalid();
  if (
    candidate.paymentPreviewEnabled !== undefined &&
    typeof candidate.paymentPreviewEnabled !== 'boolean'
  )
    invalid();
  if (candidate.paymentPublicOrigin !== undefined && candidate.paymentPublicOrigin !== null) {
    if (url(candidate.paymentPublicOrigin, false, development).pathname !== '/') invalid();
  }
  if (
    typeof candidate.unleashProxyUrl !== 'string' ||
    typeof candidate.unleashClientKey !== 'string'
  )
    invalid();
  if (Boolean(candidate.unleashProxyUrl) !== Boolean(candidate.unleashClientKey)) invalid();
  if (candidate.unleashProxyUrl) {
    const endpoint = url(candidate.unleashProxyUrl, false, development);
    const proxy =
      development &&
      isLocalConfigHost(endpoint.hostname) &&
      endpoint.pathname.replace(/\/$/, '') === '/proxy';
    const key = candidate.unleashClientKey;
    // Scope alone cannot attest token type; deployment must provision a frontend token.
    const frontend =
      endpoint.pathname.replace(/\/$/, '') === '/api/frontend' &&
      /^(?:[A-Za-z0-9_.-]+|\*|\[\]):[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{4,256}$/.test(key);
    if (!frontend && !(proxy && /^[A-Za-z0-9_-]{1,256}$/.test(key))) invalid();
  }
  if (app === 'public-web') {
    if (!('consoleBaseUrl' in candidate)) invalid();
    const consoleUrl = url(candidate.consoleBaseUrl, false, development);
    if (consoleUrl.pathname !== '/') invalid();
  }
  if (app === 'console' && 'mapIncidentThresholds' in candidate) {
    const thresholds = candidate.mapIncidentThresholds;
    if (
      !record(thresholds) ||
      Object.keys(thresholds).length !== 3 ||
      !(['critical', 'urgent', 'preventive'] as const).every(
        (key) =>
          Object.hasOwn(thresholds, key) &&
          Number.isSafeInteger(thresholds[key]) &&
          Number(thresholds[key]) >= 0,
      )
    )
      invalid();
    candidate.mapIncidentThresholds = Object.freeze({ ...thresholds });
  }
  // Input has been fully validated before publishing any state.
  return Object.freeze(candidate);
}
