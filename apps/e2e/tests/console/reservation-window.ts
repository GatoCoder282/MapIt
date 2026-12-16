/**
 * Franja de reserva futura y sin cruce de medianoche local.
 *
 * No uses `Date.now()` para las horas de una reserva: de noche el intervalo
 * cruza la medianoche del establecimiento y la vertical RESTAURANT lo rechaza
 * con 400 ("El horario excede la ventana de reserva de la vertical"), aunque
 * la duración sea válida. Mañana a las 12:00 UTC es el mismo día local en
 * cualquier zona (UTC-12…UTC+14) y queda a más de 12 h de distancia.
 */
export function reservationWindow(minutes = 90, offsetMinutes = 0, now = Date.now()) {
  const tomorrow = new Date(now + 86_400_000).toISOString().slice(0, 10);
  const startsAt = Date.parse(`${tomorrow}T12:00:00.000Z`) + offsetMinutes * 60_000;
  return {
    startsAt: new Date(startsAt).toISOString(),
    endsAt: new Date(startsAt + minutes * 60_000).toISOString(),
  };
}
