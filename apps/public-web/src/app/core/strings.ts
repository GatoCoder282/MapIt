/**
 * Catálogo central de textos visibles de Public Web.
 *
 * Español es la fuente canónica y el fallback. La API pública aporta los
 * nombres y direcciones de establecimientos, que son datos de negocio.
 */

import {
  createLocalizedCatalog,
  createLocalizedTextResolver,
  type DeepPartial,
  type LocalizedShape,
} from '@mapit/i18n';
import { PUBLIC_STRINGS_EN } from './strings.en';
import { PUBLIC_STRINGS_JA } from './strings.ja';

/** CTAs compartidos entre secciones. */
const SHARED = {
  requestAccess: 'Contactar a MapIt',
  seeHowItWorks: 'Ver cómo funciona',
} as const;

const STRINGS_ES = {
  shared: SHARED,
  venueIdentity: {
    company: 'Empresa',
    local: 'Establecimiento',
    code: 'Código del local',
    loading: 'Cargando establecimiento…',
    error: 'No se pudo consultar la información actual del establecimiento.',
    retry: 'Reintentar',
    missingAddress: 'Sin dirección registrada',
    timezone: 'Zona horaria',
    pagination: 'Páginas de establecimientos',
    previous: 'Anterior',
    next: 'Siguiente',
  },

  about: {
    badge: 'Acerca de MapIt',
    title: 'Conocé quiénes somos',
    accent: 'y hacia dónde vamos.',
    intro:
      'Somos MapIt, una plataforma que transforma la gestión de espacios en una operación sencilla, conectada y en tiempo real.',
    whoTitle: '¿Quiénes somos?',
    who: 'Somos una empresa de tecnología que desarrolla soluciones para negocios que gestionan espacios, reservas y la operación en sus establecimientos, como restaurantes, discotecas, eventos y hoteles.',
    purposeTitle: 'Nuestro propósito',
    purpose:
      'Simplificar y optimizar la gestión de espacios, conectando la reserva, el pago y la operación en un solo lugar.',
    goalsTitle: 'Nuestros objetivos',
    goals: [
      'Potenciar la eficiencia operativa de nuestros clientes.',
      'Mejorar la experiencia de quienes reservan y visitan.',
      'Ofrecer una plataforma confiable, simple y escalable.',
    ],
    visionTitle: 'Nuestra visión',
    visionLead: 'Ser la plataforma de referencia',
    vision:
      'en la gestión de espacios para negocios de hospitalidad y entretenimiento en la región, impulsando operaciones más conectadas, eficientes y centradas en las personas.',
    valuesTitle: 'Nuestros valores',
    valuesIntro:
      'Principios que guían nuestras decisiones, nuestro trabajo y la relación con nuestros clientes.',
    values: [
      {
        title: 'Integridad',
        description:
          'Actuamos con transparencia, honestidad y responsabilidad en todo lo que hacemos.',
      },
      {
        title: 'Innovación',
        description:
          'Buscamos siempre mejores formas de resolver los desafíos de nuestros clientes.',
      },
      {
        title: 'Compromiso',
        description:
          'Nos involucramos con los objetivos de cada negocio, brindando acompañamiento y soporte real.',
      },
    ],
    commitmentTitle: 'Nuestro compromiso',
    commitment:
      'Convertimos nuestros objetivos en acciones concretas: desarrollamos tecnología confiable, acompañamos a nuestros clientes en su operación diaria y promovemos un uso más eficiente y sostenible de los espacios.',
    heroAlt: 'Mapa isométrico con un pin azul que conecta distintos establecimientos.',
    photoAlt: 'Restaurante con mesas preparadas para recibir a sus clientes.',
  },
  howItWorks: {
    title: 'Del plan de tu negocio a una operación',
    accent: 'en tiempo real.',
    description:
      'Configurá tu espacio, definí cómo se reservan y coordiná reservas, pagos y llegadas desde una sola plataforma.',
    process: 'Conocé el proceso',
    product: 'Conocé MapIt',
    trust: ['Gestión integral', 'Operación en tiempo real', 'Reservas online'],
    tags: ['Reservas online', 'Pagos QR', 'Operación en tiempo real'],
    journeyTitle: 'Tu operación,',
    journeyAccent: 'paso a paso.',
    journeyDescription:
      'Un recorrido simple y completo, desde la configuración inicial hasta el análisis de tu operación.',
    step: 'PASO',
    stages: [
      'Configurá tu negocio',
      'Diseñá tu plano',
      'Definí reglas y disponibilidad',
      'Activá reservas y pagos',
      'Operá en tiempo real',
      'Medí y mejorá tu operación',
    ],
    steps: [
      {
        title: 'Configurá',
        accent: 'tu negocio.',
        description:
          'Empezá definiendo tu empresa y el tipo de establecimiento. MapIt adapta la plataforma a lo que hace único a tu operación.',
        features: [
          'Datos del establecimiento',
          'Tipo de negocio y estructura',
          'Configuración inicial de la operación',
        ],
      },
      {
        title: 'Diseñá el plano',
        accent: 'de tu espacio.',
        description:
          'Organizá las áreas y sectores, ubicá tus mesas o habitaciones y personalizá sus características directamente sobre un plano intuitivo.',
        features: [
          'Plantas, sectores y zonas',
          'Elementos que representan espacios reales',
          'Capacidad, tamaño y propiedades',
        ],
      },
      {
        title: 'Definí reglas y',
        accent: 'disponibilidad.',
        description:
          'Establecé cómo se reservan, en qué horarios y qué condiciones se aplican, según la dinámica de cada espacio de tu negocio.',
        features: [
          'Horarios de operación y reservas',
          'Modalidad y plazos de reserva',
          'Métodos de pago habilitados',
        ],
      },
      {
        title: 'Activá reservas públicas y',
        accent: 'pagos QR.',
        description:
          'Tus clientes pueden consultar disponibilidad, reservar desde su celular y obtener un comprobante digital cuando se confirma el pago.',
        features: [
          'Enlaces de reservas desde el móvil',
          'Reservas en espacios disponibles',
          'Pagos QR cuando están habilitados',
        ],
      },
      {
        title: 'Operá',
        accent: 'en tiempo real.',
        description:
          'El personal verifica el comprobante con QR o código, consulta la reserva y registra la llegada. Los estados del espacio se actualizan para el equipo.',
        features: [
          'Escaneo QR o ingreso de código',
          'Confirmación y registro de llegada',
          'Disponibilidad actualizada para el equipo',
        ],
      },
      {
        title: 'Medí y mejorá',
        accent: 'tu operación.',
        description:
          'Revisá la actividad de tu negocio con métricas y reportes que te ayudan a entender el rendimiento, optimizar la ocupación y tomar mejores decisiones.',
        features: [
          'Indicadores y evolución de reservas',
          'Ocupación actual de los espacios',
          'Visión general de todos tus negocios',
        ],
      },
    ],
    ui: {
      editorAlt:
        'Editor de espacios de MapIt con plantas, plano de restaurante y propiedades de una mesa.',
      dashboardAlt: 'Dashboard de MapIt y selector de establecimientos.',
      newVenue: 'Nuevo establecimiento',
      initial: 'Configuración inicial',
      details: 'Información básica',
      name: 'Nombre del negocio',
      namePlaceholder: 'Tu establecimiento',
      city: 'Ciudad',
      cityPlaceholder: 'Elegí una ciudad',
      types: ['Restaurante', 'Discoteca', 'Eventos', 'Hotel'],
      rules: 'Reglas del establecimiento',
      rulesIntro: 'Configurá la disponibilidad y las reglas de tu operación.',
      ruleLabels: ['Horarios de operación', 'Modalidad y plazos', 'Métodos de pago'],
      ruleValues: ['Por establecimiento', 'Según tus reglas', 'QR cuando está habilitado'],
      reserve: 'Reservá tu mesa',
      complete: 'Completá tu reserva',
      fields: ['Fecha', 'Personas', 'Horario'],
      reserveAction: 'Reservar',
      receipt: 'Comprobante digital',
      receiptCondition: 'Disponible cuando se confirma el pago',
      receiptFields: ['Datos de la reserva', 'Estado del pago', 'Código de verificación'],
      receiptAction: 'Consultar comprobante',
      reception: 'Recepción y check-in',
      scan: 'Escanear QR',
      code: 'Ingresar código',
      lookup: 'Consultar comprobante',
      arrival: 'Reserva y llegada',
      arrivalFields: [
        'Consulta de la reserva',
        'Verificación del comprobante',
        'Estado del espacio',
      ],
      arrivalAction: 'Registrar llegada',
      paymentAlt:
        'Secuencia de reserva móvil y comprobante disponible tras la confirmación del pago.',
      arrivalAlt: 'Secuencia de consulta de comprobante y registro de llegada.',
    },
    ctaTitle: 'Llevá tu operación a un mapa vivo.',
    ctaDescription:
      'Configurá tu negocio, diseñá tus espacios y empezá a reservar, operar y optimizar en MapIt.',
    access: 'Solicitar acceso',
  },
  landing: {
    showcase: {
      login: 'Iniciar sesión',
      join: 'Conoce MapIt',
      close: 'Cerrar',
      industriesTitle: 'Un solo sistema, distintas industrias.',
      industriesDescription:
        'Adapta el mapa, las reglas y los flujos de trabajo a cada tipo de negocio.',
      businessIndustryDescription:
        'Un motor flexible que se adapta a restaurantes, discotecas, salones de eventos y hoteles, con las reglas y flujos de cada operación.',
      businessIndustryTitle: ['Un solo sistema,', 'distintas industrias.'],
      industries: ['Restaurantes', 'Discotecas', 'Salones de eventos', 'Hoteles'],
      businessesTitle: ['Tu negocio en', 'un solo lugar.'],
      businessDescription:
        'Administra reservas, ocupación, clientes y equipos desde un mapa interactivo que siempre muestra el estado real de tu operación.',
      businessStatus: 'Mesa 8 ocupada',
      businessPhonePreview: 'Vista ilustrativa del flujo de reserva desde el celular',
      businessQrHint: 'También puedes reservar con QR',
      businessRequestAccess: 'Solicitar acceso',
      businessFeatures: [
        'Mapa interactivo del establecimiento',
        'Reservas y pagos anticipados (QR)',
        'Equipo sincronizado en tiempo real',
        'Reportes y métricas de operación',
        'Gestión de múltiples sucursales',
      ],
      businessPhotoAlt: 'Encargada de restaurante consultando un mapa operativo en una tablet',
      businessPhoneTitle: 'Reserva tu mesa',
      businessPhoneDetails: ['Selecciona una fecha', '2 personas'],
      businessPhoneButton: 'Reservar y pagar anticipo',
      dashboardMetrics: ['Reservas', 'Ocupación', 'Sedes', 'Disponibilidad'],
      dashboardSample: 'Vista ilustrativa · datos de ejemplo',
      dashboardChartTitle: 'Ocupación por hora · ejemplo',
      operationOverview: {
        title: 'Tu operación, ahora',
        accent: 'en un solo lugar.',
        description:
          'Unificá la disponibilidad, las reservas y la coordinación de tu equipo en un mapa interactivo y en tiempo real.',
        live: 'En vivo · ejemplo',
        occupancy: 'Ocupación en vivo',
        elements: 'elementos',
        statusDescription: 'Estado actual de los elementos del espacio.',
        statuses: ['Disponible', 'Ocupado', 'Reservado', 'En limpieza', 'Fuera de servicio'],
        reservations: 'Reservas hoy',
        currentOccupancy: 'Ocupación actual',
        reservationTrend: '↑ +18%',
        occupancyTrend: '↑ +6 pp',
        workspaceTitle: 'Monitoreo de mesas',
        workspaceDescription: 'Estado en tiempo real de tu establecimiento.',
        tablesLabel: 'Mesas',
        statesLabel: 'Estados:',
        navigation: ['Monitoreo', 'Reservas', 'Reportes', 'Configuración'],
        monitorTitle: 'Monitorear mesas',
        monitorDescription: 'Consultá la ocupación y el estado en tiempo real.',
        monitorAction: 'Ver monitoreo',
        editorTitle: 'Editar distribución',
        editorDescription: 'Ajustá la disposición de mesas y espacios de tu establecimiento.',
        editorAction: 'Editar espacios',
        mapAlt: 'Vista ilustrativa en español de un mapa de mesas con estados de ocupación',
        benefits: [
          { title: 'Mapa interactivo', detail: 'Visualizá el estado real de cada espacio.' },
          { title: 'Reservas y pagos', detail: 'Gestioná anticipos y confirmaciones.' },
          { title: 'Reportes de operación', detail: 'Medí ocupación, reservas y crecimiento.' },
        ],
      },
      operationTitle: ['Operación en tiempo real,', 'con información para decidir.'],
      operationDescription:
        'Gestiona reservas, ocupación, clientes y equipos desde un mapa interactivo que se actualiza al instante.',
      operationItems: [
        { title: 'Mapa interactivo', detail: 'del establecimiento' },
        { title: 'Equipo sincronizado', detail: 'en tiempo real' },
        { title: 'Reservas y pagos', detail: 'anticipados (QR)' },
        { title: 'Reportes de operación', detail: 'y ocupación' },
      ],
      preview: 'Vista ilustrativa del mapa de operación',
      heroPreview: 'Vista ilustrativa del mapa de operación',
      demoNavigationLabel: 'Menú ilustrativo de MapIt',
      demoNavigation: ['Mapa', 'Reservas', 'Clientes', 'Reportes'],
      demoMapTitle: 'Mapa de mesas',
      demoToday: 'Hoy · 20:30',
      demoMapLabel: 'Plano ilustrativo de mesas numeradas',
      demoTables: [
        { state: 'available' },
        { state: 'occupied' },
        { state: 'available' },
        { state: 'reserved' },
        { state: 'available' },
        { state: 'occupied' },
        { state: 'reserved' },
        { state: 'available' },
      ],
      demoTableLegend: [
        { state: 'available', label: 'Disponible' },
        { state: 'occupied', label: 'Ocupada' },
        { state: 'reserved', label: 'Reservada' },
      ],
      demoReservationsTitle: 'Reserva seleccionada',
      demoReservationName: 'Mesa 08',
      demoReservationDetails: '2 personas · 20:30',
      demoReservationStatus: 'Confirmada',
      phoneGuests: '2 personas',
      phoneDate: 'Fecha de ejemplo · 20 nov',
      phoneTime: 'Horario · 20:30',
      phoneReserve: 'Reservar mesa',
      phoneQr: 'Anticipo por QR · opcional',
      venuesTitle: 'Administra múltiples establecimientos.',
      multiVenue: {
        badge: 'Gestión multiestablecimiento',
        title: 'Administrá múltiples',
        accent: 'establecimientos.',
        description:
          'Supervisá toda tu operación desde un solo lugar y accedé a cada local para gestionarlo en detalle.',
        benefits: [
          {
            title: 'Vista general de tu empresa',
            detail: 'Consolidá la actividad de todos tus locales en un único dashboard.',
          },
          {
            title: 'Acceso por establecimiento',
            detail: 'Elegí el local que querés administrar con un solo clic.',
          },
          {
            title: 'Operación centralizada',
            detail: 'Mantené el control y la consistencia en toda tu red de negocios.',
          },
        ],
        visualAlt:
          'Vista ilustrativa del dashboard de múltiples establecimientos y del selector de locales de MapIt, en español.',
      },
      venuesDescription: 'Centraliza sedes, usuarios y permisos con datos aislados por empresa.',
      venuesCaption: 'Establecimientos · ejemplo ilustrativo',
      venueColumns: ['Sede', 'Estado', 'Equipo', 'Rol'],
      venueRows: [
        ['Centro', 'En operación', 'Reservas', 'Administración'],
        ['Norte', 'En operación', 'Recepción', 'Operación'],
        ['Sur', 'Configuración', 'Equipo local', 'Recepción'],
      ],
      dashboardNavigation: ['Resumen', 'Reservas', 'Establecimientos', 'Reportes'],
      dashboardTitle: 'Resumen de operación',
      dashboardPreview: 'Vista ilustrativa del resumen de operación',
      indicators: [
        { label: 'Reservas', value: '24' },
        { label: 'Ocupación', value: '68%' },
        { label: 'Sedes', value: '03' },
      ],
      occupationChartTitle: 'Ocupación por hora',
      occupationChartLegend: 'Mesas ocupadas · ejemplo',
      occupationChartLabel: 'Gráfico ilustrativo de ocupación por hora',
      occupationByHour: [
        { hour: '12', value: 24 },
        { hour: '14', value: 38 },
        { hour: '16', value: 32 },
        { hour: '18', value: 57 },
        { hour: '20', value: 83 },
        { hour: '22', value: 64 },
      ],
      bookingLead: 'Reservas públicas y',
      bookingAccent: 'pagos QR.',
      stepsLead: 'Pon en marcha',
      stepsAccent: 'tu negocio',
      stepsTail: 'en pocos pasos.',
      bookingTitle: 'Reservas públicas y pagos QR.',
      bookingDescription:
        'Tus clientes pueden consultar disponibilidad y reservar desde su celular. El anticipo por QR está disponible cuando se habilita esa opción.',
      bookingItems: [
        { title: 'Disponibilidad', detail: 'en tiempo real' },
        { title: 'Pago de anticipo', detail: 'vía QR' },
        { title: 'Confirmación', detail: 'de reserva' },
      ],
      bookingNote: 'Imagen y QR ilustrativos; el código no procesa pagos.',
      qrAlt: 'Ejemplo ilustrativo de un cartel de reserva con QR en una mesa',
      phoneTitle: 'Reserva tu mesa',
      stepsTitle: 'Pon en marcha tu negocio en pocos pasos.',
      steps: [
        'Configura tu negocio',
        'Diseña el plano de tu espacio',
        'Define reglas y disponibilidad',
        'Opera en tiempo real',
      ],
      joinTitle: 'Optimizá la operación',
      joinConnector: 'de',
      joinAccent: 'tu negocio',
      joinBannerButton: 'Unite a MapIt',
      joinDescription: 'Mapeá, reservá, operá y crecé con MapIt.',
      invitation:
        'El acceso para negocios funciona por invitación. Pídele una al administrador de tu organización. Si ya activaste tu cuenta, puedes iniciar sesión.',
    },
    hero: {
      badge: 'Gestión espacial en tiempo real',
      titleA: 'Mapea tu negocio,',
      titleB: 'opéralo en tiempo real.',
      description:
        'Convierte tu espacio físico en un mapa digital interactivo para gestionar disponibilidad, reservas y operación desde un solo lugar.',
      primaryCta: SHARED.requestAccess,
      secondaryCta: SHARED.seeHowItWorks,
      features: ['Mapa en tiempo real', 'Reservas públicas', 'Datos aislados'],
      categoryAria: 'Categoría',
      visualAria: 'Vista previa de la aplicación MapIt',
      visualAlt: 'Vista ilustrativa de MapIt con un mapa de mesas, reservas y estados de ejemplo.',
    },
    problem: {
      heroStatuses: ['Disponible', 'Ocupada', 'Reservada', 'Limpieza'],
      heroTitle: 'Tu negocio cambia.',
      heroAccent: 'Tu información también.',
      heroDescription:
        'MapIt reúne lo que hoy coordinás entre mensajes, hojas de cálculo y notas, en un solo lugar.',
      heroVenue: 'Restaurante La Bahía',
      heroEdit: 'Editar distribución de mesas',
      heroHint: 'Visualizá tu espacio',
      heroHintDetail: 'en tiempo real',
      reservationTable: 'Mesa 06',
      reservationBy: 'Reserva por',
      reservationCustomer: 'María Gómez',
      reservationDate: 'Fecha',
      reservationToday: 'Hoy',
      reservationGuests: 'Personas',
      unified: 'Operación unificada',
      live: 'En vivo',
      badge: 'El problema',
      titleA: 'Tu negocio cambia.',
      titleB: 'Tu información también debería hacerlo.',
      description:
        'La disponibilidad, las reservas, las llegadas y el estado del servicio deberían actualizarse juntos, en un solo lugar.',
      visualAlt: 'Ejemplo ilustrativo de un mapa de mesas en MapIt',
      solution:
        'MapIt reúne lo que hoy coordinas entre mensajes, hojas de cálculo y notas en un mapa claro y compartido por tu equipo.',
      sourceHeading: 'Deja de coordinar por separado.',
      outcome: 'Una sola vista, siempre actualizada.',
      cards: [
        { title: 'WhatsApp', description: 'Reservas y cambios por chat.' },
        { title: 'Hojas de cálculo', description: 'Disponibilidad manual.' },
        { title: 'Notas', description: 'Turnos y detalles sueltos.' },
      ],
    },
    product: {
      badge: 'El corazón de MapIt',
      titleA: 'El espacio se convierte',
      titleB: 'en información.',
      tagline: 'No es un plano. Es una herramienta de operación.',
      description:
        'Visualiza, gestiona y actúa sobre cada mesa, habitación, butaca o sector en tiempo real. El estado de cada espacio se actualiza instantáneamente para todo tu equipo en menos de 2 segundos.',
      cta: SHARED.seeHowItWorks,
      visualAlt: 'Mapa de mesas interactivo de MapIt en tiempo real',
    },
    editor: {
      aria: 'Editor visual de MapIt',
      titleA: 'Diseñá el espacio como',
      titleB: 'realmente existe.',
      subtitle: 'Arrastra, mueve, rota y redimensiona elementos de forma simple y visual.',
      businessDescription:
        'Creá plantas, sectores, mesas, salas, habitaciones o zonas de forma visual e intuitiva.',
      panels: ['Plantas y sectores', 'Elementos del espacio', 'Propiedades'],
      previewNote: 'Vista ilustrativa del editor en español.',
      badge: 'Editor de espacios',
      ready: 'Plano listo',
      benefits: [
        { title: 'Arrastrá y soltá', detail: 'Configurá tu espacio en minutos.' },
        { title: 'Organizá por sectores', detail: 'Dividí plantas, áreas y zonas operativas.' },
        { title: 'Personalizá cada elemento', detail: 'Definí capacidad, estilo y reglas de uso.' },
      ],
      visualAlt: 'Editor visual de MapIt: Diseña el espacio como realmente existe',
    },
    businessTypes: {
      badge: 'Un solo sistema, distintos negocios',
      title: 'Un motor, distintos negocios.',
      subtitle:
        'MapIt se adapta a las necesidades de cada tipo de negocio, con la misma potencia y facilidad de uso.',
      visualAlt:
        'MapIt adaptado a diferentes tipos de negocios: Restaurantes, Discotecas, Salones de eventos y Hoteles',
    },
    booking: {
      aria: 'Reservas públicas y pagos QR',
      visualAlt: 'Reservas públicas de MapIt: Tu cliente reserva sin llamar',
    },
    dashboard: {
      badge: 'Dashboard',
      title: 'Ve tu negocio de un vistazo.',
      subtitle: 'Toma decisiones más rápidas con información clara y actualizada.',
      visualAlt: 'Dashboard de MapIt con métricas de ocupación y reservas en tiempo real',
    },
    realtime: {
      badge: 'Todos conectados',
      title: 'Todos ven el mismo estado.',
      subtitle: 'Recepción, administrador y operador, en todos los dispositivos y al mismo tiempo.',
      devices: ['Recepción', 'Administrador', 'Operador'] as const,
      footer: 'Se actualiza en todos los dispositivos en tiempo real.',
    },
    ctaFinal: {
      title: 'Conoce MapIt para tu negocio.',
      description: 'Explora herramientas para organizar espacios, disponibilidad y reservas.',
      cta: SHARED.requestAccess,
    },
  },

  businessApplication: {
    title: 'Solicitá incorporar tu negocio',
    intro:
      'Contanos sobre tu negocio. Revisaremos la solicitud y te escribiremos al correo de contacto.',
    businessName: 'Nombre comercial',
    vertical: 'Tipo de negocio',
    verticalPlaceholder: 'Seleccioná una opción',
    restaurant: 'Restaurante',
    nightclub: 'Discoteca',
    eventHall: 'Salón de eventos',
    hotel: 'Hotel',
    location: 'Ciudad o ubicación',
    contactName: 'Nombre de contacto',
    contactEmail: 'Correo de contacto',
    contactPhone: 'Teléfono (opcional)',
    submit: 'Enviar solicitud',
    submitting: 'Enviando…',
    invalid: 'Revisá los datos obligatorios y sus longitudes.',
    failed: 'No pudimos enviar la solicitud. Intentá nuevamente.',
    rateLimited: 'Recibimos demasiados intentos. Esperá un momento y volvé a intentar.',
    success:
      'Recibimos tu solicitud. Si corresponde, recibirás un correo para verificar tu contacto.',
    unavailable: 'Las solicitudes de incorporación no están disponibles en este momento.',
    verifyTitle: 'Verificación de contacto',
    verifyPending: 'Verificando…',
    verifyDone: 'Procesamos el enlace. Si es válido, tu contacto quedó verificado.',
    back: 'Volver a negocios',
  },
  activation: {
    title: 'Activa tu cuenta',
    intro: 'Define tu contraseña para comenzar a usar MapIt con tu organización.',
    emailLabel: 'Correo',
    passwordLabel: 'Contraseña',
    passwordConfirmLabel: 'Confirma tu contraseña',
    submit: 'Activar cuenta',
    submitting: 'Activando…',
    toggleShow: 'Mostrar contraseña',
    toggleHide: 'Ocultar contraseña',
    missingLink: 'El enlace está incompleto: pide un nuevo correo de invitación.',
    passwordRequired: 'Ingresa una contraseña.',
    passwordMismatch: 'Las contraseñas no coinciden.',
    passwordWeak: 'Usa al menos 8 caracteres, con mayúsculas, minúsculas, un número y un símbolo.',
    success: 'Tu cuenta quedó activada. Ya puedes iniciar sesión.',
    goToLogin: 'Ir al inicio de sesión',
    backLanding: 'Volver al inicio',
    errors: {
      invalid: 'El enlace de activación no es válido o ya fue usado.',
      expired: 'El enlace caducó (válido por 24 horas). Pide uno nuevo.',
      duplicate: 'Ya existe una cuenta con este correo.',
      generic: 'No se pudo activar la cuenta. Inténtalo de nuevo.',
    },
  },
  reservas: {
    hero: {
      titleA: 'Encuentra el lugar perfecto y',
      titleB: 'reserva tu espacio',
      subtitle:
        'Explora una gran variedad de establecimientos, compara disponibilidad y reserva en pocos clics.',
      searchPlaceholder: 'Restaurantes, hoteles, eventos…',
      searchAria: 'Buscar establecimiento',
      searchSubmitAria: 'Buscar',
    },
    search: {
      query: '¿Qué estás buscando?',
      location: 'Ubicación',
      anyLocation: 'Todas las ubicaciones',
      date: 'Fecha',
      people: 'Personas',
      partyHint: 'personas. Comprueba la capacidad del espacio antes de continuar.',
    },
    categories: {
      title: 'Explora por categoría',
      subtitle: 'Encuentra y reserva el espacio ideal según tus intereses.',
      items: [
        {
          title: 'Restaurantes',
        },
        {
          title: 'Discotecas',
        },
        {
          title: 'Eventos',
        },
        {
          title: 'Hoteles',
        },
        {
          title: 'Salones',
        },
        {
          title: 'Otros',
        },
      ],
    },
    popular: {
      viewVenue: 'Reservar',
    },
    catalog: {
      results: 'resultados en esta página',
      sort: 'Ordenar por:',
      relevant: 'Más relevantes',
      byName: 'Nombre: A–Z',
      illustrative: 'Imagen ilustrativa de la categoría',
      note: 'Fotos ilustrativas por categoría. Ubicación, categoría y orden se aplican a esta página; Eventos y Salones comparten establecimientos. La disponibilidad se consulta al elegir fecha y horario.',
    },
    steps: {
      title: 'Reservar es',
      titleAccent: 'muy fácil',
      subtitle: 'En solo 3 pasos estarás disfrutando de tu experiencia.',
      items: [
        {
          title: 'Busca',
          description: 'Encuentra el lugar ideal.',
        },
        {
          title: 'Selecciona',
          description: 'Elige fecha y horario.',
        },
        {
          title: 'Confirma',
          description: 'Recibe tu reserva y listo.',
        },
      ],
    },
    cta: {
      title: 'Explora, descubre y reserva',
      subtitle: 'Tu próxima experiencia está a un clic de distancia.',
      action: 'Explorar establecimientos',
    },
  },
  qrSimulation: {
    mock: 'QR de prueba — No procesa dinero real',
    title: 'Simulación de pago',
    intro:
      'Este código QR pertenece a una demostración de MapIt. Al escanearlo no se cobra dinero ni se confirma una reserva.',
    whatHappens:
      'Solo una acción explícita envía el resultado de prueba. Confirmar el pago no registra tu llegada ni ocupa el espacio.',
    tokenLabel: 'Identificador de simulación',
    invalid: 'Este enlace de simulación no es válido o está incompleto.',
    back: 'Volver a MapIt',
    attemptIntro:
      'Este QR corresponde al cobro de una reserva concreta. No procesa dinero real y no confirma nada por sí solo.',
    unavailable: 'La simulación no está habilitada en este entorno. El intento no fue modificado.',
    confirmAction: 'Confirmar pago',
    cancelAction: 'Cancelar pago',
    attemptResult: {
      CONFIRMED: 'Pago de prueba confirmado. Confirmar el pago no registra tu llegada.',
      CANCELLED: 'Intento cancelado sin cobro. La reserva no fue cancelada.',
      EXPIRED: 'El intento de pago expiró sin cobro.',
      FAILED: 'La simulación marcó el intento como fallido.',
      RECONCILIATION_REQUIRED: 'El pago de prueba requiere revisión. No inicies otro pago.',
    },
  },
  payment: {
    receiptTitleLead: 'Pago de anticipo',
    receiptTitleAccent: 'confirmado',
    paymentInstructions: 'Forma de pago',
    scanBankQr: 'Escaneá el QR para completar el pago',
    bankQrInstructions:
      'Escaneá el QR para completar el pago. Tu reserva se mantendrá pendiente hasta que el pago sea confirmado.',
    bankQrHelp:
      'Escaneá este código desde tu app bancaria o billetera compatible para completar el anticipo.',
    verifyPayment: 'Verificar pago',
    titleLead: 'Completá tu',
    titleAccent: 'anticipo',
    checkoutSteps: ['Pago del anticipo', 'Confirmación', 'Reserva finalizada'],
    important: 'Importante',
    simulationMethod: 'Simulación de pago',
    testQr: 'QR de prueba',
    copyReference: 'Copiar referencia de reserva',
    referenceCopied: 'Referencia copiada',
    copyError: 'No pudimos copiar la referencia. Podés seleccionarla y copiarla.',
    brand: 'MapIt',
    back: 'Volver a establecimientos',
    title: 'Completa tu anticipo',
    intro: 'Finalizá tu reserva con un pago anticipado y asegurá tu espacio.',
    simulation: 'SIMULACIÓN',
    simulationNotice: 'Vista de demostración. No se cobra dinero ni se confirma una reserva real.',
    scenario: 'Escenario de demostración',
    scenarios: {
      loading: 'Cargando',
      error: 'Error de conexión',
      PENDING: 'Pago pendiente',
      PENDING_MANUAL_VERIFICATION: 'Verificación manual',
      CONFIRMED: 'Pago confirmado',
      CANCELLED: 'Pago cancelado',
      FAILED: 'Pago fallido',
      EXPIRED: 'Pago expirado',
      RECONCILIATION_REQUIRED: 'Requiere conciliación',
    },
    summary: 'Tu reserva',
    expiresAt: 'Vencimiento del intento',
    mockNotice: 'Simulado — sin dinero real',
    mockConfirmed: 'Pago de prueba confirmado',
    mockReceiptIntro:
      'Tu reserva está confirmada mediante una simulación, sin dinero real. Consultar este comprobante no registra tu llegada.',
    attemptQrTitle: 'QR de este intento de pago',
    refreshing: 'Actualizando estado…',
    receiptIssuing: 'Preparando tu comprobante…',
    receiptRetry: 'Reintentar comprobante',
    reservationReference: 'Referencia de reserva',
    date: 'Fecha',
    time: 'Horario',
    spaces: 'Espacios seleccionados',
    total: 'Total de la reserva',
    deposit: 'Anticipo a pagar',
    paidDeposit: 'Anticipo verificado',
    balance: 'Saldo pendiente',
    currency: 'Moneda',
    amountNote: 'El anticipo se descuenta del total de tu reserva.',
    paymentMethod: 'Método de pago',
    methodHelp: 'El método seleccionado determina cómo se verifica el pago.',
    methods: { mock: 'Pasarela de demostración', static: 'QR bancario del establecimiento' },
    mockNote: 'La pasarela simulada permite revisar los estados sin usar una cuenta bancaria.',
    manualNote:
      'El establecimiento debe verificar el ingreso antes de confirmar el pago. Una captura no confirma la operación.',
    noBankQr: 'Este establecimiento no tiene un QR bancario cargado.',
    bankQrAlt: 'QR bancario proporcionado por el establecimiento',
    simulationAction: 'Simular confirmación',
    simulateManual: 'Simular revisión del establecimiento',
    simulateCta: 'Simular pago',
    attemptQrAlt: 'QR de simulación de este pago',
    attemptQrHelp:
      'Este QR abre la simulación de este cobro en otro dispositivo. No es un QR bancario ni realiza un cobro.',
    historicalMethodLabel: 'Método de este intento de pago',
    status: 'Estado del pago',
    paymentReference: 'Referencia de pago',
    statusDetails: {
      PENDING: 'El pago todavía no se ha recibido. La reserva permanece pendiente de confirmación.',
      PENDING_MANUAL_VERIFICATION:
        'El establecimiento está pendiente de comprobar el ingreso. No vuelvas a pagar si ya realizaste la transferencia.',
      CONFIRMED: 'El anticipo está verificado. Puedes consultar tu comprobante.',
      CANCELLED:
        'Cancelaste este intento sin cobro. Tu reserva no fue cancelada; un nuevo intento depende del plazo y la disponibilidad.',
      FAILED: 'La operación no se completó. Revisa el método antes de intentarlo de nuevo.',
      EXPIRED: 'El intento de pago venció. Consulta la disponibilidad antes de iniciar otro cobro.',
      RECONCILIATION_REQUIRED:
        'El ingreso necesita revisión del establecimiento. No realices otro pago mientras se resuelve.',
    },
    receipt: 'Ver comprobante',
    retry: 'Volver a intentar',
    loading: 'Consultando tu reserva…',
    loadError: 'No pudimos consultar el pago. Revisa tu conexión y vuelve a intentarlo.',
    unavailableTitle: 'El pago en línea aún no está disponible',
    unavailable:
      'La integración de pagos de este establecimiento todavía no está habilitada. Contacta con el establecimiento para continuar.',
    unavailableReasons: {
      PAYMENT_PENDING:
        'Ya hay un cobro en curso para esta reserva. No inicies otro pago; espera a que se actualice su estado.',
      PAYMENT_POLICY_DISABLED:
        'El establecimiento aún no habilitó el cobro de esta reserva. Contacta con el establecimiento para continuar.',
      PAYMENT_METHOD_UNAVAILABLE:
        'No hay un método de cobro disponible para esta reserva. Contacta con el establecimiento.',
      PAYMENT_WINDOW_EXPIRED:
        'El plazo para pagar esta reserva terminó. Contacta con el establecimiento antes de realizar otro pago.',
      PAYMENT_RECONCILIATION_REQUIRED:
        'El ingreso requiere conciliación. No realices otro pago y contacta con el establecimiento.',
      RESERVATION_NOT_PAYABLE:
        'El estado actual de la reserva no admite un nuevo cobro. Contacta con el establecimiento.',
    },
    notFoundTitle: 'No encontramos esta reserva',
    notFound:
      'El enlace no corresponde a una reserva disponible. Comprueba la dirección o contacta con el establecimiento.',
    reconnect: 'Actualizar estado',
    reconnecting: 'Conectando las actualizaciones…',
    connected: 'Actualizaciones conectadas',
    notStarted: 'Cobro por iniciar',
    startHelp:
      'Genera el cobro con el método seleccionado. El importe lo determina el establecimiento.',
    startPayment: 'Generar cobro',
    working: 'Procesando…',
    actionError: 'No pudimos completar la operación. Actualiza el estado antes de reintentar.',
    receiptIssueError:
      'El pago está verificado, pero no pudimos obtener el comprobante. Inténtalo de nuevo.',
    unknownTotal:
      'El establecimiento no ha definido el importe total. El anticipo mostrado es el único importe de cobro confirmado.',
    checkedIn: 'Llegada registrada',
    share: 'Abrir este pago en otro dispositivo',
    shareHelp: 'Este QR abre la pantalla de MapIt. No es un QR bancario ni realiza un cobro.',
    shareQrAlt: 'QR del enlace seguro a esta pantalla de pago',
    qrError: 'No pudimos generar el QR. Puedes usar el enlace de esta página.',
    qrLoading: 'Preparando el QR…',
    receiptTitle: 'Tu reserva está confirmada',
    receiptIntro: 'Conserva este comprobante y preséntalo al llegar al establecimiento.',
    receiptDocument: 'Comprobante digital MapIt',
    receiptNote: 'Este comprobante no es una factura fiscal ni un recibo emitido por el banco.',
    receiptQr: 'QR de verificación de la reserva',
    receiptQrHelp: 'El personal autorizado consulta la reserva antes de registrar tu llegada.',
    receiptReference: 'Referencia segura del comprobante',
    notCheckedIn: 'Llegada pendiente',
    receiptInvalidTitle: 'Comprobante no disponible',
    receiptInvalid:
      'El enlace es inválido o el pago no está verificado. Contacta con el establecimiento.',
    receiptLoading: 'Consultando el comprobante…',
    receiptBack: 'Volver al pago',
    statusLabels: {
      CREATED: 'Pendiente de confirmación',
      CONFIRMED: 'Confirmada',
      ACTIVE: 'En curso',
      CANCELLED: 'Cancelada',
      RELEASED: 'Finalizada',
    },
  },
  publicSpace: {
    skipToContent: 'Ir al contenido',
    position: 'Posición en el sector',
    capacity: 'Capacidad informada',
    unnamed: '{type} sin nombre',
  },
  availability: {
    chooseTitle: 'Elegí tu espacio',
    chooseHint: 'Seleccioná la mesa o área disponible para continuar con tu reserva.',
    chooseFor: 'Seleccioná espacios libres para el {date} de {start} a {end}.',
    selectionHelp: 'Podés elegir un espacio desde la lista o directamente en el plano.',
    selectionUnavailable:
      'El espacio elegido ya no está disponible para este horario. Elegí otro espacio.',
    editDate: 'Cambiar fecha u horario',
    reserveBadge: 'Hacé tu reserva',
    heroTitle: 'Reservá tu espacio',
    heroAccent: 'en pocos pasos',
    heroSubtitle: 'Consultá la disponibilidad, elegí tu espacio y confirmá tu reserva.',
    stepAvailability: 'Disponibilidad',
    stepAvailabilityHint: 'Elegí fecha y horario',
    stepSpace: 'Elegir espacio',
    stepSpaceHint: 'Seleccioná tu mesa o área',
    stepConfirm: 'Confirmar',
    stepConfirmHint: 'Revisá y finalizá tu reserva',
    consultTitle: 'Consultá la disponibilidad',
    consultHint: 'Elegí fecha, horario y cantidad de personas para tu reserva.',
    previousMonth: 'Mes anterior',
    nextMonth: 'Mes siguiente',
    timeChoices: 'Elegí la hora de inicio',
    spaceView: 'Vista del espacio',
    mapEmptyTitle: 'Tu próximo espacio te espera',
    mapEmptyHint: 'Consultá una fecha y un horario para explorar el plano del establecimiento.',
    found: 'Disponibilidad encontrada',
    availableOne: '1 espacio disponible',
    availableMany: '{count} espacios disponibles',
    establishmentDetails: 'Información del establecimiento',
    title: 'Consulta disponibilidad',
    subtitle: 'Elige fecha y horario antes de seleccionar tu espacio.',
    intervalRequired:
      'Elige una fecha y las horas de inicio y fin. La hora de fin debe ser posterior a la de inicio.',
    startTime: 'Hora de inicio',
    arrivalTime: 'Hora de llegada',
    arrivalChoices: 'Elegí la hora de llegada',
    arrivalRequired: 'Elegí una fecha y una hora de llegada.',
    arrivalInvalid: 'Elegí una llegada futura que permita completar la reserva ese mismo día.',
    arrivalFor: 'Elegí un espacio libre para el {date} a las {start}.',
    endTime: 'Hora de fin',
    floor: 'Piso',
    sector: 'Sector',
    mapTitle: 'Plano del sector',
    expandMap: 'Ampliar mapa',
    closeMap: 'Cerrar mapa',
    expandedMapTitle: 'Plano ampliado',
    mapHelp: 'Elige en el plano o en la lista. Usa los controles para acercar o mover el plano.',
    mapTools: 'Controles del plano',
    zoomIn: 'Acercar el plano',
    zoomOut: 'Alejar el plano',
    fitMap: 'Ver el plano completo',
    panMap: 'Mover el plano',
    mapMissing: 'El plano no está disponible. Puedes elegir un espacio de la lista.',
    legend: 'La disponibilidad corresponde al horario elegido, no a la ocupación en tiempo real.',
    states: {
      AVAILABLE: 'Disponible',
      RESERVED: 'Reservado',
      UNAVAILABLE: 'No disponible',
    },
    listTitle: 'Elige un espacio',
    selected: 'Espacio seleccionado',
    continue: 'Continuar',
    selectedVenue: 'Establecimiento',
    dateLabel: 'Fecha de reserva',
    search: 'Buscar espacios',
    searching: 'Buscando espacios…',
    resultsTitle: 'Espacios disponibles',
    resultDatePrefix: 'Disponibles para',
    elementCode: 'Código',
    empty: 'No hay espacios disponibles para esta fecha. Prueba con otro día.',
    error: 'No pudimos consultar la disponibilidad. Revisa tu conexión e inténtalo de nuevo.',
    retry: 'Volver a intentar',
    back: 'Volver a establecimientos',
    book: 'Reservar',
    types: {
      TABLE: 'Mesa',
      BAR: 'Barra',
      SECTOR_ZONE: 'Zona',
      STAGE: 'Escenario',
      SEAT: 'Butaca',
      ROOM: 'Habitación',
      DECOR: 'Decoración',
    },
  },
  booking: {
    title: 'Completa tu reserva',
    contactTitle: '¿A nombre de quién reservamos?',
    contactIntro: 'Datos de contacto para esta reserva.',
    required: '(obligatorio)',
    optional: 'Opcional',
    countryCode: 'Prefijo de país',
    phonePlaceholder: 'Tu número de celular',
    phoneHint: 'Podés continuar sin agregar un celular.',
    summaryTitle: 'Resumen de tu reserva',
    address: 'Dirección',
    duration: 'Duración',
    schedule: 'Horario',
    editTime: 'Cambiar horario',
    editSpace: 'Cambiar espacio',
    readyTitle: 'Todo listo para tu reserva',
    readyHint: 'Revisá tus datos antes de confirmar.',
    goBack: 'Volver',
    subtitle: 'Revisa la fecha y tus datos para confirmar el espacio.',
    confirmTitle: 'Confirma tu selección',
    confirmHelp:
      'Revisa el espacio y el horario antes de introducir tus datos. Seleccionar no crea una reserva.',
    confirm: 'Confirmar espacio',
    descriptorLoading: 'Comprobando el espacio y su horario…',
    descriptorError: 'No pudimos comprobar el espacio. Vuelve a consultar su disponibilidad.',
    chooseAgain: 'Volver a elegir espacio',
    intervalRequired:
      'Este enlace no incluye un horario completo. Elige fecha, inicio y fin para continuar.',
    ownLoading: 'Consultando los espacios de tu reserva…',
    ownUnavailable: 'No pudimos consultar tu reserva',
    ownRetry: 'Consultar mi reserva',
    detailsBack: 'Revisar selección',
    selectedSpace: 'Espacio seleccionado',
    elementCode: 'Código',
    dateLabel: 'Fecha de reserva',
    startTimeLabel: 'Hora de inicio',
    endTimeLabel: 'Hora de fin',
    customerTitle: 'Tus datos',
    fullNameLabel: 'Nombre completo',
    emailLabel: 'Correo electrónico',
    phoneLabel: 'Número de celular',
    submit: 'Confirmar reserva',
    submitting: 'Creando reserva…',
    back: 'Volver a disponibilidad',
    successTitle: 'Reserva registrada',
    successMessage:
      'La reserva fue creada. Consulta las condiciones de pago para completar su confirmación.',
    continuePayment: 'Continuar al pago',
    reservationCode: 'Código de reserva',
    when: 'Fecha y hora',
    timezone: 'Zona horaria',
    newReservation: 'Hacer otra reserva',
    viewHistory: 'Ver mis reservas',
    fieldRequired: 'Completa este campo.',
    dateInvalid: 'Elige una fecha válida.',
    timeInvalid: 'La hora de fin debe ser posterior a la de inicio.',
    fullNameInvalid: 'Ingresa tu nombre completo.',
    emailInvalid: 'Ingresa un correo válido.',
    phoneInvalid: 'El teléfono no puede superar los 32 caracteres.',
    errors: {
      unavailable:
        'El espacio ya no está disponible para ese horario. Vuelve a consultar la disponibilidad.',
      notFound: 'El establecimiento o el espacio ya no están disponibles.',
      invalid: 'Revisa los datos de la reserva e inténtalo de nuevo.',
      generic: 'No pudimos confirmar la reserva. Revisa tu conexión e inténtalo de nuevo.',
    },
  },
  publicCatalog: {
    title: 'Establecimientos disponibles',
    loading: 'Buscando establecimientos…',
    empty: 'No encontramos establecimientos con esa búsqueda.',
    error: 'No pudimos cargar los establecimientos. Inténtalo de nuevo.',
    retry: 'Reintentar',
    timezone: 'Zona horaria',
    types: {
      RESTAURANT: 'Restaurante',
      NIGHTCLUB: 'Discoteca',
      EVENT_HALL: 'Salón de eventos',
      HOTEL: 'Hotel',
    },
  },
  myReservations: {
    title: 'Mis reservas',
    intro: 'Recibe un enlace en tu correo para consultar tus reservas. No necesitas una cuenta.',
    back: 'Volver a establecimientos',
    emailLabel: 'Correo electrónico',
    invalidEmail: 'Ingresa un correo válido.',
    request: 'Enviar enlace',
    requesting: 'Enviando solicitud…',
    sent: 'Si el correo está registrado, recibirás un enlace para acceder a tus reservas.',
    exchanging: 'Verificando el enlace…',
    logout: 'Salir de mis reservas',
    upcoming: 'Próximas',
    past: 'Pasadas',
    upcomingEmpty: 'Todavía no hay reservas próximas.',
    pastEmpty: 'Todavía no hay reservas pasadas.',
    loading: 'Cargando tus reservas…',
    loadMore: 'Cargar más',
    retry: 'Volver a intentar',
    dates: 'Horario',
    spaces: 'Espacios reservados',
    spaceCode: 'Código de espacio',
    timezone: 'Zona horaria',
    status: 'Estado',
    statusLabels: {
      CREATED: 'Creada',
      CONFIRMED: 'Confirmada',
      ACTIVE: 'En curso',
      RELEASED: 'Finalizada',
      CANCELLED: 'Cancelada',
    },
    errors: {
      request: 'No pudimos solicitar el enlace. Revisa tu conexión e inténtalo de nuevo.',
      rateLimit: 'Hay demasiadas solicitudes. Espera unos minutos e inténtalo de nuevo.',
      linkInvalid: 'El enlace no es válido, ya fue usado o caducó. Solicita uno nuevo.',
      expired: 'Tu acceso caducó. Solicita un nuevo enlace para consultar tus reservas.',
      revoke:
        'Se borraron tus datos de este dispositivo, pero no pudimos confirmar el cierre remoto. El acceso caducará automáticamente.',
      history: 'No pudimos cargar esta sección. Revisa tu conexión e inténtalo de nuevo.',
    },
  },
} as const;

const CATALOGS = {
  es: STRINGS_ES,
  en: PUBLIC_STRINGS_EN,
  'ja-JP': PUBLIC_STRINGS_JA,
} satisfies Record<'es' | 'en' | 'ja-JP', DeepPartial<LocalizedShape<typeof STRINGS_ES>>> &
  Record<
    'en' | 'ja-JP',
    Pick<
      LocalizedShape<typeof STRINGS_ES>,
      | 'reservas'
      | 'publicCatalog'
      | 'venueIdentity'
      | 'availability'
      | 'booking'
      | 'payment'
      | 'qrSimulation'
      | 'publicSpace'
    >
  >;

export const STRINGS = createLocalizedCatalog<typeof STRINGS_ES>(CATALOGS, 'es');
export const localizeString = createLocalizedTextResolver(CATALOGS, 'es');

export function localizeSpaceName(space: {
  readonly name: string;
  readonly label?: string | null;
  readonly type?: string | null;
}): string {
  const type = space.type as keyof typeof STRINGS_ES.availability.types;
  if (
    space.label?.trim() ||
    !Object.hasOwn(STRINGS_ES.availability.types, type) ||
    space.name !==
      STRINGS_ES.publicSpace.unnamed.replace('{type}', STRINGS_ES.availability.types[type])
  )
    return space.name;
  return STRINGS.publicSpace.unnamed.replace('{type}', STRINGS.availability.types[type]);
}

export type PublicStrings = typeof STRINGS_ES;
