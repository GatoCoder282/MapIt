package com.mapit.reservations.domain.reservation;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Objects;

import org.jspecify.annotations.Nullable;

import com.mapit.shared.vertical.Vertical;
import com.mapit.shared.vertical.VerticalCatalog;
import com.mapit.shared.vertical.VerticalProfile;

/**
 * Resuelve fechas y horarios locales del portal público a un {@link ReservationTimeRange} en UTC,
 * aplicando las reglas temporales de la vertical del establecimiento ({@link BookingWindowPolicy}).
 */
public final class PublicReservationTimeRange {
  private static final int RESTAURANT_DURATION_MINUTES = 90;

  private PublicReservationTimeRange() {}

  public static ReservationTimeRange resolve(
      LocalDate date,
      @Nullable LocalTime start,
      @Nullable LocalTime end,
      ZoneId zone,
      String establishmentType) {
    return resolve(date, null, start, end, zone, Vertical.of(establishmentType));
  }

  public static ReservationTimeRange resolve(
      LocalDate date,
      @Nullable LocalDate endDate,
      @Nullable LocalTime start,
      @Nullable LocalTime end,
      ZoneId zone,
      Vertical vertical) {
    Objects.requireNonNull(date, "date no puede ser null");
    Objects.requireNonNull(zone, "zone no puede ser null");
    Objects.requireNonNull(vertical, "vertical no puede ser null");
    VerticalProfile profile = VerticalCatalog.of(vertical);
    return switch (profile.bookingMode()) {
      case STAY -> resolveStay(date, endDate, start, end, zone, profile);
      case SHIFT -> resolveShift(date, endDate, start, end, zone, profile);
      case NIGHT, EVENT -> resolveOvernight(date, endDate, start, end, zone, profile);
    };
  }

  private static ReservationTimeRange resolveStay(
      LocalDate date,
      @Nullable LocalDate endDate,
      @Nullable LocalTime start,
      @Nullable LocalTime end,
      ZoneId zone,
      VerticalProfile profile) {
    if (endDate == null) {
      throw new IllegalArgumentException("Una estadía requiere fecha de salida");
    }
    LocalTime effectiveStart =
        start != null ? start : Objects.requireNonNull(profile.defaultStartTime());
    LocalTime effectiveEnd =
        end != null ? end : Objects.requireNonNull(profile.defaultEndTime());
    Instant from = localTime(date, effectiveStart, zone).toInstant();
    Instant to = localTime(endDate, effectiveEnd, zone).toInstant();
    ReservationTimeRange range = ReservationTimeRange.of(from, to);
    BookingWindowPolicy.validate(range, profile, zone);
    return range;
  }

  private static ReservationTimeRange resolveShift(
      LocalDate date,
      @Nullable LocalDate endDate,
      @Nullable LocalTime start,
      @Nullable LocalTime end,
      ZoneId zone,
      VerticalProfile profile) {
    if (start == null) {
      throw new IllegalArgumentException("Se requiere la hora de inicio");
    }
    if (endDate != null && !endDate.equals(date)) {
      throw new IllegalArgumentException("Un turno debe iniciar y terminar el mismo día local");
    }
    Instant from = localTime(date, start, zone).toInstant();
    ReservationTimeRange range;
    if (end == null) {
      range =
          ReservationTimeRange.of(from, from.plus(RESTAURANT_DURATION_MINUTES, ChronoUnit.MINUTES));
    } else {
      if (!start.isBefore(end)) {
        throw new IllegalArgumentException("El inicio de la reserva debe ser anterior al fin");
      }
      range = ReservationTimeRange.of(from, localTime(date, end, zone).toInstant());
    }
    BookingWindowPolicy.validate(range, profile, zone);
    return range;
  }

  private static ReservationTimeRange resolveOvernight(
      LocalDate date,
      @Nullable LocalDate endDate,
      @Nullable LocalTime start,
      @Nullable LocalTime end,
      ZoneId zone,
      VerticalProfile profile) {
    if (start == null) {
      throw new IllegalArgumentException("Se requiere la hora de inicio");
    }
    if (end == null) {
      throw new IllegalArgumentException("Se requiere la hora de fin");
    }
    LocalDate effectiveEndDate;
    if (endDate != null) {
      if (endDate.isBefore(date)) {
        throw new IllegalArgumentException("La fecha de fin no puede ser anterior al inicio");
      }
      if (endDate.equals(date) && !start.isBefore(end)) {
        throw new IllegalArgumentException("El inicio de la reserva debe ser anterior al fin");
      }
      effectiveEndDate = endDate;
    } else {
      effectiveEndDate = end.isAfter(start) ? date : date.plusDays(1);
    }
    Instant from = localTime(date, start, zone).toInstant();
    Instant to = localTime(effectiveEndDate, end, zone).toInstant();
    ReservationTimeRange range = ReservationTimeRange.of(from, to);
    BookingWindowPolicy.validate(range, profile, zone);
    return range;
  }

  private static ZonedDateTime localTime(LocalDate date, LocalTime time, ZoneId zone) {
    ZonedDateTime value = ZonedDateTime.of(date, time, zone);
    if (!value.toLocalDate().equals(date) || !value.toLocalTime().equals(time)) {
      throw new IllegalArgumentException(
          "El horario local no existe en la zona del establecimiento");
    }
    return value;
  }
}
