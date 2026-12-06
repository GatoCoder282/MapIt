# MAP-339 — tareas y evidencia

- [x] Consultar Jira y conservar sus nueve criterios sin inventar alcances.
- [x] Árbol limpio; fetch; rama independiente desde origin/main d33bbf0.
- [x] Revisar instrucciones y escribir spec → plan → tasks antes de código.
- [ ] Inventario completo y clasificación.
- [ ] Validación compartida en generación/carga y compatibilidad legacy.
- [ ] Scanner, fixtures negativos y gates de build/CI.
- [ ] Pruebas focalizadas, pnpm check y regresión relevante.
- [ ] Documentación operativa y matriz CA/evidencias final.
- [ ] Evidencia externa de permisos/rotación si corresponde; CI remoto/captura tras futuro PR autorizado.

## Notas de ejecución — 2026-12-06

Solicitud Jira leída completa: MAP-339, HU-1.07, prioridad Highest. No hay push, PR ni acciones remotas autorizadas. Rama MAP-286 conservada. Hallazgos iniciales: loaders Angular hacen spread sin validación; generador refleja algunos valores inválidos en errores; public-web distribuye dos JSON distintos. El navegador no vuelve privado un recurso por su ruta. No se publican valores de credenciales durante la auditoría.
