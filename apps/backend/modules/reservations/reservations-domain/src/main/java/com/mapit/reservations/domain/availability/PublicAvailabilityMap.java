package com.mapit.reservations.domain.availability;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.jspecify.annotations.Nullable;

import com.mapit.shared.vertical.BookingMode;

public record PublicAvailabilityMap(
    UUID establishmentId,
    String establishmentName,
    String tenantSlug,
    String establishmentSlug,
    String timezone,
    LocalDate date,
    LocalDate endDate,
    @Nullable String startTime,
    @Nullable String endTime,
    Instant startsAt,
    Instant endsAt,
    String mode,
    VerticalInfo vertical,
    List<Floor> floors) {

  public record VerticalInfo(
      String establishmentType,
      BookingMode bookingMode,
      boolean enabled,
      List<String> allowedElementTypes,
      List<String> reservableElementTypes,
      boolean allowsOvernight,
      @Nullable Long maxDurationMinutes,
      @Nullable Integer minNights,
      @Nullable Integer maxNights,
      @Nullable String defaultStartTime,
      @Nullable String defaultEndTime) {}

  public record Floor(
      UUID id, String name, int level, double canvasWidth, double canvasHeight, List<Sector> sectors) {}

  public record Sector(
      UUID id,
      String name,
      double width,
      double height,
      double x,
      double y,
      double rotation,
      @Nullable Map<String, Object> appearance,
      List<Element> elements) {}

  public record Element(
      UUID id,
      String type,
      @Nullable String label,
      String name,
      @Nullable Integer capacity,
      double x,
      double y,
      double width,
      double height,
      double rotation,
      boolean selectable,
      String availability) {}
}
