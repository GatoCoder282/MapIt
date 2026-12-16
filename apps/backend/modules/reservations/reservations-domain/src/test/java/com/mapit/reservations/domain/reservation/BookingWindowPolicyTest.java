package com.mapit.reservations.domain.reservation;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.time.ZoneId;

import org.junit.jupiter.api.Test;

import com.mapit.shared.vertical.Vertical;
import com.mapit.shared.vertical.VerticalCatalog;

class BookingWindowPolicyTest {

  private static final ZoneId LA_PAZ = ZoneId.of("America/La_Paz");
  private static final ZoneId MADRID = ZoneId.of("Europe/Madrid");

  private static ReservationTimeRange range(String start, String end) {
    return ReservationTimeRange.of(Instant.parse(start), Instant.parse(end));
  }

  @Test
  void shiftAllowsSameLocalDayUpToSixHoursAndRejectsOverflowOrOvernight() {
    var profile = VerticalCatalog.of(Vertical.RESTAURANT);
    // 14:00 -> 20:00 America/La_Paz (6h exactas, mismo día local)
    assertThatCode(
            () ->
                BookingWindowPolicy.validate(
                    range("2026-11-23T18:00:00Z", "2026-11-24T00:00:00Z"), profile, LA_PAZ))
        .doesNotThrowAnyException();
    // 22:00 -> 23:59 America/La_Paz (mismo día local aunque sea día siguiente en UTC)
    assertThatCode(
            () ->
                BookingWindowPolicy.validate(
                    range("2026-11-24T02:00:00Z", "2026-11-24T03:59:00Z"), profile, LA_PAZ))
        .doesNotThrowAnyException();
    // 6h 01m -> rechazado
    assertThatThrownBy(
            () ->
                BookingWindowPolicy.validate(
                    range("2026-11-23T18:00:00Z", "2026-11-24T00:01:00Z"), profile, LA_PAZ))
        .isInstanceOf(IllegalArgumentException.class);
    // 23:00 -> 01:00 America/La_Paz (cruza medianoche local) -> rechazado
    assertThatThrownBy(
            () ->
                BookingWindowPolicy.validate(
                    range("2026-11-24T03:00:00Z", "2026-11-24T05:00:00Z"), profile, LA_PAZ))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void nightAllowsCrossingMidnightUpToTwelveHoursAndRejectsLonger() {
    var profile = VerticalCatalog.of(Vertical.NIGHTCLUB);
    // 23:00 -> 04:00 (5h cruzando medianoche)
    assertThatCode(
            () ->
                BookingWindowPolicy.validate(
                    range("2026-11-24T03:00:00Z", "2026-11-24T08:00:00Z"), profile, LA_PAZ))
        .doesNotThrowAnyException();
    // 12h exactas
    assertThatCode(
            () ->
                BookingWindowPolicy.validate(
                    range("2026-11-24T02:00:00Z", "2026-11-24T14:00:00Z"), profile, LA_PAZ))
        .doesNotThrowAnyException();
    // 12h 01m -> rechazado
    assertThatThrownBy(
            () ->
                BookingWindowPolicy.validate(
                    range("2026-11-24T02:00:00Z", "2026-11-24T14:01:00Z"), profile, LA_PAZ))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void eventAllowsUpToTwentyFourHoursAcrossMidnightAndRejectsLonger() {
    var profile = VerticalCatalog.of(Vertical.EVENT_HALL);
    // 24h exactas cruzando medianoche
    assertThatCode(
            () ->
                BookingWindowPolicy.validate(
                    range("2026-11-23T22:00:00Z", "2026-11-24T22:00:00Z"), profile, LA_PAZ))
        .doesNotThrowAnyException();
    // 24h 01m -> rechazado
    assertThatThrownBy(
            () ->
                BookingWindowPolicy.validate(
                    range("2026-11-23T22:00:00Z", "2026-11-24T22:01:00Z"), profile, LA_PAZ))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void stayValidatesLocalNightsBetweenOneAndThirtyInEstablishmentTimezone() {
    var profile = VerticalCatalog.of(Vertical.HOTEL);
    // 1 noche en America/La_Paz (15:00 -> 12:00)
    assertThatCode(
            () ->
                BookingWindowPolicy.validate(
                    range("2026-11-23T19:00:00Z", "2026-11-24T16:00:00Z"), profile, LA_PAZ))
        .doesNotThrowAnyException();
    // 30 noches exactas en Europe/Madrid
    assertThatCode(
            () ->
                BookingWindowPolicy.validate(
                    range("2026-11-01T14:00:00Z", "2026-12-01T11:00:00Z"), profile, MADRID))
        .doesNotThrowAnyException();
    // 0 noches (mismo día local) -> rechazado
    assertThatThrownBy(
            () ->
                BookingWindowPolicy.validate(
                    range("2026-11-23T19:00:00Z", "2026-11-23T23:00:00Z"), profile, LA_PAZ))
        .isInstanceOf(IllegalArgumentException.class);
    // 31 noches -> rechazado
    assertThatThrownBy(
            () ->
                BookingWindowPolicy.validate(
                    range("2026-11-01T14:00:00Z", "2026-12-02T11:00:00Z"), profile, MADRID))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
