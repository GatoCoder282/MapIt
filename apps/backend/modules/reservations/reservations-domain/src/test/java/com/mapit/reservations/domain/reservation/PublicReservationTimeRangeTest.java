package com.mapit.reservations.domain.reservation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;

import org.junit.jupiter.api.Test;

import com.mapit.shared.vertical.Vertical;

class PublicReservationTimeRangeTest {

  private static final ZoneId LA_PAZ = ZoneId.of("America/La_Paz");
  private static final ZoneId MADRID = ZoneId.of("Europe/Madrid");

  @Test
  void restaurantSupportsArrivalOnlyAndSameDayShiftUpToSixHours() {
    var arrivalOnly =
        PublicReservationTimeRange.resolve(
            LocalDate.parse("2026-10-25"),
            null,
            LocalTime.parse("21:30"),
            null,
            LA_PAZ,
            Vertical.RESTAURANT);
    assertThat(arrivalOnly.startsAt()).isEqualTo(Instant.parse("2026-10-26T01:30:00Z"));
    assertThat(arrivalOnly.endsAt()).isEqualTo(Instant.parse("2026-10-26T03:00:00Z"));

    // > 6h en restaurante -> rechazado
    assertThatThrownBy(
            () ->
                PublicReservationTimeRange.resolve(
                    LocalDate.parse("2026-10-25"),
                    null,
                    LocalTime.parse("12:00"),
                    LocalTime.parse("19:00"),
                    LA_PAZ,
                    Vertical.RESTAURANT))
        .isInstanceOf(IllegalArgumentException.class);

    // Fin <= inicio -> rechazado (un turno no cruza medianoche)
    assertThatThrownBy(
            () ->
                PublicReservationTimeRange.resolve(
                    LocalDate.parse("2026-10-25"),
                    null,
                    LocalTime.parse("23:00"),
                    LocalTime.parse("01:00"),
                    LA_PAZ,
                    Vertical.RESTAURANT))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("anterior");

    // endDate distinto -> rechazado
    assertThatThrownBy(
            () ->
                PublicReservationTimeRange.resolve(
                    LocalDate.parse("2026-10-25"),
                    LocalDate.parse("2026-10-26"),
                    LocalTime.parse("22:00"),
                    LocalTime.parse("23:00"),
                    LA_PAZ,
                    Vertical.RESTAURANT))
        .isInstanceOf(IllegalArgumentException.class);

    // Llegada 23:30 + 90m cruza el día local -> rechazado
    assertThatThrownBy(
            () ->
                PublicReservationTimeRange.resolve(
                    LocalDate.parse("2026-10-25"),
                    null,
                    LocalTime.parse("23:30"),
                    null,
                    LA_PAZ,
                    Vertical.RESTAURANT))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void nightclubResolvesOvernightAutomaticallyAndRespectsTwelveHourLimit() {
    var overnight =
        PublicReservationTimeRange.resolve(
            LocalDate.parse("2026-10-25"),
            null,
            LocalTime.parse("23:00"),
            LocalTime.parse("04:00"),
            LA_PAZ,
            Vertical.NIGHTCLUB);
    assertThat(overnight.startsAt()).isEqualTo(Instant.parse("2026-10-26T03:00:00Z"));
    assertThat(overnight.endsAt()).isEqualTo(Instant.parse("2026-10-26T08:00:00Z"));
    assertThat(overnight.endsAt().atZone(LA_PAZ).toLocalDate())
        .isEqualTo(LocalDate.parse("2026-10-26"));

    // Con endDate explícito del día siguiente
    var explicit =
        PublicReservationTimeRange.resolve(
            LocalDate.parse("2026-10-25"),
            LocalDate.parse("2026-10-26"),
            LocalTime.parse("23:00"),
            LocalTime.parse("04:00"),
            LA_PAZ,
            Vertical.NIGHTCLUB);
    assertThat(explicit).isEqualTo(overnight);

    // > 12h (22:00 -> 11:00 = 13h) -> rechazado
    assertThatThrownBy(
            () ->
                PublicReservationTimeRange.resolve(
                    LocalDate.parse("2026-10-25"),
                    null,
                    LocalTime.parse("22:00"),
                    LocalTime.parse("11:00"),
                    LA_PAZ,
                    Vertical.NIGHTCLUB))
        .isInstanceOf(IllegalArgumentException.class);

    // Sin endTime -> rechazado
    assertThatThrownBy(
            () ->
                PublicReservationTimeRange.resolve(
                    LocalDate.parse("2026-10-25"),
                    null,
                    LocalTime.parse("23:00"),
                    null,
                    LA_PAZ,
                    Vertical.NIGHTCLUB))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void eventHallAllowsUpToTwentyFourHoursAcrossMidnight() {
    var fullDay =
        PublicReservationTimeRange.resolve(
            LocalDate.parse("2026-10-25"),
            null,
            LocalTime.parse("10:00"),
            LocalTime.parse("10:00"),
            LA_PAZ,
            Vertical.EVENT_HALL);
    assertThat(fullDay.startsAt()).isEqualTo(Instant.parse("2026-10-25T14:00:00Z"));
    assertThat(fullDay.endsAt()).isEqualTo(Instant.parse("2026-10-26T14:00:00Z"));

    // 25h con endDate explícito -> rechazado
    assertThatThrownBy(
            () ->
                PublicReservationTimeRange.resolve(
                    LocalDate.parse("2026-10-25"),
                    LocalDate.parse("2026-10-26"),
                    LocalTime.parse("10:00"),
                    LocalTime.parse("11:00"),
                    LA_PAZ,
                    Vertical.EVENT_HALL))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void hotelUsesDefaultCheckInOutHoursRequiresEndDateAndEnforcesNightBounds() {
    var stay =
        PublicReservationTimeRange.resolve(
            LocalDate.parse("2026-10-25"),
            LocalDate.parse("2026-10-27"),
            null,
            null,
            LA_PAZ,
            Vertical.HOTEL);
    assertThat(stay.startsAt()).isEqualTo(Instant.parse("2026-10-25T19:00:00Z"));
    assertThat(stay.endsAt()).isEqualTo(Instant.parse("2026-10-27T16:00:00Z"));

    // Sin endDate -> rechazado
    assertThatThrownBy(
            () ->
                PublicReservationTimeRange.resolve(
                    LocalDate.parse("2026-10-25"),
                    null,
                    LocalTime.parse("15:00"),
                    LocalTime.parse("12:00"),
                    LA_PAZ,
                    Vertical.HOTEL))
        .isInstanceOf(IllegalArgumentException.class);

    // 0 noches -> rechazado
    assertThatThrownBy(
            () ->
                PublicReservationTimeRange.resolve(
                    LocalDate.parse("2026-10-25"),
                    LocalDate.parse("2026-10-25"),
                    LocalTime.parse("10:00"),
                    LocalTime.parse("12:00"),
                    LA_PAZ,
                    Vertical.HOTEL))
        .isInstanceOf(IllegalArgumentException.class);

    // 31 noches -> rechazado
    assertThatThrownBy(
            () ->
                PublicReservationTimeRange.resolve(
                    LocalDate.parse("2026-10-01"),
                    LocalDate.parse("2026-11-01"),
                    null,
                    null,
                    LA_PAZ,
                    Vertical.HOTEL))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void rejectsNonExistentLocalTimeDuringDstSpringForward() {
    assertThatThrownBy(
            () ->
                PublicReservationTimeRange.resolve(
                    LocalDate.parse("2030-03-31"),
                    null,
                    LocalTime.parse("02:30"),
                    LocalTime.parse("03:30"),
                    MADRID,
                    Vertical.RESTAURANT))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("no existe");
  }
}
