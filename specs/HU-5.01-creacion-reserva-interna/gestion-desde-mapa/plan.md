# Plan

Contrato REST de detalle, edición y acciones con versión optimista basada en updated_at. Servicio de aplicación en reservations valida tenant, local, estado y recursos bajo bloqueo. Bootstrap coordina la llegada con operations en una transacción. Se reutilizan tablas, RLS y catálogo de reglas existentes, sin migración.

La ficha del mapa carga detalle autoritativo y ofrece acciones según permisos y estado. Fechas en la zona del establecimiento, errores y formularios conservados al fallar. Aceptar y cancelar refrescan el snapshot; llegada también cambia el estado físico. Las ediciones registran updated_by/updated_at; los cambios de estado usan la bitácora existente.

## Patrones de diseño aplicados

| Patrón                    | Por qué aquí                                      | Alternativa descartada                     |
| ------------------------- | ------------------------------------------------- | ------------------------------------------ |
| Puerto/adaptador          | Mantener SQL fuera de la aplicación               | JDBC en componentes o servicios de dominio |
| MVVM con signals          | Estado de detalle, borrador y escritura testeable | Lógica de red en plantilla                 |
| Orquestación en bootstrap | Llegada atómica entre reservas y operaciones      | Imports entre módulos                      |

Prueba: unitarios de estados y conflictos, integración con PostgreSQL aislado, flujo de navegador de detalle/acciones, gates del repositorio.
