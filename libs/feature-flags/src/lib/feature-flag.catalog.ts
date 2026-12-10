/**
 * Catálogo de feature flags del frontend.
 *
 * Debe mantenerse en sincronía con el enum `FeatureFlag` del backend
 * (apps/backend/shared-kernel/…/flags/FeatureFlag.java).
 * `pnpm new:flag` crea la entrada en ambos lados a la vez para evitar que se separen.
 *
 * El tipo literal hace que una errata en el nombre de una flag sea un error de
 * compilación, no un `false` silencioso en producción.
 */
export const FLAGS_POR_DEFECTO = {
  /** Banner de demostración: verifica el toggle de punta a punta. */
  'demo.hello': true,

  /** Pago de anticipo con pasarela QR (CU-17). */
  'payments.qr': false,

  /** Difusión de estados por WebSocket/STOMP (CU-09). Kill switch. */
  'realtime.websocket': true,

  /** Agrupar elementos en el editor de mapas (CU-06). */
  'spaces.editor-grouping': false,

  /** Gestión de pisos y sectores (CU-05 · MAP-69). */
  'spaces.floors': true,

  /** Gestión de sectores dentro de pisos (CU-05 · MAP-70). */
  'spaces.sectors': true,

  /** Editor visual de elementos espaciales (CU-06 · MAP-196). */
  'map-editor.enabled': true,

  /** Monitor espacial de la consola; las reservas siguen disponibles en Inicio. */
  'operations.space-monitor': true,

  /** Cámara de check-in; la entrada manual sigue disponible. */
  'check-in.camera': true,

  /** Vertical Hotel: reservas por rango de fechas (CU-22). Encendida por defecto (HU-7.01/7.02 D3). */
  'vertical.hotel': true,

  /** Vertical Salón de eventos: butacas numeradas (CU-21). Encendida por defecto (HU-7.01/7.02 D3). */
  'vertical.event-hall': true,

  /** Centro de notificaciones (MAP-299): OFF sin contexto/evaluación confiable. */
  'mapit.s6.notification-center': false,
  /** Mi cuenta (HU-1.06 / MAP-285): OFF hasta completar API y autorización. */
  'mapit.s6.my-account': false,
  /** Incorporación de negocios con revisión humana (HU-1.05). */
  'mapit.s6.business-applications': false,

  /** Configuración de plataforma para Super Admin (HU-7.07). */
  'mapit.s6.platform-settings': false,
  /** Observabilidad agregada de empresas para Super Admin (HU-7.08). */
  'mapit.s6.tenant-observability': false,
} as const satisfies Record<string, boolean>;

export type FeatureFlagKey = keyof typeof FLAGS_POR_DEFECTO;
