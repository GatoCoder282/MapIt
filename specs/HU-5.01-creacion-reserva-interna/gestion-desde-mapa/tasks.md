# Tareas

- [x] Contrato y cliente generado.
- [x] Detalle, versión, validación y persistencia interna.
- [x] Llegada atómica y seguridad de rutas.
- [x] Ficha del mapa y acciones traducibles.
- [x] Pruebas y verificación.

## Notas de ejecución

- Auditoría previa: reserva futura no cambia estado físico; Ver reserva solo expandía información, sin acciones. CREATED no tenía aceptación manual.
- Verificación inicial: 602 pruebas console, 154 public-web y 179 libs aprobadas; formato/lint/tipos/builds/hash aprobados. pnpm check falló solo por acceso sandbox a caché Gradle; build backend fuera del sandbox aprobado.
- E2E inicial: 13 aprobados, 5 fallidos por backend inaccesible, 1 interrumpido, 104 no ejecutados. BD local contiene V40–V43 legacy incompatibles; no se modifica ni resetea.
- Entorno de validación nuevo: PostgreSQL 17 en contenedor aislado, puerto 5434; el datasource conserva mapit_app con RLS. Las migraciones actuales arrancan correctamente en el clúster nuevo.
- Cinco pruebas del caso de uso y tres del store aprobadas: estados, ventana de llegada, versión, permisos, capacidad, conflicto, borrador y respuestas de una selección anterior.
- Integración PostgreSQL aprobada: petición de otro tenant rechazada, versión obsoleta rechazada y rollback completo tanto al fallar auditoría de reserva como al fallar auditoría de la mesa después de actualizarla. Llegada posterior guarda ACTIVE, checked_in_at y OCCUPIED.
- E2E de gestión aprobado en escritorio y tablet: edición persistida, aceptación, llegada, cancelación, versión obsoleta, acciones visibles al abrir y foco en el primer campo de edición. Capturas en .tmp/reservation-management-focused-final/.
- Suite E2E general ejecutada con dos workers y límite de cinco fallos: 42 aprobados, 5 fallidos, 1 interrumpido, 4 omitidos y 73 sin ejecutar. Dos fallos son el fixture del editor que programa un restaurante cruzando medianoche; otro intenta editar configuración QR con el menú deshabilitado; otro no sale de login al gestionar usuarios. El fallo inicial del flujo nuevo por carga de app mayor a 5 s se corrigió esperando el encabezado del mapa y se revalidó en ambos proyectos.
- Las reservas públicas conservan el acceso al check-in con comprobante; las mutaciones nuevas se limitan a reservas internas sin pago asociado. Editar conserva cliente y mesas, registra updated_by/updated_at; cambios de estado usan la bitácora transversal. Outbox de actualización sin información personal y compatibilidad STOMP documentada en docs/api/reservation-management-events.md.
- Ampliación solicitada: proyección Reservada inmediata para reservas futuras, manteniendo separado el snapshot físico para disponibilidad por intervalo. Regresión del monitor 10/10 aprobada; E2E de reserva rápida y gestión 4/4 aprobados en escritorio/tablet.
- Estilo MapIt aplicado desde tokens, formulario de reserva rápida, resumen de reserva pública y confirmación de usuarios. Se reemplaza confirm() de cancelación por dialog accesible con conservar/cancelar y foco nativo. Se conserva la protección de borradores y escrituras al cambiar de mesa, piso o ruta.
- Reserva pública real 2/2 aprobada en escritorio/móvil: selección de mesa, contacto, POST anónimo 201, navegación a resumen, persistencia consultada con staff, duplicado 409 y mapa con RESERVED=1/AVAILABLE=0. Las credenciales de staff solo se cargan en el origen de la consola. No se simula ni realiza un pago.
- pnpm check completo aprobado antes del último ajuste de estilo/proyección: formato, lint, tipos, 938 tests frontend, ambos builds, hash API y build/unitarios/ArchUnit backend.
- Última ejecución conjunta E2E: 6/6 aprobados (reserva rápida y gestión en escritorio/tablet; reserva pública en escritorio/móvil). Evidencia en .tmp/reservation-complete/. Typecheck E2E aprobado y build de consola aprobado con los avisos de presupuesto/CommonJS existentes.
- Verificación final con el estilo y la proyección solicitados: pnpm check completo aprobado (formato, lint sin warnings, tipos, 938 tests frontend, ambos builds, hash API, build y tests/ArchUnit backend). Log: .tmp/reservation-final-check.log. Se corrigió la regla de accesibilidad del diálogo manejando Escape en el contenedor; se evita que el espaciado entre bloques desplace su centrado. Se retiraron los servidores y el contenedor PostgreSQL temporales; se conserva la evidencia local.
- Seguimiento de la auditoría E2E: suite habitual completa aprobada, 112/112 en 12,6 minutos, sin omitidas ni reintentos locales. Se corrigieron el horario del fixture de distribución, el presupuesto común de aserciones tras montar Angular y la sincronización del editor de plantas con su respuesta de elementos (además, 3/3 repeticiones focalizadas en tablet). Se consolidaron tres casos redundantes de dashboard/arranque. Los ensayos optativos de cuenta, notificaciones y pagos conservan sus configuraciones aisladas y no se ejecutaron en esta pasada. Instrucciones en apps/e2e/README.md; resultado en .tmp/e2e-audit-verified.log y .tmp/e2e-audit-verified/.last-run.json. Los datos habituales no se modificaron: se usó PostgreSQL temporal con mapit_app y RLS.
