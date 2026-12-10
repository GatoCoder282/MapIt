package com.mapit.shared.flags;

/**
 * Catálogo de feature toggles de MapIt.
 *
 * <p>Se usa un enum en vez de strings sueltos por tres razones:
 * el compilador detecta erratas, el IDE encuentra todos los usos de una flag,
 * y el catálogo queda documentado en un solo lugar.
 *
 * <p>Los cuatro tipos son los canónicos (Martin Fowler); ver plan §9.
 * <strong>Higiene:</strong> toda flag de tipo RELEASE nace con fecha de retiro
 * y un issue asociado. Las flags zombis son deuda técnica.
 */
public enum FeatureFlag {

  /** Banner de demostración: verifica el toggle de punta a punta. */
  DEMO_HELLO("demo.hello", Tipo.EXPERIMENT, true),

  /** Pago de anticipo con pasarela QR (CU-17). */
  PAYMENTS_QR("payments.qr", Tipo.RELEASE, false),

  /** Difusión de estados por WebSocket/STOMP (CU-09). Kill switch: cae a polling. */
  REALTIME_WEBSOCKET("realtime.websocket", Tipo.KILL_SWITCH, true),

  /** Agrupar elementos en el editor de mapas (CU-06). */
  SPACES_EDITOR_GROUPING("spaces.editor-grouping", Tipo.RELEASE, false),

  /** Monitor espacial de la consola. */
  OPERATIONS_SPACE_MONITOR("operations.space-monitor", Tipo.KILL_SWITCH, true),

  /** Escaneo con cámara en check-in. */
  CHECK_IN_CAMERA("check-in.camera", Tipo.KILL_SWITCH, true),

  /**
   * Vertical Hotel: reservas por rango de fechas (CU-22).
   *
   * <p>Por defecto encendida (HU-7.01/7.02, spec D3): si Unleash cae, un hotel que ya opera
   * sigue reservando; apagarla es un acto explícito en Unleash.
   */
  VERTICAL_HOTEL("vertical.hotel", Tipo.PERMISSION, true),

  /** Vertical Salón de eventos: butacas numeradas (CU-21). Por defecto encendida, como hotel. */
  VERTICAL_EVENT_HALL("vertical.event-hall", Tipo.PERMISSION, true),

  /** Centro de notificaciones (MAP-299). OFF seguro; nunca condiciona hechos de negocio. */
  MAPIT_S6_NOTIFICATION_CENTER("mapit.s6.notification-center", Tipo.KILL_SWITCH, false),

  /** Mi cuenta (HU-1.06 / MAP-285): release OFF; nunca sustituye autorización. */
  MAPIT_S6_MY_ACCOUNT("mapit.s6.my-account", Tipo.RELEASE, false),
  /** Solicitudes públicas de incorporación (HU-1.05). Falla cerrada si Unleash no responde. */
  BUSINESS_APPLICATIONS("mapit.s6.business-applications", Tipo.PERMISSION, false),

  /** Configuración de plataforma para Super Admin (HU-7.07). OFF: rigen los del despliegue. */
  MAPIT_S6_PLATFORM_SETTINGS("mapit.s6.platform-settings", Tipo.RELEASE, false),
  /** Observabilidad agregada de empresas para Super Admin (HU-7.08). */
  MAPIT_S6_TENANT_OBSERVABILITY("mapit.s6.tenant-observability", Tipo.RELEASE, false);

  /**
   * Tipos canónicos de toggle. El tipo determina cuánto debe vivir la flag:
   * RELEASE y EXPERIMENT se borran; KILL_SWITCH y PERMISSION son permanentes.
   */
  public enum Tipo {
    /** Temporal, mientras se termina una funcionalidad. Se retira al estabilizar. */
    RELEASE,
    /** Permanente. Apaga una funcionalidad en caliente ante un incidente. */
    KILL_SWITCH,
    /** Corta. Compara dos variantes (A/B). */
    EXPERIMENT,
    /** Permanente. Habilita funcionalidad según el tenant o el rol. */
    PERMISSION,
  }

  private final String clave;
  private final Tipo tipo;
  private final boolean valorPorDefecto;

  FeatureFlag(String clave, Tipo tipo, boolean valorPorDefecto) {
    this.clave = clave;
    this.tipo = tipo;
    this.valorPorDefecto = valorPorDefecto;
  }

  /** Clave tal como está registrada en Unleash. */
  public String clave() {
    return clave;
  }

  public Tipo tipo() {
    return tipo;
  }

  /**
   * Valor usado cuando el servidor de flags no responde.
   *
   * <p>La aplicación nunca debe caerse porque Unleash esté abajo.
   */
  public boolean valorPorDefecto() {
    return valorPorDefecto;
  }
}
