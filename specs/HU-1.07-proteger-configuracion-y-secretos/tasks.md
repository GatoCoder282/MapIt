# MAP-339 — tareas y evidencia

- [x] Consultar Jira y conservar sus nueve criterios sin inventar alcances.
- [x] Árbol limpio; fetch; rama independiente desde origin/main d33bbf0.
- [x] Revisar instrucciones y escribir spec → plan → tasks antes de código.
- [x] Inventario local y clasificación; revisión HTTP pública de producción/QA sin valores.
- [x] Validación compartida en generación/carga y compatibilidad legacy.
- [x] Scanner, fixtures negativos y gates de build/CI.
- [ ] Pruebas focalizadas, pnpm check y regresión relevante.
- [x] Documentación operativa y matriz CA/evidencias final.
- [ ] Evidencia externa de permisos/rotación si corresponde; CI remoto/captura tras futuro PR autorizado.

## Notas de ejecución — 2026-12-06

Solicitud Jira leída completa: MAP-339, HU-1.07, prioridad Highest. No hay push, PR ni acciones remotas autorizadas. Rama MAP-286 conservada. Hallazgos iniciales: loaders Angular hacen spread sin validación; generador refleja algunos valores inválidos en errores; public-web distribuye dos JSON distintos. El navegador no vuelve privado un recurso por su ruta. No se publican valores de credenciales durante la auditoría.

## Evidencia final — 2026-12-06

| CA Jira | Estado                                          | Evidencia / pendiente                                                                                                                                                                                                                                                                                          |
| ------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1       | Implementado                                    | Inventario y matriz pública/privada en docs/security/client-configuration.md; review funcional de ambas apps y mecanismos Docker/Vercel/Render/scripts/CI                                                                                                                                                      |
| 2       | Verificado en alcance local; externo parcial    | Scanner de fuentes, archivos versionados y distribuciones sin hallazgos; auditoría histórica de patrones de alta confianza en refs locales: cero candidatos. No demuestra ausencia universal de secretos desconocidos, ni cubre todas las capas/imágenes, CDN, logs históricos o historia remota no disponible |
| 3       | Implementado                                    | Allowlist común en api-client, validación Node/Angular, estado inmutable después de validar, sin nuevo endpoint ni cambios OpenAPI                                                                                                                                                                             |
| 4       | Parcial/BLOQUEADO backend                       | Cuatro E2E nuevos de acceso/rechazo aprobados; nuevo test backend de seis rutas preparado. No se ejecuta cuerpo del test por Docker/WSL                                                                                                                                                                        |
| 5       | Implementado en código; pendiente administrador | Variables server-side existentes, filtros de build y contexto Docker, separación de fuentes. Confirmar variables protegidas distintas QA/producción; aquí no se cambian entornos remotos                                                                                                                       |
| 6       | Condicional; sin incidente confirmado           | No se ha confirmado un secreto privado productivo en esta auditoría. No rotar tokens frontend públicos por su sola presencia. Si el administrador identifica credenciales expuestas, debe revocar/rotar y revisar cachés/historial; no se ejecuta sin autorización                                             |
| 7       | Implementado/evidencia local                    | CLI falla con status 1 ante fixture sintético sin volcar valor; CI/build/Vercel/Docker conectados; JSON, mapas escapados, gzip y Brotli probados. CI remoto pendiente por prohibición de push/PR                                                                                                               |
| 8       | Parcial/BLOQUEADO stack real                    | 953 unitarios frontend; 20 casos finales de cargadores; 44 E2E frontend aprobados. Integración PostgreSQL y dos E2E que requieren backend no validados                                                                                                                                                         |
| 9       | Implementado                                    | Runbook de responsables, variables, clasificación, mínimo privilegio, rotación e incidentes sin valores                                                                                                                                                                                                        |

### Comandos y resultados

- node --test tools/scripts/*.test.mjs: 40/40 finales. Incluye fixtures ficticios, CLI exit 1 y salida sin secretos, separación de entorno, frontend/server, validación de URLs, scope de Unleash, legacy y JSONC. Los defaults locales Unleash reconocidos y el fixture user:password@public.example son datos de desarrollo; no se clasifican como secretos productivos.
- ng test console/public-web --include **/runtime-config.spec.ts: 10/10 por app. Ausencia/errores de carga, tipos/propiedades desconocidas, estado atómico y logs seguros, scopes frontend legítimos, fallback solo 404 local, fallo cerrado fuera de localhost.
- pnpm check, una pasada completa: formato, tipos, tests frontend (611 console + 163 public-web + 179 libs = 953), contrato API aprobados. Fallos iniciales propios: import sin uso y scanner que trató JSONC de tooling como JSON distribuible. Corregidos; pnpm fe:lint posterior y lint focal final correctos; pnpm fe:build repetido por correcciones y nueva compatibilidad, ambos artefactos/gates finales aprobados. No se presenta el pnpm check original como verde.
- Backend en pnpm check: bootstrap:test 68 aprobados y 1 initializationError TenantApiIntegrationTest por Docker; ArchUnit 12/12 aprobados. No se excluyen tests ni se desactivan gates. Integración focal CurrentStaffSecurityIntegrationTest y BusinessApplicationIsolationIntegrationTest: 2 initializationError antes de ejecutar casos. Docker Desktop devuelve unable to start; wsl --list --verbose devuelve The system cannot find the path specified. Sin cambios de discos, volúmenes o instalación/repair del host.
- E2E host/Chrome existentes, cuatro proyectos: 44/46 aprobados. Incluyen configuración (4 casos, esperan evento app.bootstrap.failed sin emitir el valor sintético), login visual, idiomas, selección de establecimiento, reservas/pagos y operaciones con fixtures frontend existentes. Los 2 fallos de operational visual captures intentan POST auth/global-login a localhost:8080 y reciben ECONNREFUSED porque no hay backend. No se cuentan como aprobados ni como integración real los flujos con HTTP mock de test. Solo se repiten los cuatro E2E de configuración tras cambiar el validador; el cierre final vuelve a aprobar 4/4. Los de stack real quedan pendientes. Typecheck E2E correcto.
- api:gen: 206 archivos realmente generados del contrato de main, ignorados por Git; api:check aprobado en check. No se cambia contrato ni se inventa endpoint de secretos. Los tests backend nuevos compilan.
- Evidencia local ignorada bajo .tmp/map339/: check.log, build-final.log, lint-final.log, compatibility-lint.log, tooling-public-entry.log, scanner-final.log, console-final.log, public-final.log, e2e-regression.log, integration.log y metadatos de auditoría HTTP. No contienen copias de tokens remotos; se preservan los estados fallidos y sus correcciones.

### Hallazgos de auditoría y compatibilidad

- Tres archivos públicos iniciales: console/assets/config.json y public-web/assets/config.json + public-web/config.json. No se encontraron claves privadas en esos JSON; sí spread sin validación, divergencia legacy y comentarios fuera de esquema. Los fallbacks constantes de public-web/core/config.ts no tienen consumidores actuales (solo sus declaraciones); no contienen secretos y la carga efectiva usa el esquema común.
- Generador ya seleccionaba variables públicas, pero algunos errores podían reflejar valores inválidos. Ahora se validan y redactan; no se imprime URL ni credencial en errores. API, WS, logging, pagos y umbrales existentes permanecen en allowlist.
- Scanner inicial detectó URL local de DB Unleash: default público de desarrollo reconocido; parametrizado con UNLEASH_DB_USER/PASSWORD conservando valores de compatibilidad, no rotado ni aplicado a un volumen existente. Nunca reutilizar esos defaults en entornos reales.
- Auditoría HTTP pública de los dos sitios de producción y sus alias QA: cuatro config.json HTTP 200; versiones legacy de public-web idénticas. Cero patrones privados detectados en esos JSON, validación final compatible. Cabeceras actuales sin no-store: los headers añadidos en esta rama no están desplegados, no se modifica CDN.
- Se detectó un falso positivo propio con tokens frontend de proyecto wildcard. Corregido con soporte de proyectos *, [] y nombre, manteniendo rechazo de _:_ y user:. Docs oficiales confirman que backend/frontend comparten formato; no se infiere rol de su sintaxis. GET a frontend/client/admin del host Unleash documentado expiró; el administrador debe confirmar tipo y permisos sin copiar el token. No se declara filtración de un token frontend legítimo.
- Entry point público Node api-client/public-config.mjs evita imports profundos o cargar Angular desde tooling; mismo validador puro, sin paquetes/almacenes adicionales. No se modifican autenticación, autorización, RLS, migraciones ni otras historias.

### Bloqueos y siguiente acción

1. Administrador del host: restaurar funcionamiento de WSL/Docker sin eliminar datos; repetir solo integración focal, TenantApiIntegrationTest y los 2 E2E bloqueados con stack real. Cerrar después la regresión de HTTP/STOMP/RLS que no pudo verificarse.
2. Administrador Unleash/entornos: confirmar tipo frontend y permisos efectivos, separación de secretos por entorno y revisión de artefactos/logs/CDN privados. Autorizar rotación/purga solo si se confirma una exposición real.
3. Tras autorización futura: PR/CI y captura de Checks verdes según ticket-delivery; ahora se prohíbe push/PR/despliegue. No se toma slot QA ni se declara ambiente remoto listo.

Veredicto: **BLOQUEADO para declarar HU-1.07 completa/lista para PR** por integración y evidencia externa pendientes. Código local, artefactos y controles posibles completados; commits locales conservados, sin push/merge/rebase/squash ni cambios en main/MAP-285/MAP-286.

### Comprobación final

- Builds finales de ambas apps y escaneo de fuentes/distribuciones aprobados, también tras ampliar compatibilidad frontend. Formato global final correcto; lint global corregido y lint focal del último cambio/entry point correctos. Node 40/40, cargadores 20/20 y E2E de seguridad finales 4/4. Metadatos de los cuatro JSON públicos finales compatibles, sin copiar tokens; no-store aún no desplegado.
- Commits locales previos al cierre documental: 9dc15e3 (spec), 2320e9b (configuración), 8d9687f (controles), c9cbdd4 (pruebas), e507425 (JSONC), 6ba3cf3 (compatibilidad de scopes), 617f0da (API pública Node). Ningún commit vacío ni hooks omitidos. Los fallos propios de lint/JSONC/scope quedaron corregidos; Docker/WSL y permisos efectivos externos siguen pendientes.
- Se conservan sin mover las refs locales main fd22d789, MAP-285 eba4811a y MAP-286 e81d8c5. Rama de trabajo MAP-339 basada en d33bbf0; sin push, PR, merge, rebase, squash ni cambios remotos. Se detienen solo los dos servidores host iniciados para esta QA.
