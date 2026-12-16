package com.mapit.reservations.domain.reservation;

import java.time.ZoneId;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

import com.mapit.shared.tenant.TenantId;
import com.mapit.shared.vertical.Vertical;

/** Puerto para validar establecimiento y recursos sin importar el módulo spaces. */
public interface ReservationResourceRepository {

  Optional<ReservationEstablishment> findEstablishment(TenantId tenantId, UUID establishmentId);

  default boolean establishmentExists(TenantId tenantId, UUID establishmentId) {
    return findEstablishment(tenantId, establishmentId).isPresent();
  }

  List<ReservationResource> findAliveByIds(TenantId tenantId, Collection<UUID> elementIds);

  /** Proyección mínima del establecimiento necesaria para validar vertical y ventana temporal. */
  record ReservationEstablishment(UUID id, Vertical vertical, String timezone) {
    public ReservationEstablishment {
      Objects.requireNonNull(id, "id no puede ser null");
      Objects.requireNonNull(vertical, "vertical no puede ser null");
      ZoneId.of(Objects.requireNonNull(timezone, "timezone no puede ser null"));
    }
  }
}
