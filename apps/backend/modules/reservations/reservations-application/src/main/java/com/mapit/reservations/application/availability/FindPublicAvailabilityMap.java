package com.mapit.reservations.application.availability;

import java.time.LocalDate;
import java.time.LocalTime;

import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mapit.reservations.domain.availability.PublicAvailabilityMap;
import com.mapit.reservations.domain.availability.PublicAvailabilityMapRepository;

@Service
public class FindPublicAvailabilityMap {
  private final PublicAvailabilityMapRepository repository;

  public FindPublicAvailabilityMap(PublicAvailabilityMapRepository repository) {
    this.repository = repository;
  }

  @Transactional(readOnly = true)
  public PublicAvailabilityMap execute(
      String tenant,
      String establishment,
      LocalDate date,
      @Nullable LocalDate endDate,
      @Nullable LocalTime start,
      @Nullable LocalTime end) {
    if (date == null || (start == null && end != null)) {
      throw new IllegalArgumentException(
          "Se requiere la hora de inicio al indicar la hora de fin");
    }
    if (endDate != null && endDate.isBefore(date)) {
      throw new IllegalArgumentException("La fecha de fin no puede ser anterior al inicio");
    }
    return repository
        .find(tenant, establishment, date, endDate, start, end)
        .orElseThrow(PublicAvailabilityNotFoundException::new);
  }
}
