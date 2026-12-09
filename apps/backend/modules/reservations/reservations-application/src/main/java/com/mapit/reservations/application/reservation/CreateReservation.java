package com.mapit.reservations.application.reservation;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mapit.reservations.domain.person.PersonId;
import com.mapit.reservations.domain.person.PersonRepository;
import com.mapit.reservations.domain.reservation.BookingWindowPolicy;
import com.mapit.reservations.domain.reservation.Reservation;
import com.mapit.reservations.domain.reservation.ReservationAvailabilityRepository;
import com.mapit.reservations.domain.reservation.ReservationConcurrencyGuard;
import com.mapit.reservations.domain.reservation.ReservationId;
import com.mapit.reservations.domain.reservation.ReservationRepository;
import com.mapit.reservations.domain.reservation.ReservationResource;
import com.mapit.reservations.domain.reservation.ReservationResourceRepository;
import com.mapit.reservations.domain.reservation.ReservationResourceRepository.ReservationEstablishment;
import com.mapit.reservations.domain.reservation.ReservationTimeRange;
import com.mapit.shared.audit.AuditEvent;
import com.mapit.shared.audit.AuditEventRecorder;
import com.mapit.shared.audit.AuditEventType;
import com.mapit.shared.audit.AuditResourceType;
import com.mapit.shared.notification.ReservationNotificationEvents;
import com.mapit.shared.security.ActorContext;
import com.mapit.shared.security.EstablishmentAuthorizationPort;
import com.mapit.shared.tenant.TenantContext;
import com.mapit.shared.tenant.TenantId;
import com.mapit.shared.vertical.VerticalCatalog;
import com.mapit.shared.vertical.VerticalGate;
import com.mapit.shared.vertical.VerticalProfile;

/** Coordina la creación atómica de una reserva (motor único para staff y portal público). */
@Service
public class CreateReservation {

  private final PersonRepository people;
  private final ReservationResourceRepository resources;
  private final ReservationConcurrencyGuard concurrencyGuard;
  private final ReservationAvailabilityRepository availability;
  private final ReservationRepository reservations;
  private final AuditEventRecorder auditEvents;
  private final TenantContext tenantContext;
  private final ActorContext actorContext;
  private final EstablishmentAuthorizationPort authorization;
  private final VerticalGate verticalGate;
  private final Clock clock;
  private final ReservationNotificationEvents notifications;

  public CreateReservation(
      PersonRepository people,
      ReservationResourceRepository resources,
      ReservationConcurrencyGuard concurrencyGuard,
      ReservationAvailabilityRepository availability,
      ReservationRepository reservations,
      AuditEventRecorder auditEvents,
      TenantContext tenantContext,
      ActorContext actorContext,
      EstablishmentAuthorizationPort authorization,
      VerticalGate verticalGate,
      Clock clock,
      ReservationNotificationEvents notifications) {
    this.people = people;
    this.resources = resources;
    this.concurrencyGuard = concurrencyGuard;
    this.availability = availability;
    this.reservations = reservations;
    this.auditEvents = auditEvents;
    this.tenantContext = tenantContext;
    this.actorContext = actorContext;
    this.authorization = authorization;
    this.verticalGate = verticalGate;
    this.clock = clock;
    this.notifications = notifications;
  }

  @Transactional
  public Reservation execute(Command command) {
    Objects.requireNonNull(command, "command no puede ser null");
    TenantId tenant = tenantContext.require();
    UUID actor = actorContext.requireUserId();
    if (command.partySize() != null
        && !authorization.canReadOperations(tenant, actor, command.establishmentId())) {
      throw new ReservationReferenceNotFoundException(
          ReservationReferenceNotFoundException.Reference.ESTABLISHMENT, command.establishmentId());
    }
    return create(
        tenant,
        actor,
        command.establishmentId(),
        PersonId.of(command.personId()),
        command.spaceElementIds(),
        command.startsAt(),
        command.endsAt(),
        false,
        command.partySize(),
        command.notes());
  }

  /**
   * Crea una reserva para un tenant explícito. El flujo público usa {@code createdBy = null} y
   * exige que los elementos sigan operativamente disponibles.
   */
  @Transactional
  public Reservation create(
      TenantId tenantId,
      @Nullable UUID createdBy,
      UUID establishmentId,
      PersonId personId,
      Collection<UUID> spaceElementIds,
      Instant startsAt,
      Instant endsAt,
      boolean requireAvailableState) {
    return create(
        tenantId,
        createdBy,
        establishmentId,
        personId,
        spaceElementIds,
        startsAt,
        endsAt,
        requireAvailableState,
        null,
        null);
  }

  @Transactional
  public Reservation create(
      TenantId tenantId,
      @Nullable UUID createdBy,
      UUID establishmentId,
      PersonId personId,
      Collection<UUID> spaceElementIds,
      Instant startsAt,
      Instant endsAt,
      boolean requireAvailableState,
      @Nullable Integer partySize) {
    return create(
        tenantId,
        createdBy,
        establishmentId,
        personId,
        spaceElementIds,
        startsAt,
        endsAt,
        requireAvailableState,
        partySize,
        null);
  }

  private Reservation create(
      TenantId tenantId,
      @Nullable UUID createdBy,
      UUID establishmentId,
      PersonId personId,
      Collection<UUID> spaceElementIds,
      Instant startsAt,
      Instant endsAt,
      boolean requireAvailableState,
      @Nullable Integer partySize,
      @Nullable String notes) {
    Objects.requireNonNull(tenantId, "tenantId no puede ser null");
    Instant now = clock.instant();
    boolean staffQuickBooking = createdBy != null && partySize != null;
    if (staffQuickBooking && (spaceElementIds.size() != 1 || !startsAt.isAfter(now))) {
      throw new IllegalArgumentException(
          "La reserva rápida requiere un elemento reservable y un horario futuro");
    }

    Reservation reservation =
        Reservation.create(
                ReservationId.generate(),
                tenantId,
                establishmentId,
                personId,
                spaceElementIds,
                ReservationTimeRange.of(startsAt, endsAt),
                now,
                createdBy,
                partySize)
            .withNotes(notes);

    requirePerson(tenantId, reservation.personId());
    ReservationEstablishment establishment =
        requireEstablishment(tenantId, reservation.establishmentId());
    verticalGate.require(establishment.vertical(), tenantId);
    VerticalProfile profile = VerticalCatalog.of(establishment.vertical());
    BookingWindowPolicy.validate(
        reservation.timeRange(), profile, ZoneId.of(establishment.timezone()));

    concurrencyGuard.lockResources(tenantId, reservation.spaceElementIds());
    requireValidResources(
        tenantId,
        reservation,
        profile,
        staffQuickBooking,
        requireAvailableState
            || (staffQuickBooking
                && !startsAt.isAfter(
                    now.plus(
                        ReservationAvailabilityRepository.QUICK_PREPARATION_MINUTES,
                        ChronoUnit.MINUTES))));
    requireAvailability(tenantId, reservation, staffQuickBooking);

    Reservation persisted = reservations.save(reservation);
    if (persisted.createdBy() != null) {
      auditEvents.record(
          new AuditEvent(
              UUID.randomUUID(),
              tenantId,
              persisted.createdBy(),
              persisted.createdAt(),
              AuditResourceType.RESERVATION,
              persisted.id().value(),
              AuditEventType.RESERVATION_CREATED,
              java.util.Map.of(
                  "status", persisted.status().name(),
                  "establishmentId", persisted.establishmentId().toString())));
    }
    notifications.record(
        UUID.nameUUIDFromBytes(
            ("reservation.created:" + persisted.id().value())
                .getBytes(java.nio.charset.StandardCharsets.UTF_8)),
        tenantId,
        "RESERVATION_CREATED",
        persisted.createdAt(),
        persisted.establishmentId(),
        persisted.id().value());
    return persisted;
  }

  private void requirePerson(TenantId tenantId, PersonId personId) {
    people
        .findAliveById(tenantId, personId.value())
        .orElseThrow(
            () ->
                new ReservationReferenceNotFoundException(
                    ReservationReferenceNotFoundException.Reference.PERSON, personId.value()));
  }

  private ReservationEstablishment requireEstablishment(TenantId tenantId, UUID establishmentId) {
    return resources
        .findEstablishment(tenantId, establishmentId)
        .orElseThrow(
            () ->
                new ReservationReferenceNotFoundException(
                    ReservationReferenceNotFoundException.Reference.ESTABLISHMENT,
                    establishmentId));
  }

  private void requireValidResources(
      TenantId tenantId,
      Reservation reservation,
      VerticalProfile profile,
      boolean staffQuickBooking,
      boolean requireAvailableState) {
    List<ReservationResource> found =
        resources.findAliveByIds(tenantId, reservation.spaceElementIds());
    Set<UUID> foundIds = new HashSet<>();
    Set<UUID> unavailable = new LinkedHashSet<>();
    int totalCapacity = 0;
    boolean allHaveCapacity = true;

    for (ReservationResource resource : found) {
      foundIds.add(resource.id());
      if (!resource.establishmentId().equals(reservation.establishmentId())) {
        throw InvalidReservationResourceException.differentEstablishment(
            resource.id(), reservation.establishmentId());
      }
      if (!profile.isReservable(resource.kind().name())) {
        throw InvalidReservationResourceException.notReservable(resource.id());
      }
      resource.validateBookingRange(reservation.timeRange());

      Integer partySize = reservation.partySize();
      if (staffQuickBooking && partySize != null) {
        if (resource.capacity() == null
            || resource.capacity() < partySize
            || !resource.isActive()) {
          unavailable.add(resource.id());
          continue;
        }
      }
      if (requireAvailableState
          && resource.operationalState() != ReservationResource.OperationalState.AVAILABLE) {
        unavailable.add(resource.id());
        continue;
      }
      if (!resource.isActive()) {
        throw InvalidReservationResourceException.notActive(resource.id());
      }
      if (resource.capacity() == null) {
        allHaveCapacity = false;
      } else {
        totalCapacity += resource.capacity();
      }
    }

    if (!unavailable.isEmpty()) {
      throw new ReservationResourceUnavailableException(unavailable);
    }
    reservation.spaceElementIds().stream()
        .filter(id -> !foundIds.contains(id))
        .findFirst()
        .ifPresent(
            id -> {
              throw new ReservationReferenceNotFoundException(
                  ReservationReferenceNotFoundException.Reference.ELEMENT, id);
            });

    Integer partySize = reservation.partySize();
    if (!staffQuickBooking && partySize != null && (!allHaveCapacity || totalCapacity < partySize)) {
      throw InvalidReservationResourceException.insufficientCapacity(
          partySize, allHaveCapacity ? totalCapacity : 0);
    }
  }

  private void requireAvailability(
      TenantId tenantId, Reservation reservation, boolean staffQuickBooking) {
    Set<UUID> conflicts =
        availability.findConflictingElementIds(
            tenantId,
            reservation.spaceElementIds(),
            reservation.timeRange(),
            staffQuickBooking ? ReservationAvailabilityRepository.QUICK_PREPARATION_MINUTES : 0);
    if (!conflicts.isEmpty()) {
      throw new ReservationOverlapException(conflicts);
    }
  }

  public record Command(
      UUID establishmentId,
      UUID personId,
      List<UUID> spaceElementIds,
      Instant startsAt,
      Instant endsAt,
      @Nullable Integer partySize,
      @Nullable String notes) {

    public Command(
        UUID establishmentId,
        UUID personId,
        List<UUID> spaceElementIds,
        Instant startsAt,
        Instant endsAt) {
      this(establishmentId, personId, spaceElementIds, startsAt, endsAt, null);
    }

    public Command(
        UUID establishmentId,
        UUID personId,
        List<UUID> spaceElementIds,
        Instant startsAt,
        Instant endsAt,
        @Nullable Integer partySize) {
      this(establishmentId, personId, spaceElementIds, startsAt, endsAt, partySize, null);
    }

    public Command {
      Objects.requireNonNull(establishmentId, "establishmentId no puede ser null");
      Objects.requireNonNull(personId, "personId no puede ser null");
      Objects.requireNonNull(spaceElementIds, "spaceElementIds no puede ser null");
      Objects.requireNonNull(startsAt, "startsAt no puede ser null");
      Objects.requireNonNull(endsAt, "endsAt no puede ser null");
      spaceElementIds = List.copyOf(spaceElementIds);
    }
  }
}
