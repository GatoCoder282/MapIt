package com.mapit.reservations.domain.reservation;

import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.EnumMap;
import java.util.Map;
import java.util.Objects;

import com.mapit.shared.vertical.BookingMode;
import com.mapit.shared.vertical.VerticalProfile;

/**
 * Estrategia de validación temporal de reservas por modo de vertical ({@link BookingMode}).
 *
 * <p>Centraliza las reglas de turno ({@code SHIFT}), noche ({@code NIGHT}), evento ({@code EVENT})
 * y estadía ({@code STAY}) en la zona horaria del establecimiento para que los flujos staff,
 * público y futuras extensiones de horarios/cierres (MAP-316) compartan un único validador.
 */
public final class BookingWindowPolicy {

  @FunctionalInterface
  private interface ModeStrategy {
    void validate(ReservationTimeRange range, VerticalProfile profile, ZoneId zone);
  }

  private static final Map<BookingMode, ModeStrategy> STRATEGIES = new EnumMap<>(BookingMode.class);

  static {
    STRATEGIES.put(BookingMode.SHIFT, BookingWindowPolicy::validateShift);
    STRATEGIES.put(BookingMode.NIGHT, BookingWindowPolicy::validateOvernightDuration);
    STRATEGIES.put(BookingMode.EVENT, BookingWindowPolicy::validateOvernightDuration);
    STRATEGIES.put(BookingMode.STAY, BookingWindowPolicy::validateStay);
  }

  private BookingWindowPolicy() {}

  public static void validate(
      ReservationTimeRange range, VerticalProfile profile, ZoneId zone) {
    Objects.requireNonNull(range, "range no puede ser null");
    Objects.requireNonNull(profile, "profile no puede ser null");
    Objects.requireNonNull(zone, "zone no puede ser null");
    ModeStrategy strategy = STRATEGIES.get(profile.bookingMode());
    if (strategy == null) {
      throw new IllegalArgumentException(
          "Modo de reserva no soportado: " + profile.bookingMode());
    }
    strategy.validate(range, profile, zone);
  }

  private static void validateShift(
      ReservationTimeRange range, VerticalProfile profile, ZoneId zone) {
    LocalDate startDate = range.startsAt().atZone(zone).toLocalDate();
    LocalDate endDate = range.endsAt().atZone(zone).toLocalDate();
    if (!profile.allowsOvernight() && !startDate.equals(endDate)) {
      throw new IllegalArgumentException(
          "El horario excede el día local permitido para la vertical");
    }
    validateMaxDuration(range, profile);
  }

  private static void validateOvernightDuration(
      ReservationTimeRange range, VerticalProfile profile, ZoneId zone) {
    validateMaxDuration(range, profile);
  }

  private static void validateMaxDuration(ReservationTimeRange range, VerticalProfile profile) {
    Duration maxDuration = Objects.requireNonNull(profile.maxDuration());
    if (Duration.between(range.startsAt(), range.endsAt()).compareTo(maxDuration) > 0) {
      throw new IllegalArgumentException("El horario excede la ventana de reserva de la vertical");
    }
  }

  private static void validateStay(
      ReservationTimeRange range, VerticalProfile profile, ZoneId zone) {
    LocalDate startDate = range.startsAt().atZone(zone).toLocalDate();
    LocalDate endDate = range.endsAt().atZone(zone).toLocalDate();
    long nights = ChronoUnit.DAYS.between(startDate, endDate);
    int minNights = Objects.requireNonNull(profile.minNights());
    int maxNights = Objects.requireNonNull(profile.maxNights());
    if (nights < minNights || nights > maxNights) {
      throw new IllegalArgumentException(
          "La estadía debe respetar el rango de noches de la vertical");
    }
  }
}
