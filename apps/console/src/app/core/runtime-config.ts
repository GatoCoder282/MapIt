import { Logger } from '@mapit/logging';
import {
  type ConsoleRuntimeSettings,
  isLocalConfigHost,
  localPublicConfig,
  validatePublicConfig,
} from '@mapit/api-client';
import {
  inject,
  Injectable,
  InjectionToken,
  provideAppInitializer,
  signal,
  type EnvironmentProviders,
  type Provider,
} from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

/**
 * Configuración leída en tiempo de EJECUCIÓN, no de compilación.
 *
 * Angular ofrece `environment.ts`, que se incrusta en el bundle al compilar.
 * Eso obliga a un build distinto por entorno. En su lugar cargamos
 * `/assets/config.json` al arrancar: así la MISMA imagen Docker sirve en
 * desarrollo y en despliegue, cambiando solo el archivo montado.
 * Ver plan §10.
 */
export type RuntimeConfig = ConsoleRuntimeSettings;
const CONFIG_POR_DEFECTO = localPublicConfig('console');

export const RUNTIME_CONFIG = new InjectionToken<RuntimeConfig>('mapit.runtime-config');

@Injectable({ providedIn: 'root' })
export class RuntimeConfigStore {
  private readonly http = inject(HttpClient);
  private readonly logger = inject(Logger);
  private readonly estado = signal<RuntimeConfig>(CONFIG_POR_DEFECTO);

  readonly config = this.estado.asReadonly();

  async cargar(): Promise<void> {
    let input: unknown;
    try {
      input = await firstValueFrom(
        this.http.get<unknown>('/assets/config.json', { transferCache: false }),
      );
    } catch (error) {
      if (!(
        error instanceof HttpErrorResponse &&
        error.status === 404 &&
        isLocalConfigHost(globalThis.location?.hostname ?? '')
      )) {
        throw new Error('Public runtime configuration unavailable');
      }
      this.estado.set(CONFIG_POR_DEFECTO);
      this.logger.configure(this.config());
      this.logger.log('WARN', 'config.fallback');
      return;
    }
    const config = validatePublicConfig(
      'console',
      input,
      isLocalConfigHost(globalThis.location?.hostname ?? ''),
    );
    this.estado.set(config);
    this.logger.configure(config);
  }
}

export function provideRuntimeConfig(): EnvironmentProviders {
  return provideAppInitializer(() => inject(RuntimeConfigStore).cargar());
}

/** Provider para leer la config ya cargada desde cualquier servicio. */
export const runtimeConfigProvider: Provider = {
  provide: RUNTIME_CONFIG,
  useFactory: () => inject(RuntimeConfigStore).config(),
};
