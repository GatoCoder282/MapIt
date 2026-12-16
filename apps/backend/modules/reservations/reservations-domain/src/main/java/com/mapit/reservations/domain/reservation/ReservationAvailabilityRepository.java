package com.mapit.reservations.domain.reservation;

import java.util.Set;
import java.util.UUID;

import com.mapit.shared.tenant.TenantId;

/**
 * Puerto de consulta de reservas vigentes que se superponen con un intervalo.
 */
public interface ReservationAvailabilityRepository {

    int QUICK_PREPARATION_MINUTES = 15;

    default Set<UUID> findConflictingElementIds(
            TenantId tenantId, Set<UUID> elementIds, ReservationTimeRange timeRange,
            int preparationMinutes, UUID excludedReservationId) {
        return findConflictingElementIds(tenantId, elementIds, timeRange, preparationMinutes);
    }

    Set<UUID> findConflictingElementIds(
            TenantId tenantId, Set<UUID> elementIds, ReservationTimeRange timeRange);

    default Set<UUID> findConflictingElementIds(
            TenantId tenantId, Set<UUID> elementIds, ReservationTimeRange timeRange,
            int preparationMinutes) {
        long bufferSeconds = preparationMinutes * 60L;
        return findConflictingElementIds(tenantId, elementIds, ReservationTimeRange.of(
                timeRange.startsAt().minusSeconds(bufferSeconds),
                timeRange.endsAt().plusSeconds(bufferSeconds)));
    }

    /**
     * True si el elemento tiene al menos una reserva en CREATED/CONFIRMED/ACTIVE
     * (HU-4.01: el borrado de elementos lo consulta desde spaces, RN-1).
     */
    default boolean existsActiveForSpaceElement(TenantId tenantId, UUID spaceElementId) {
        throw new UnsupportedOperationException("existsActiveForSpaceElement no implementado");
    }
}
