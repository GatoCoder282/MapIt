# Invalidación de reservas gestionadas por staff

Al editar, aceptar, cancelar o registrar llegada se publica `reservation.updated.v1` en
`/topic/establishments/{establishmentId}` mediante la outbox transaccional existente.

El payload contiene `eventId`, `eventType`, `schemaVersion: 1` y `establishmentId`.
No contiene datos del cliente, notas ni credenciales. El consumidor refresca las reservas
del establecimiento autorizado; conserva compatibilidad con `reservation.created.v1`.
La llegada además publica el cambio operativo de cada mesa mediante su evento habitual.
