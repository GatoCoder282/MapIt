# Tareas — HU-7.08 Observabilidad operativa y salud de tenants

## MAP-308 — Indicadores, privacidad y fuentes

- [x] Documentados en `spec.md`.

## MAP-313 — Feature toggle

- [x] `mapit.s6.tenant-observability` OFF en enum Java, catálogo TS y `flags.json`.

## MAP-309 — Consultas seguras

- [x] Contrato, migración V51 y DBML.
- [x] Supresión, proyecciones, caso de uso, controlador y regla SUPER_ADMIN.

## MAP-310 y MAP-311 — Dashboard y detalle

- [x] Feature de Console con resumen, listado y detalle; textos es, en y ja.

## MAP-312 — QA

- [x] Unitarias, integración de privacidad y acceso, ViewModels y E2E.
- [x] `pnpm check` y `pnpm be:it`.
- [ ] Captura de checks en el PR.

## Notas de ejecución

- Los agregados recorren las empresas una a una, cada una en su transacción con `app.tenant_id`:
  sin `SECURITY DEFINER` ni bypass de RLS. `platform_access_log` es append-only por permisos.
- `GuardedCount` no conserva el número suprimido. La supresión complementaria evita deducirlo
  restando; el límite de comparar ventanas de 7 y 30 días queda declarado en `spec.md`.
- Las métricas de API salen de `http.server.requests` del propio proceso: se reinician al
  desplegar y no distinguen instancias.
- **Migración V47:** `main` llega a V45 con el #75 y la configuración de HU-7.07 pasa a V46 (en
  `main` había quedado repetida como V43 y Flyway no arrancaba; esta rama incluye ese arreglo).
- Retiro previsto de la flag según `flags.json`; sembrarla en cada Unleash al desplegar.
- Integración con `main` `a7cdc69` (28/11/2026): se conservan las notas de HU-7.07 y las
  referencias del DBML de ambas ramas. HU-2.04 ocupa V47 a V50; la migración de accesos de
  observabilidad pasa de V47 a V51 sin cambiar su SQL ni modificar historiales de bases de datos.
- Verificación de esta integración: `pnpm api:lint` válido (dos advertencias de respuestas 4XX),
  `pnpm api:gen`, `node --test tools/scripts/*.test.mjs` (29 pruebas) y `pnpm check` completo
  en verde (939 pruebas frontend, ambos builds y backend con ArchUnit). También pasa
  `node tools/scripts/gradle.mjs :bootstrap:integrationTest --tests "com.mapit.platform.TenantObservabilityIntegrationTest"`
  (7 pruebas con PostgreSQL aislado). No se repiten todos los IT ni E2E localmente; su validación
  y la captura de checks del nuevo commit quedan pendientes de CI.
- Corrección E2E tras CI 190: los fixtures de mapa y distribución cruzaban medianoche en
  `America/La_Paz`, infringiendo la ventana de restaurante. Mapa usa una zona IANA con mediodía
  local para mantener la reserva próxima; distribución fija el mediodía del día siguiente.
  La reserva rápida captura la respuesta real antes de entregarla al navegador para evitar
  perder su cuerpo al navegar. Los errores de creación ahora incluyen el Problem del backend.
- Validación: `pnpm check` completo en verde y los cuatro flujos afectados (mapa, distribución,
  elementos y reserva rápida) pasan en escritorio y tablet tras las repeticiones focalizadas.
  Elementos conserva su prueba original; se descartó una espera de red que bloqueaba el test.
  Se usó PostgreSQL local aislado porque la BD existente tiene checksums históricos incompatibles.
  La suite E2E completa y la evidencia del nuevo commit quedan para CI.
