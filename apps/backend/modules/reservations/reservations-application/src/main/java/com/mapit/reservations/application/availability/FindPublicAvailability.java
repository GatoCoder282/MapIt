package com.mapit.reservations.application.availability;

import java.time.LocalDate;
import java.util.Objects;

import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mapit.reservations.domain.availability.PublicAvailability;
import com.mapit.reservations.domain.availability.PublicAvailabilityRepository;

/** Consulta los elementos publicables y reservables de un establecimiento para un día o estadía. */
@Service
public class FindPublicAvailability {

  private final PublicAvailabilityRepository availability;

  public FindPublicAvailability(PublicAvailabilityRepository availability) {
    this.availability = availability;
  }

  @Transactional(readOnly = true)
  public PublicAvailability execute(Query query) {
    Objects.requireNonNull(query, "query no puede ser null");
    if (query.endDate() != null && query.endDate().isBefore(query.date())) {
      throw new IllegalArgumentException("La fecha de fin no puede ser anterior al inicio");
    }
    return availability
        .findBySlugsAndDateRange(
            query.tenantSlug(), query.establishmentSlug(), query.date(), query.endDate())
        .orElseThrow(PublicAvailabilityNotFoundException::new);
  }

  public record Query(
      String tenantSlug,
      String establishmentSlug,
      LocalDate date,
      @Nullable LocalDate endDate) {

    public Query(String tenantSlug, String establishmentSlug, LocalDate date) {
      this(tenantSlug, establishmentSlug, date, null);
    }

    public Query {
      Objects.requireNonNull(tenantSlug, "tenantSlug no puede ser null");
      Objects.requireNonNull(establishmentSlug, "establishmentSlug no puede ser null");
      Objects.requireNonNull(date, "date no puede ser null");
    }
  }
}
