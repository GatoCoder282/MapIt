# Plan técnico — MAP-339

## Arquitectura

Mantener `/assets/config.json` público; conservar `/config.json` legacy de public-web con contenido idéntico. El backend sigue obteniendo secretos de su entorno; no hay endpoints privados nuevos ni cambios OpenAPI. Una librería pura de validación ofrece la misma allowlist a generación Node, escaneo y cargadores Angular. Los objetos se reconstruyen solo con propiedades permitidas, sin guardar el objeto recibido ni registrar sus valores.

## Patrones de diseño aplicados

| Patrón                    | Por qué aquí                                           | Alternativa descartada                             |
| ------------------------- | ------------------------------------------------------ | -------------------------------------------------- |
| Validador compartido puro | Misma política en generación, navegador y CI           | Tres listas independientes que divergen            |
| Allowlist y fallo cerrado | Rechazar campos no previstos y despliegues inválidos   | Spread del JSON o fallback localhost en producción |
| Adaptador de comprobación | CLI reutilizable que devuelve diagnósticos sin valores | Integrar un segundo almacén de secretos            |

## Incrementos

1. Inventario y spec; conservar rama anterior.
2. Esquema/validación, defaults locales seguros y generador; pruebas focalizadas.
3. Scanner de archivos públicos/repositorio, artefactos y valores privados conocidos; conexión a build, Vercel, Docker y CI.
4. Pruebas negativas, de carga y de acceso; builds y checks completos; documentación de incidentes y resultados.

## Compatibilidad y rollback

Conservar API, WebSocket, Frontend API/Unleash proxy, pagos, logging y umbrales operativos. Despliegues deben emitir ambos JSON legacy idénticos. Una configuración inválida bloquea el arranque; solo 404 en host local admite fallback de desarrollo. Rollback: volver a la versión anterior del artefacto público validado, sin revertir BD ni sustituir secretos. Si existió una filtración, rollback no sustituye revocación y purga autorizadas.
