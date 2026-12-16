import { Injectable, Injector, effect, inject } from '@angular/core';
import { FeatureFlagService } from '@mapit/feature-flags';
import { Client } from '@stomp/stompjs';
import { PublicRuntimeConfig } from '../../../core/runtime-config';

export interface PublicAvailabilityScope {
  readonly tenantSlug: string;
  readonly establishmentSlug: string;
  readonly establishmentId: string;
}

/** Canal público de invalidaciones de disponibilidad para el mapa anónimo. */
@Injectable({ providedIn: 'root' })
export class PublicAvailabilityRealtime {
  private readonly runtime = inject(PublicRuntimeConfig);
  private readonly flags = inject(FeatureFlagService);
  private readonly injector = inject(Injector);

  watch(scope: PublicAvailabilityScope, onChange: () => void): () => void {
    if (!scope.establishmentId) return () => undefined;
    let disposed = false;
    const client = new Client({
      brokerURL: this.runtime.config().wsUrl,
      connectHeaders: {
        tenantSlug: scope.tenantSlug,
        establishmentSlug: scope.establishmentSlug,
      },
      reconnectDelay: 2000,
      onConnect: () => {
        if (disposed) return;
        client.subscribe(
          `/topic/establishments/${scope.establishmentId}/availability`,
          (message) => {
            try {
              const event: unknown = JSON.parse(message.body);
              if (
                event &&
                typeof event === 'object' &&
                'eventType' in event &&
                event.eventType === 'availability.changed.v1' &&
                'establishmentId' in event &&
                event.establishmentId === scope.establishmentId
              )
                onChange();
            } catch {
              /* Un frame inválido no sustituye el estado persistido. */
            }
          },
        );
        onChange();
      },
    });
    const enabled = this.flags.isEnabled('realtime.websocket');
    const lifecycle = effect(
      () => {
        if (disposed) return;
        if (enabled()) client.activate();
        else void client.deactivate();
      },
      { injector: this.injector },
    );
    return () => {
      disposed = true;
      lifecycle.destroy();
      void client.deactivate();
    };
  }
}
