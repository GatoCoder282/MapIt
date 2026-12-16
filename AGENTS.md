# MapIt — contexto para agentes

Monorepo multi-tenant: Angular 22 + Spring Boot 4 / Java 25 + PostgreSQL 17.
`console` es staff con JWT; `public-web` es anónimo: no importar `@mapit/auth` allí.
Entorno: `README.md`; flujo de entrega: `CONTRIBUTING.md`; fallos: `TROUBLESHOOTING.md`.

## Antes de editar

Lee el `AGENTS.md` de la zona antes de editar; aquí se resumen solo límites compartidos:

| Instrucciones                     | Cuándo leerlas                                                 |
| --------------------------------- | -------------------------------------------------------------- |
| `apps/backend/AGENTS.md`          | Capas hexagonales, ArchUnit, trampas de Boot 4/Jackson 3       |
| `apps/console/AGENTS.md`          | Staff: MVVM/signals, contexto operativo, i18n, config runtime  |
| `apps/public-web/AGENTS.md`       | Público: sin sesión de staff, tenant por URL, bundle limitado  |
| `libs/AGENTS.md`                  | APIs públicas, dependencias permitidas, puerto del mapa        |
| `packages/api-contract/AGENTS.md` | OpenAPI; STOMP se documenta aparte en `docs/api/`              |
| `apps/e2e/AGENTS.md`              | Playwright con stack completo                                  |
| `infra/AGENTS.md`                 | Compose, Unleash/proxy, variables y volúmenes                  |
| `specs/AGENTS.md`                 | CU/HU: spec → plan → tasks antes del código                    |
| `docs/AGENTS.md`                  | ADR y DBML; `use_cases.md` manda sobre `project_definition.md` |

Para migraciones, flags o tickets Jira: skills `new-migration`, `new-feature-flag`, `ticket-delivery`.

## Entorno y arranque

- Usa Node 24, JDK 25 y el pin `pnpm@11.9.0` de `package.json`, aunque `engines` permita Node 22. No necesitas Gradle ni Angular CLI globales.
- `pnpm install` → `pnpm setup` → `pnpm dev`. Docker debe estar activo para setup, dev y Testcontainers; `pnpm doctor` diagnostica requisitos y puertos.
- `setup` crea `.env` desde `.env.example` con un JWT secret propio y conserva uno completo existente. Si faltan claves, el diagnóstico inicial aborta: añádelas manualmente desde `.env.example` y repite `pnpm setup`. Añade nuevas variables a `.env.example`; nunca versiones `.env`.
- **Lee las advertencias de setup:** puede terminar con éxito aunque fallen migraciones, flags o codegen. Si ya hay `node_modules`, no reinstala dependencias.
- `pnpm dev:front` levanta infra + ambas apps, **no el backend**; `pnpm dev:back` levanta infra + backend. `pnpm fe:console` / `pnpm fe:public` arrancan solo Angular, sin Docker (`:4200` / `:4300`).
- `pnpm dev` / `dev:back` inyectan el perfil Spring `dev` si `SPRING_PROFILES_ACTIVE` no está definido. `pnpm be:run` carga `.env` (donde `dev` es el valor por defecto) y respeta variables ya definidas. En los wrappers, un `JAVA_HOME` válido de `.env` tiene prioridad sobre el del shell. El perfil `dev` habilita los pagos mock.
- Reutiliza una sesión existente si los puertos están ocupados. Ctrl+C detiene los procesos de dev pero deja contenedores; `pnpm stop` baja contenedores, **no** Angular/Java del host.
- PostgreSQL en el host: **5433**, no 5432 (dentro de Docker: 5432). `pnpm infra:reset` **borra volúmenes y datos**.
- Conserva `allowBuilds` y `publicHoistPattern` de `pnpm-workspace.yaml`: sin ellos pueden fallar esbuild o la resolución de imports del dev server.

## Contrato, datos y límites

- **Contrato primero:** `packages/api-contract/openapi.yaml` → `pnpm api:lint` → `pnpm api:gen` → implementar. No edites ni versiones salidas `generated/`; el cliente TS vive en `libs/api-client/src/lib/generated/`.
- Regenera antes de typecheck/tests/build frontend en un checkout limpio. `pnpm api:check` solo compara el hash guardado del contrato; **sin cliente generado avisa pero sale con éxito**. No sustituye lint ni codegen. `pnpm api:mock` sirve el contrato en `:4010`.
- `pnpm api:gen` genera **solo TypeScript** (`tools/scripts/gen-api.mjs` invoca `typescript-angular`); no genera interfaces Java, aunque `packages/api-contract/AGENTS.md` y `CONTRIBUTING.md` afirmen lo contrario. Usa Java del PATH o Docker; **no carga `.env` ni aplica su `JAVA_HOME`**, a diferencia del wrapper Gradle. Puede salir con éxito sin generar: comprueba la salida, no solo el código de retorno.
- Staff: tenant del claim JWT `tenant`, nunca de header/query. Las rutas públicas resuelven el tenant desde la URL validada por backend; no confíes en un tenant arbitrario del cliente.
- Tablas de negocio: `tenant_id NOT NULL`, índice `(tenant_id, id)` y RLS (`enable_tenant_isolation`). Sin `app.tenant_id`, RLS devuelve 0 filas a propósito.
- El datasource usa `mapit_app` (sin bypass de RLS); Flyway usa el owner `mapit`. No sustituyas el usuario de runtime por el owner para resolver consultas vacías (`apps/backend/bootstrap/src/main/resources/application.yml`).
- Esquema solo por Flyway: `pnpm db:new "…"`, `pnpm db:migrate`. Nunca edites una migración aplicada o mergeada ni cambies `ddl-auto: validate` a `update`. Actualiza `docs/db/mapit.dbml` en el mismo commit y añade prueba de aislamiento si creas tablas.
- No imports entre features Angular; usa `core/` para estado compartido de una app y `libs/` entre apps (API pública en `src/index.ts`, sin imports profundos). Textos visibles en `STRINGS` y sus catálogos por idioma; convenciones MVVM/Angular en los `AGENTS.md` de cada app.
- ESLint se configura en la raíz y `packages/config-eslint/`, no por app. Logs del navegador por `@mapit/logging`; solo su adaptador usa `console`. Estilos compartidos: `@use 'ui-kit/styles/tokens'` (include path `libs`).
- Las restricciones de imports se mantienen juntas en `packages/config-eslint/boundaries.js`: redefinir `no-restricted-imports` en otro bloque reemplaza las anteriores, no las fusiona.
- Flags: `pnpm new:flag clave tipo` mantiene enum Java, catálogo TS y bootstrap Unleash; el argumento CLI es `kill_switch` (el script lo convierte a `kill-switch` para Unleash). Revisa su activación en Unleash. El navegador usa `unleash-proxy` (`:3063`) en local y la Frontend API con token _frontend_ al desplegar (ADR-0013), nunca la API admin ni la de cliente.

## Despliegue y QA

Entornos, variables y slot de QA: [`docs/deployment/README.md`](docs/deployment/README.md) (ADR-0012).

- Las ramas de tickets siguen `feat/<usuario>/<ticket>-<slug>` en ASCII; también existen ramas históricas `feat/<ticket>-<slug>`. Usa el prefijo `feat/` para que ambas queden cubiertas por `feat/**`.
- Mantén en `vercel.json` `"**": false`, `"feat/**": true` y `"main": true`. Si una rama de ticket usa otro prefijo, añade una regla `git.deploymentEnabled` que permita ese patrón antes de subirla.
- Todo preview `feat/**` usa el backend y la BD de QA. Para probar tu rama con su backend, toma el slot QA: etiqueta `qa` en el PR o `gh workflow run qa-deploy.yml -f branch=<rama>`, rebaseada sobre `main`. Comparte con QA los alias que comenta el workflow, no la URL del preview.
- **Al tomar el slot QA, la BD se restaura desde producción por defecto**; los pushes `synchronize` conservan sus datos. En dispatch manual, añade `-f reset_db=false` para conservarlos.
- **Nunca actives las PR Previews de Render en MapIt-production**: corren con la BD de producción y aplican migraciones de ramas sin mergear.
- Si el preview o el workflow fallan, revisa el deployment y reporta el error antes de dar el ambiente por listo.

## Verificación y entrega

- Antes de cada push: `pnpm check`. Ejecuta formato, lint, tipos, tests/build frontend, hash API y build backend; **omite backend si falta Java/wrapper**. No ejecuta `integrationTest`, E2E ni `api:lint`; CI los valida en jobs separados. Tampoco incluye las verificaciones de tooling/E2E indicadas abajo (`.github/workflows/ci.yml`).
- Tooling: `node --test tools/scripts/*.test.mjs` (CI lo exige y `check` no lo incluye); uno puntual: `node --test tools/scripts/new-flag.test.mjs`.
- Formato de un archivo: `pnpm exec prettier --write AGENTS.md` (sustituye la ruta). `pnpm fmt` formatea **todo** el repo y ejecuta Spotless; para Java solamente: `pnpm be:fmt`.
- `pnpm be:test` ejecuta unitarios + ArchUnit y, por una excepción actual, también `TenantApiIntegrationTest` (sin tag `integration`): **requiere Docker**, igual que el build backend de `pnpm check`. `pnpm be:it` ejecuta solo tests etiquetados `integration`. `pnpm fe:test`: Vitest de console, public-web **y libs**.
- Backend puntual desde la raíz: `node tools/scripts/gradle.mjs :bootstrap:test --tests "com.mapit.ClaseTest"` (cambia módulo/clase; usa `integrationTest` para tests etiquetados `integration`, pero `:bootstrap:test` para `TenantApiIntegrationTest`). `be:test` abarca todos los módulos, no solo `bootstrap`. El wrapper carga `.env`, aplica Java y selecciona `gradlew.bat` en Windows.
- Frontend puntual: `pnpm exec ng test console --no-watch --include "**/archivo.spec.ts"`; sustituye `console` por `public-web` o **`libs`** (un único proyecto de tests para todas las libs).
- `pnpm fe:typecheck` usa `tsc`, no comprueba plantillas Angular. Para verificar plantillas/SCSS y presupuestos de una app: `pnpm exec ng build console` (o `public-web`); el build predeterminado es producción (`angular.json`).
- E2E: `pnpm e2e:install` una vez; levanta el stack con `pnpm dev` o `pnpm infra:full` antes de `pnpm e2e` (Playwright no inicia servidores). Focalizado: `pnpm --filter @mapit/e2e exec playwright test --project=console tests/console/archivo.spec.ts`.
- Al tocar E2E, ejecuta también `pnpm --filter @mapit/e2e typecheck` (ausente de `check` y CI).
- Entrega CU/HU siguiendo `specs/AGENTS.md`; registra descubrimientos en las notas de ejecución de `tasks.md`. Ramas/PR apilados Jira y enlace a spec: `CONTRIBUTING.md` y `.github/pull_request_template.md`.
- Husky ejecuta lint-staged al commit y commitlint exige Conventional Commits. Pasar el hook no equivale a `pnpm check`: lint-staged permite hasta 5 warnings, `fe:lint` exige 0.
