# Disponibilidad pública en tiempo real

Canal STOMP anónimo que avisa al portal público de que la disponibilidad de un
establecimiento cambió. No forma parte de `openapi.yaml`: OpenAPI no cubre WebSocket.

## Conexión

- Handshake: `GET /ws` (el mismo del resto de canales).
- `CONNECT` sin `Authorization` ni `X-Reservation-Access`, con dos cabeceras nativas:

```text
tenantSlug: <slug del tenant>
establishmentSlug: <slug del establecimiento>
```

El backend resuelve ambos slugs contra el establecimiento **activo** y liga la sesión a
su `establishmentId`. Un slug inexistente, inactivo o de otro tenant rechaza el `CONNECT`.
La sesión pública solo puede suscribirse a su propio destino; no accede a las salas de staff.

## Destino

```text
/topic/establishments/{establishmentId}/availability
```

El cliente recibe el mismo `establishmentId` en la respuesta HTTP
`GET /public/tenants/{tenantSlug}/establishments/{establishmentSlug}/availability/map`,
que es la única fuente para construir el destino. No se acepta un id sin resolver por slug.

## Payload

```json
{
  "eventType": "availability.changed.v1",
  "establishmentId": "018f2f7a-2c13-7a56-9e9a-000000000010"
}
```

Es una **invalidación**, no un delta: el cliente no aplica estados en local. Al recibirlo
(con debounce) reconsulta el mapa por HTTP y el backend vuelve a calcular disponibilidad,
precio y elegibilidad. Al (re)conectar también reconsulta, de modo que un evento perdido
no deja la vista desactualizada.

Se publica cuando la outbox registra `reservation.created.v1`, `reservation.updated.v1` o
`space-element.state.changed.v1`. El payload público es sanitizado: **no** reenvía la fila
de outbox ni contiene ids de reserva, datos de clientes, notas, precios ni credenciales.

## Kill switch

La flag `realtime.websocket` apaga el canal de extremo a extremo: el dispatcher no publica
y el portal no conecta. Sin socket, la vista sigue funcionando por HTTP (consulta inicial y
reintentos manuales); el tiempo real es una mejora, no un requisito de disponibilidad.
