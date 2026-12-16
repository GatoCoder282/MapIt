package com.mapit.reservations.domain.availability;

import java.time.LocalDate;
import java.util.Optional;

import org.jspecify.annotations.Nullable;

/** Puerto de lectura pública con resolución del tenant por slug. */
public interface PublicAvailabilityRepository {

  Optional<PublicAvailability> findBySlugsAndDate(
      String tenantSlug, String establishmentSlug, LocalDate date);

  default Optional<PublicAvailability> findBySlugsAndDateRange(
      String tenantSlug,
      String establishmentSlug,
      LocalDate date,
      @Nullable LocalDate endDate) {
    return findBySlugsAndDate(tenantSlug, establishmentSlug, date);
  }
}
