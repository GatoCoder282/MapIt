import { Injectable, inject, provideAppInitializer, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Logger } from '@mapit/logging';
import {
  type PublicWebRuntimeSettings,
  isLocalConfigHost,
  localPublicConfig,
  validatePublicConfig,
} from '@mapit/api-client';

@Injectable({ providedIn: 'root' })
export class PublicRuntimeConfig {
  private readonly http = inject(HttpClient);
  private readonly logger = inject(Logger);
  private readonly state = signal<PublicWebRuntimeSettings>(localPublicConfig('public-web'));
  readonly config = this.state.asReadonly();

  async load(): Promise<void> {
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
      this.state.set(localPublicConfig('public-web'));
      this.logger.configure(this.config());
      this.logger.log('WARN', 'config.fallback');
      return;
    }
    const config = validatePublicConfig(
      'public-web',
      input,
      isLocalConfigHost(globalThis.location?.hostname ?? ''),
    );
    this.state.set(config);
    this.logger.configure(config);
  }
}

export function providePublicRuntimeConfig() {
  return provideAppInitializer(() => inject(PublicRuntimeConfig).load());
}
