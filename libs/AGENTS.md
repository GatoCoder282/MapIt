# Librerías compartidas — contexto para agentes

## Dónde estás

Código Angular compartido por `console` y `public-web`. Si algo lo necesitan las dos
apps, vive aquí. Si solo lo necesita una, va en su carpeta `features/`.

| Librería        | Qué es                                        | Regla propia                                                        |
| --------------- | --------------------------------------------- | ------------------------------------------------------------------- |
| `ui-kit`        | design system: tokens y componentes base      | **puramente presentacional**: no conoce el api-client ni el dominio |
| `api-client`    | cliente generado del contrato + interceptores | `src/lib/generated/` **no se edita**                                |
| `auth`          | JWT, guards, sesión (CU-23, CU-24)            | solo la usa `console`                                               |
| `feature-flags` | toggles vía unleash-proxy o Frontend API      | claves tipadas: una errata no compila                               |
| `realtime`      | WebSocket/STOMP (CU-09)                       | debe respetar el kill switch `realtime.websocket`                   |
| `map-engine`    | **puerto** del motor de mapa + adaptadores    | ver abajo                                                           |

## i18n — preferencia de idioma compartida

`@mapit/i18n` centraliza la preferencia de idioma, el fallback y el selector. `ui-kit` puede importar su componente selector para mostrarlo en la navegación pública, y `auth` puede usar el resolvedor para sus mensajes visibles. La dependencia es unidireccional: `i18n` no importa de `ui-kit`, `auth` ni de las apps.

## map-engine: la decisión pendiente

El motor de renderizado **no está decidido** (Konva propio vs. un SDK tipo Seats.io —
ADR-0006). Por eso:

- Las features programan contra `MapEnginePort`, nunca contra Konva.
- Hay una regla de ESLint que impide importar `konva` fuera de su adaptador.
- El modelo `MapLayout` es **nuestro**, no el de ningún proveedor. Si se adopta un SDK,
  se escribe un mapper en su adaptador y ni el backend, ni la BD, ni el contrato cambian.
- Si se evalúa un SDK externo: verificar que permita **persistir el layout en nuestra BD**.
  Algunos proveedores retienen los mapas en su nube, lo que incumpliría CU-08/RF05
  ("el mapa se persiste como estructura de datos, no como imagen").

## Reglas duras

1. **`ui-kit` no importa `api-client`.** Recibe datos por inputs, emite por outputs.
2. **Las libs no importan de `apps/`.** La dependencia va en un solo sentido.
3. Toda lib exporta su API pública por `src/index.ts`. Nada de imports profundos.
   `api-client` expone además `./public-config` para Node 24: es el mismo validador
   puro, sin cargar Angular. Tooling usa ese entry point público, no `src/lib/`.
4. Una lib no debe conocer a otra salvo que sea evidente y esté documentado aquí.

## Logging compartido

`@mapit/logging` es la salida de logs del navegador. `feature-flags` y
`realtime` pueden depender de ella para eventos tecnicos; logging no importa
auth, api-client ni apps. Solo el adaptador de consola puede usar `console`.
