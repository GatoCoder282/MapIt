package com.mapit.reservations.domain.reservation;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.jspecify.annotations.Nullable;

import com.mapit.shared.tenant.TenantId;

public interface ReservationManagementRepository {
  Optional<Detail> find(TenantId tenant, UUID establishmentId, UUID id, boolean lock);
  void update(Detail previous, Reservation next, UUID actor, Instant now);

  record Detail(Reservation reservation, Instant updatedAt, @Nullable String customerName,
      boolean internal) {}
}
