# Gestión de reservas internas desde el mapa

Alcance autorizado por el usuario: ver detalles, aceptar, editar o cancelar una reserva y registrar su llegada desde la ficha del mapa.

## Reglas y aceptación

- Dada una mesa disponible con una reserva CREATED, CONFIRMED o ACTIVE cuyo fin todavía no pasó, cuando se muestra el mapa, entonces aparece Reservada inmediatamente, incluso si su inicio es futuro, y se actualizan los contadores. Se conservan los estados físicos de ocupación, limpieza y fuera de servicio. Cancelar o finalizar el intervalo libera la proyección si no queda otra reserva bloqueante.
- Dada una reserva interna CREATED, cuando un operador autorizado la acepta, entonces pasa a CONFIRMED.
- Dada una reserva interna CREATED o CONFIRMED sin llegada, cuando se edita, entonces se validan horario futuro, vertical, capacidad, preparación y solapamientos excluyendo la propia reserva. Se conserva mesa y cliente.
- Dada una reserva interna CREATED o CONFIRMED, cuando se cancela, entonces queda CANCELLED y deja de bloquear disponibilidad.
- Dada una reserva interna CONFIRMED, cuando se registra llegada entre 30 minutos antes del inicio y el fin, entonces reserva ACTIVE, llegada y mesas OCCUPIED se guardan atómicamente.
- Dada una versión desactualizada, una reserva ajena o permisos insuficientes, cuando se intenta escribir, entonces se rechaza sin cambios parciales.
- Dada una reserva pública o asociada a pagos, entonces su consulta conserva detalles pero no ofrece las nuevas mutaciones internas; se conserva el flujo de comprobante existente.

Fuera de alcance: reasignar cliente o mesas, reembolsos y modificar reservas finalizadas.

La presentación usa el sistema visual MapIt compartido con la consola y la web pública: Manrope/Inter, acciones azules, estados semánticos, datos con iconos, formularios de 44 px y confirmación de cancelación mediante dialog de la consola. La prueba pública debe crear una reserva anónima real, bloquear el duplicado y mostrar su mesa reservada en la consola, tanto en escritorio como en móvil.
