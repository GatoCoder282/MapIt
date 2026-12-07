# HU-1.07 — Proteger la configuración de MapIt y evitar exponer secretos en config.json

MAP-339 · Sprint 8 · [Jira](https://matiasmv2005.atlassian.net/browse/MAP-339).
Base: origin/main d33bbf0. Alcance aprobado por la solicitud de implementación integral del usuario.

## Historia y alcance confirmado de Jira

Como responsable de seguridad quiero separar configuración pública y secretos por entorno para no entregar credenciales al navegador, repositorio, logs ni artefactos.

| CA Jira | Evidencia exigida                                                                               |
| ------- | ----------------------------------------------------------------------------------------------- |
| 1       | Inventario, clasificación y justificación de cada propiedad                                     |
| 2       | Ausencia de secretos en recursos cliente, repositorio y logs; límites del análisis documentados |
| 3       | Allowlist pública explícita, configuración privada solo en servidor                             |
| 4       | Pruebas negativas de acceso directo a recursos y configuración privada                          |
| 5       | Variables protegidas por entorno, sin copiar secretos al build cliente                          |
| 6       | Si hay exposición confirmada, revocación/rotación y evidencia del administrador                 |
| 7       | CI/build rechaza claves privadas y credenciales en fixtures sintéticos y artefactos             |
| 8       | Regresión de configuración mínima, API, auth, tenant, WS, flags y pagos                         |
| 9       | Documentación operativa sin valores secretos                                                    |

## Criterios verificables

- Dada una configuración pública permitida, generación y carga conservan las capacidades existentes.
- Dado un campo desconocido, tipo inválido, URL con credenciales o token administrativo, la configuración se rechaza antes de usarla y el error no refleja el valor recibido.
- Dado un archivo ausente, solo el desarrollo local puede usar defaults; un despliegue no arranca con endpoints locales implícitos.
- Dado un secreto sintético en un recurso estático, bundle o source map, el verificador devuelve código distinto de cero sin divulgarlo.
- Dada una petición anónima, no recibe configuración privada. No se crea un endpoint de secretos ni se cambia la autorización existente.

## Límites y propuestas técnicas

Se reutilizan variables existentes, cliente API y arquitectura. Validador puro compartido entre Node y Angular; scanner local/CI de fuentes públicas y distribuciones. Son decisiones técnicas de esta rama, no requisitos textuales adicionales de Jira. Sin migraciones, nuevos proveedores de secretos, rotaciones ni cambios remotos. El token Frontend API es público por diseño; su tipo real y permisos requieren evidencia del administrador porque el formato también lo comparten otros tokens Unleash.

CA-6 es condicional: un hallazgo no autoriza rotación ni purga de CDN. Inventario de entornos remotos, imágenes no disponibles e historial completo se distingue del estado local. La historia no se declara completa sin evidencia de los CA aplicables.

## Estado de aceptación

Implementación y QA local completados, incluidos CA-4 y regresión local de CA-8 con PostgreSQL/HTTP/STOMP, E2E y Nginx reales. CA-5 y evidencia externa de CA-2/6/7 siguen pendientes o condicionales; no se declara cerrada la historia. Matriz actualizada y evidencia en tasks.md; inventario/runbook en docs/security/client-configuration.md. Sin rotaciones ni despliegues remotos.
