package com.mapit.reservations.application.reservation;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mapit.reservations.domain.reservation.Reservation;
import com.mapit.reservations.domain.reservation.ReservationAvailabilityRepository;
import com.mapit.reservations.domain.reservation.ReservationConcurrencyGuard;
import com.mapit.reservations.domain.reservation.ReservationManagementRepository;
import com.mapit.reservations.domain.reservation.ReservationManagementRepository.Detail;
import com.mapit.reservations.domain.reservation.ReservationResource;
import com.mapit.reservations.domain.reservation.ReservationResourceRepository;
import com.mapit.reservations.domain.reservation.ReservationStatus;
import com.mapit.reservations.domain.reservation.ReservationTimeRange;
import com.mapit.shared.audit.*;
import com.mapit.shared.security.ActorContext;
import com.mapit.shared.security.EstablishmentAuthorizationPort;
import com.mapit.shared.tenant.TenantContext;

@Service
public class ManageReservation {
  private final ReservationManagementRepository repository;
  private final ReservationResourceRepository resources;
  private final ReservationConcurrencyGuard guard;
  private final ReservationAvailabilityRepository availability;
  private final EstablishmentAuthorizationPort access;
  private final TenantContext tenants;
  private final ActorContext actors;
  private final AuditEventRecorder audit;
  private final Clock clock;

  public ManageReservation(ReservationManagementRepository repository, ReservationResourceRepository resources,
      ReservationConcurrencyGuard guard, ReservationAvailabilityRepository availability,
      EstablishmentAuthorizationPort access, TenantContext tenants, ActorContext actors,
      AuditEventRecorder audit, Clock clock) {
    this.repository = repository; this.resources = resources; this.guard = guard;
    this.availability = availability; this.access = access; this.tenants = tenants;
    this.actors = actors; this.audit = audit; this.clock = clock;
  }

  @Transactional(readOnly = true)
  public Detail read(UUID establishmentId, UUID id) { return load(establishmentId, id, false); }

  public boolean canCheckIn(UUID establishmentId) {
    return access.canCheckIn(tenants.require(), actors.requireUserId(), establishmentId);
  }

  @Transactional
  public Detail edit(UUID establishmentId, UUID id, Instant expectedUpdatedAt,
      Instant startsAt, Instant endsAt, int partySize, @Nullable String notes) {
    Detail previous = editable(establishmentId, id, expectedUpdatedAt);
    if (!startsAt.isAfter(clock.instant())) throw new Conflict("El nuevo horario debe ser futuro");
    Reservation before = previous.reservation();
    Reservation next = new Reservation(before.id(), before.tenantId(), before.establishmentId(),
        before.personId(), before.spaceElementIds(), ReservationTimeRange.of(startsAt, endsAt),
        before.status(), before.createdAt(), before.createdBy(), partySize, notes);
    validateResources(next, false);
    persist(previous, next);
    return load(establishmentId, id, false);
  }

  @Transactional
  public Detail act(UUID establishmentId, UUID id, Instant expectedUpdatedAt, Action action) {
    Detail previous = editable(establishmentId, id, expectedUpdatedAt);
    Reservation before = previous.reservation();
    ReservationStatus nextStatus;
    switch (action) {
      case CONFIRM -> {
        if (before.status() != ReservationStatus.CREATED) throw new Conflict("La reserva ya no está pendiente");
        validateResources(before, false);
        nextStatus = ReservationStatus.CONFIRMED;
      }
      case CANCEL -> nextStatus = ReservationStatus.CANCELLED;
      case CHECK_IN -> {
        if (!canCheckIn(establishmentId)) throw new Forbidden();
        Instant now = clock.instant();
        if (before.status() != ReservationStatus.CONFIRMED
            || now.isBefore(before.timeRange().startsAt().minus(Duration.ofMinutes(30)))) {
          throw new Conflict("La llegada requiere una reserva aceptada y su ventana de llegada");
        }
        validateResources(before, true);
        nextStatus = ReservationStatus.ACTIVE;
      }
      default -> throw new IllegalArgumentException("Acción inválida");
    }
    Reservation next = new Reservation(before.id(), before.tenantId(), before.establishmentId(),
        before.personId(), before.spaceElementIds(), before.timeRange(), nextStatus,
        before.createdAt(), before.createdBy(), before.partySize(), before.notes());
    persist(previous, next);
    return load(establishmentId, id, false);
  }

  private Detail editable(UUID establishmentId, UUID id, Instant expectedUpdatedAt) {
    Detail detail = load(establishmentId, id, true);
    Reservation reservation = detail.reservation();
    if (!detail.updatedAt().equals(expectedUpdatedAt)) throw new Conflict("La reserva cambió. Recarga sus detalles");
    if (!detail.internal()) throw new Conflict("Esta reserva requiere el flujo de gestión de pagos");
    if ((reservation.status() != ReservationStatus.CREATED && reservation.status() != ReservationStatus.CONFIRMED)
        || !reservation.timeRange().endsAt().isAfter(clock.instant())) {
      throw new Conflict("La reserva ya no admite esta acción");
    }
    return detail;
  }

  private Detail load(UUID establishmentId, UUID id, boolean lock) {
    if (!access.canReadOperations(tenants.require(), actors.requireUserId(), establishmentId)) throw new Forbidden();
    return repository.find(tenants.require(), establishmentId, id, lock).orElseThrow(NotFound::new);
  }

  private void validateResources(Reservation reservation, boolean arrival) {
    guard.lockResources(reservation.tenantId(), reservation.spaceElementIds());
    var found = resources.findAliveByIds(reservation.tenantId(), reservation.spaceElementIds());
    if (found.size() != reservation.spaceElementIds().size()) throw new Conflict("No se encuentran las mesas de la reserva");
    boolean requireAvailable = arrival || !reservation.timeRange().startsAt().isAfter(
        clock.instant().plus(Duration.ofMinutes(ReservationAvailabilityRepository.QUICK_PREPARATION_MINUTES)));
    for (var resource : found) {
      if (!resource.establishmentId().equals(reservation.establishmentId()) || !resource.isActive() || !resource.isReservable()
          || (reservation.partySize() != null && (resource.capacity() == null || resource.capacity() < reservation.partySize()))) {
        throw new Conflict("La mesa no admite la reserva o su número de personas");
      }
      resource.validateBookingRange(reservation.timeRange());
      if (requireAvailable && resource.operationalState() != ReservationResource.OperationalState.AVAILABLE
          && !(arrival && resource.operationalState() == ReservationResource.OperationalState.RESERVED)) {
        throw new Conflict("La mesa no está disponible");
      }
    }
    var conflicts = availability.findConflictingElementIds(reservation.tenantId(), reservation.spaceElementIds(),
        reservation.timeRange(), reservation.partySize() == null ? 0 : ReservationAvailabilityRepository.QUICK_PREPARATION_MINUTES,
        reservation.id().value());
    if (!conflicts.isEmpty()) throw new Conflict("El horario se solapa con otra reserva");
  }

  private void persist(Detail previous, Reservation next) {
    Instant now = clock.instant();
    UUID actor = actors.requireUserId();
    repository.update(previous, next, actor, now);
    if (previous.reservation().status() != next.status()) {
      audit.record(new AuditEvent(UUID.randomUUID(), next.tenantId(), actor, now,
          AuditResourceType.RESERVATION, next.id().value(), AuditEventType.RESERVATION_STATUS_CHANGED,
          Map.of("previousStatus", previous.reservation().status().name(), "newStatus", next.status().name())));
    }
  }

  public enum Action { CONFIRM, CANCEL, CHECK_IN }
  public static class Conflict extends RuntimeException { public Conflict(String message) { super(message); } }
  public static class NotFound extends RuntimeException {}
  public static class Forbidden extends RuntimeException {}
}
