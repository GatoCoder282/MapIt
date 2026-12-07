# Configuración pública y secretos — MAP-339 / HU-1.07

Un recurso descargado por el navegador es público, también desde DevTools, cachés, bundles y source maps. Autenticar su URL, ofuscarlo o cambiarle el nombre no lo convierte en un almacén de secretos.

## Inventario y clasificación

| Propiedad                              | Ámbito público  | Justificación y límites                                                                   |
| -------------------------------------- | --------------- | ----------------------------------------------------------------------------------------- |
| `apiBaseUrl`                           | Ambas apps      | Base pública `/api/v1`; nunca credenciales, query, fragmento ni rutas administrativas     |
| `wsUrl`                                | Ambas apps      | Broker público `/ws`; autenticar/autorizar sigue siendo obligación del backend HTTP/STOMP |
| `unleashProxyUrl`                      | Ambas apps      | Solo proxy loopback en desarrollo o `/api/frontend`; nunca `/api/admin` o `/api/client`   |
| `unleashClientKey`                     | Ambas apps      | Capability pública del proxy o token **frontend** aprovisionado; no token SDK/admin       |
| `environment`                          | Ambas apps      | `development`, `test`, `staging`, `production`; no permite relajar autorización           |
| `logLevel`                             | Ambas apps      | Nivel de catálogo; no habilita registro de payloads, identidades o secretos               |
| `paymentPreviewEnabled`                | Ambas apps      | Preferencia visual ya soportada; no habilita cobros ni sustituye gates/backend            |
| `paymentPublicOrigin`                  | Ambas apps      | Origen público del comprobante, sin ruta ni credenciales; puede ser null                  |
| `consoleBaseUrl`                       | Solo public-web | Origen de consola para navegación; no contiene sesión ni credenciales                     |
| `mapIncidentThresholds`                | Solo console    | Tres enteros no negativos: critical, urgent, preventive; solo visualización               |
| Cualquier otra propiedad, incluso `//` | Prohibida       | Evita expansión silenciosa; documentar comentarios aquí, no en el JSON                    |

Privados: JWT/signing keys, contraseñas de Postgres/runtime/SUPER_ADMIN/SMTP, connection strings con autenticación, tokens Unleash admin/SDK, secretos OAuth/proveedores/pagos, credenciales cloud/deploy/CI. Permanecen en variables de servidor existentes. Los nombres anteriores no autorizan exponer sus valores en otro campo.

## Producción, QA/staging y desarrollo

| Mecanismo                 | Generación, consumo y publicación                                                                                                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desarrollo host           | `apps/console/public/assets/config.json`; `apps/public-web/public/assets/config.json`; Angular carga unknown y valida antes de actualizar estado                                                                          |
| Legacy public-web         | `apps/public-web/public/config.json` debe ser idéntico al canónico; mismo scanner y cache no-store                                                                                                                        |
| Docker                    | `frontend.Dockerfile` usa build por app → wrapper → gates de fuentes y dist; imagen nginx recibe solo browser/. Contexto excluye .env privados, .tmp y claves                                                             |
| Vercel Production/Preview | Tras Angular, `tools/scripts/frontend-config.mjs` emite JSON de allowlist desde variables públicas y escanea toda la distribución; no refleja valores en errores. Mantener Build Command documentado en deployment/README |
| Render/backend            | Secretos server-side en variables protegidas; no se copian en assets Angular. Compose local parametriza credenciales de DB Unleash sin alterar defaults existentes                                                        |
| CI                        | Gate security:config, tests negativos, build con scanner y security:dist. No necesita secretos productivos; no imprime valores detectados                                                                                 |

Las URLs desplegadas requieren HTTPS/WSS, sin userinfo/query/fragmento. HTTP/WS se permite solo en loopback y entorno local. Un 404 en localhost puede conservar defaults sin Unleash implícito. Un JSON inválido, error de red/servidor o un archivo ausente fuera de localhost bloquea el arranque; nunca arranca silenciosamente contra un backend local en producción.

No se añade endpoint privado ni cambia OpenAPI. `/actuator/env`, `/actuator/configprops`, rutas privadas y recursos backend no permitidos siguen bajo autenticación. El frontend solo publica configuración pública; nginx deniega dotfiles y claves como defensa adicional. El scanner, no el ocultamiento de rutas, evita distribuir esos archivos.

## Tokens públicos Unleash: límite verificable

Frontend y SDK pueden compartir sintaxis `<proyecto>:<entorno>.<capability>`. Una expresión regular **no demuestra** el tipo ni permisos reales. La validación rechaza scopes administrativos, destinos admin/SDK, pares incompletos y reutilización de un token servidor presente en el entorno. Los scopes de proyecto `*` y `[]` también pueden ser frontend legítimos: ver [formato oficial de tokens](https://docs.getunleash.io/concepts/api-tokens-and-client-keys) y [permisos de Frontend API](https://docs.getunleash.io/api/frontend-api-overview). El administrador debe confirmar en Unleash que el token es de tipo **frontend**, limitado al proyecto/entorno necesario; no puede listar el catálogo mediante `/api/client` ni administrar mediante `/api/admin`. Verificar permisos sin copiar tokens a tickets, capturas o comandos versionados. Un token público frontend válido no se reporta como filtración por el solo hecho de aparecer en config.json. El backend conserva su autorización y aislamiento por tenant.

## Verificador reutilizable

```powershell
pnpm security:config
pnpm security:dist
node tools/scripts/check-client-security.mjs --dist --app console
node tools/scripts/check-client-security.mjs --root <directorio-browser> --app public-web
node --test tools/scripts/public-runtime-config.test.mjs tools/scripts/client-security.test.mjs
```

Comprueba allowlist/tipos, esquema público, drift legacy, archivos privados, patrones de alta confianza (PEM, tokens GitHub/AWS/proveedores, JWT embebidos, URLs autenticadas y asignaciones privadas), mapas de fuente/JSON decodificados, gzip/Brotli y coincidencias con valores privados conocidos del entorno en artefactos públicos. Fallos de lectura, symlinks, tamaño o profundidad excesivos no producen éxito silencioso. Los diagnósticos solo contienen categoría y ubicación, nunca fragmentos del archivo ni valores encontrados.

Para repositorio se escanean archivos versionados, no `.env` ignorados ni dependencias. Solo se exceptúan URLs de variables servidor sin resolver y el fixture reservado `user:password@public.example`; ambos se rechazan si aparecen en artefactos públicos. Los defaults locales Unleash ya publicados se reconocen como placeholders de desarrollo; no se aceptan como tokens administrativos en el cliente.

El análisis estático es una barrera y no demuestra la ausencia universal de secretos desconocidos u ofuscados. La lista explícita de configuración, revisión de código, separación de entornos y mínimo privilegio siguen siendo necesarias. No se presupone que imágenes, logs históricos, buckets, CDN y despliegues remotos coincidan con este checkout. Revisarlos en el cierre externo.

## Gestión y responsables

| Responsable               | Acción                                                                                                                                        |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Administrador Render/Neon | Secretos server-side distintos por producción/QA; mapit_app sin bypass RLS; Flyway owner separado; actualizar variables sin registrar valores |
| Administrador Unleash     | Emitir/validar token frontend y SDK/admin separados por entorno; guardar evidencia de tipo y permisos sin valores                             |
| Administrador Vercel      | Solo variables públicas en el generador; scopes Production y Preview separados; no copiar secretos del backend                                |
| Equipo/CI                 | Revisar allowlist y scanner, tratar fixtures como datos ficticios, ejecutar regresión y controlar artefactos antes de publicar                |

Los nuevos UNLEASH_DB_USER/PASSWORD de Compose son locales; defaults preservan la compatibilidad con volúmenes existentes y son públicos, no credenciales de producción. No modificar valores de una DB existente sin coordinar el cambio en PostgreSQL. Para un entorno real usar un secreto único de alta entropía y compatible con codificación de la URL de conexión. No ejecutar infra:reset como mecanismo de rotación.

## Respuesta ante exposición

1. Registrar ID de incidente, categoría, ubicación/commit/entorno, intervalo y responsable, **sin** copiar el secreto, hash ni prefijos del valor.
2. El administrador identifica el tipo de credencial y sus permisos; distinguir token frontend público y defaults ficticios de secretos reales. Revisar accesos del proveedor y qué recursos pudieron descargarse.
3. Con autorización del entorno, revocar/rotar la credencial en su proveedor y actualizar solo variables server-side correspondientes. Si es JWT, coordinar invalidación/reautenticación HTTP/STOMP; no inventar un mecanismo paralelo.
4. Recompilar y escanear artefactos, inspeccionar imágenes y capas, source maps, CI/artifact stores, logs e historial afectado. No reescribir historia publicada sin autorización.
5. Con autorización del administrador, retirar artefactos antiguos e invalidar CDN/cachés; no confiar en no-store para retirar copias previas. Verificar que la credencial anterior ya no funciona y registrar evidencia sin valores.
6. Revisar QA y producción por separado; no reutilizar credenciales. Documentar cierre o pendientes. Un rollback no revoca credenciales filtradas.

## Evidencia y límites de esta ejecución

La matriz de criterios, comandos, resultados reales y bloqueos está en `specs/HU-1.07-proteger-configuracion-y-secretos/tasks.md`. No se confirma una exposición productiva con los hallazgos locales actuales. No se ha autorizado rotación, despliegue, purga de CDN ni cambios remotos. La validación de tipo/permisos de tokens y revisión de recursos remotos requiere al administrador.

Revisión pública del 2026-12-06: cuatro JSON de producción/QA responden 200, public-web conserva legacy idéntico y el esquema final los acepta sin registrar valores. Cabeceras actuales sin no-store; requieren despliegue autorizado de los cambios. Sondeos Unleash de frontend/client/admin expirados: no se ha demostrado el tipo/permisos real.

Continuación local del mismo día: Docker/WSL vuelve a responder antes de intervenir, sin reparación ni cambios de almacenamiento. Se aprueban 23 pruebas backend focalizadas con PostgreSQL/RLS, los dos E2E pendientes y pnpm check 7/7. Nginx real aprueba 18 comprobaciones de cabeceras/rutas con browser/ de ambas apps montados de solo lectura; bundles con hash conservan immutable. No se reconstruyen las imágenes completas ni se acredita todavía el despliegue remoto.

Vercel debe cargar el vercel.json de este checkout desde su Root Directory efectivo. Sus reglas exactas `/assets/config.json` y `/config.json` comparan el pathname sin query y no amplían no-store a bundles. El administrador debe comprobar además que [CDN-Cache-Control o Vercel-CDN-Cache-Control](https://vercel.com/docs/caching/cache-control-headers) no anulan la política esperada, y validar el resultado HTTP tras un despliegue autorizado. Pendientes administrativos y de CI detallados en tasks.md; no se rotan credenciales ni modifican settings remotos.
