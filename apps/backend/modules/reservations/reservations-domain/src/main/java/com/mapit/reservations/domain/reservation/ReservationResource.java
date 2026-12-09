package com.mapit.reservations.domain.reservation;

import java.time.ZoneId;
import java.util.Arrays;
import java.util.Objects;
import java.util.UUID;

import org.jspecify.annotations.Nullable;

import com.mapit.shared.vertical.Vertical;
import com.mapit.shared.vertical.VerticalCatalog;

/** Proyección mínima de un elemento espacial necesaria para crear una reserva. */
public record ReservationResource(
    UUID id, UUID establishmentId, Kind kind, OperationalState operationalState,
    @Nullable Integer capacity, @Nullable Vertical vertical, @Nullable String timezone) {

  public ReservationResource(UUID id, UUID establishmentId, Kind kind, OperationalState operationalState) {
    this(id, establishmentId, kind, operationalState, null, null, null);
  }

  public ReservationResource(UUID id, UUID establishmentId, Kind kind,
      OperationalState operationalState, @Nullable Integer capacity) {
    this(id, establishmentId, kind, operationalState, capacity, null, null);
  }

  public ReservationResource {
    Objects.requireNonNull(id, "id no puede ser null");
    Objects.requireNonNull(establishmentId, "establishmentId no puede ser null");
    Objects.requireNonNull(kind, "kind no puede ser null");
    Objects.requireNonNull(operationalState, "operationalState no puede ser null");
    if (vertical != null) ZoneId.of(Objects.requireNonNull(timezone, "timezone no puede ser null"));
  }

  /** La disponibilidad comercial procede del catálogo, no del estado operativo. */
  public boolean isReservable() {
    if (vertical != null) return VerticalCatalog.of(vertical).isReservable(kind.name());
    return Arrays.stream(Vertical.values())
        .anyMatch(candidate -> VerticalCatalog.of(candidate).isReservable(kind.name()));
  }

  public void validateBookingRange(ReservationTimeRange range) {
    if (vertical == null) return;
    BookingWindowPolicy.validate(range, VerticalCatalog.of(vertical), ZoneId.of(Objects.requireNonNull(timezone)));
  }

  public boolean isActive() {
    return operationalState != OperationalState.OUT_OF_SERVICE;
  }

  public enum Kind {
    TABLE,
    BAR,
    SECTOR_ZONE,
    STAGE,
    SEAT,
    ROOM,
    DECOR
  }

  public enum OperationalState {
    AVAILABLE,
    OCCUPIED,
    RESERVED,
    CLEANING,
    OUT_OF_SERVICE
  }
}
