package com.mapit.reservations.application.reservation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.mapit.reservations.domain.person.Person;
import com.mapit.reservations.domain.person.PersonId;
import com.mapit.reservations.domain.person.PersonRepository;
import com.mapit.reservations.domain.reservation.Reservation;
import com.mapit.reservations.domain.reservation.ReservationAvailabilityRepository;
import com.mapit.reservations.domain.reservation.ReservationConcurrencyGuard;
import com.mapit.reservations.domain.reservation.ReservationRepository;
import com.mapit.reservations.domain.reservation.ReservationResource;
import com.mapit.reservations.domain.reservation.ReservationResourceRepository;
import com.mapit.reservations.domain.reservation.ReservationStatus;
import com.mapit.reservations.domain.reservation.ReservationTimeRange;
import com.mapit.shared.audit.AuditEvent;
import com.mapit.shared.audit.AuditEventRecorder;
import com.mapit.shared.audit.AuditEventType;
import com.mapit.shared.audit.AuditResourceType;
import com.mapit.shared.flags.FeatureFlag;
import com.mapit.shared.flags.FeatureFlagPort;
import com.mapit.shared.security.ActorContext;
import com.mapit.shared.security.EstablishmentAuthorizationPort;
import com.mapit.shared.tenant.TenantContext;
import com.mapit.shared.tenant.TenantId;
import com.mapit.shared.vertical.Vertical;
import com.mapit.shared.vertical.VerticalDisabledException;
import com.mapit.shared.vertical.VerticalGate;

class CreateReservationTest {
  private final java.util.List<UUID> notificationReservations = new java.util.ArrayList<>();

  static final EstablishmentAuthorizationPort AUTHORIZED = new EstablishmentAuthorizationPort() {
    @Override public boolean canManagePayments(TenantId tenant, UUID actor, UUID establishment) {
      return false;
    }
    @Override public boolean canCheckIn(TenantId tenant, UUID actor, UUID establishment) {
      return false;
    }
    @Override public boolean canReadOperations(TenantId tenant, UUID actor, UUID establishment) {
      return ESTABLISHMENT.equals(establishment);
    }
  };

  private static final TenantId TENANT = TenantId.of("tenant-a");
  private static final UUID ACTOR = UUID.fromString("10000000-0000-0000-0000-000000000001");
  private static final UUID PERSON = UUID.fromString("20000000-0000-0000-0000-000000000001");
  private static final UUID ESTABLISHMENT =
      UUID.fromString("30000000-0000-0000-0000-000000000001");
  private static final UUID OTHER_ESTABLISHMENT =
      UUID.fromString("30000000-0000-0000-0000-000000000002");
  private static final UUID ELEMENT_A =
      UUID.fromString("40000000-0000-0000-0000-000000000001");
  private static final UUID ELEMENT_B =
      UUID.fromString("40000000-0000-0000-0000-000000000002");
  private static final Instant STARTS_AT = Instant.parse("2026-10-04T18:00:00Z");
  private static final Instant ENDS_AT = Instant.parse("2026-10-04T20:00:00Z");
  private static final Instant NOW = Instant.parse("2026-10-03T12:00:00Z");

  private FakePeople people;
  private FakeResources resources;
  private FakeConcurrencyGuard concurrencyGuard;
  private FakeAvailability availability;
  private FakeReservations reservations;
  private FakeAuditEvents auditEvents;
  private Set<FeatureFlag> disabledFlags;
  private CreateReservation useCase;

  @BeforeEach
  void setUp() {
    people = new FakePeople();
    people.person =
        Person.register(
            PersonId.of(PERSON), TENANT, "Ana Pérez", "ana@example.com", null, NOW, ACTOR);
    resources = new FakeResources();
    resources.found =
        List.of(
            resource(ELEMENT_A, ESTABLISHMENT, ReservationResource.Kind.TABLE),
            resource(ELEMENT_B, ESTABLISHMENT, ReservationResource.Kind.TABLE));
    concurrencyGuard = new FakeConcurrencyGuard();
    availability = new FakeAvailability();
    reservations = new FakeReservations();
    auditEvents = new FakeAuditEvents();
    disabledFlags = new java.util.HashSet<>();
    FeatureFlagPort flags =
        new FeatureFlagPort() {
          @Override
          public boolean isEnabled(FeatureFlag flag) {
            return !disabledFlags.contains(flag);
          }

          @Override
          public boolean isEnabled(FeatureFlag flag, boolean valorPorDefecto) {
            return isEnabled(flag);
          }
        };
    TenantContext tenantContext = () -> Optional.of(TENANT);
    ActorContext actorContext = () -> Optional.of(ACTOR);
    useCase =
        new CreateReservation(
            people,
            resources,
            concurrencyGuard,
            availability,
            reservations,
            auditEvents,
            tenantContext,
            actorContext,
            AUTHORIZED,
            new VerticalGate(flags),
            Clock.fixed(NOW, ZoneOffset.UTC), (eventId, tenant, type, at, establishment, reservation) -> notificationReservations.add(reservation));
  }

  @Test
  void persisteNotasSinIncluirlasEnLaAuditoria() {
    var command = new CreateReservation.Command(ESTABLISHMENT, PERSON,
        List.of(ELEMENT_A), STARTS_AT, ENDS_AT, null, "  Nota privada  ");
    var created = useCase.execute(command);
    assertThat(created.notes()).isEqualTo("Nota privada");
    assertThat(reservations.saved).isSameAs(created);
    assertThat(auditEvents.events).singleElement().satisfies(event ->
        assertThat(event.details()).doesNotContainKey("notes"));
  }

  @Test
  void creaLaReservaCuandoTodasLasReferenciasSonValidasYDisponibles() {
    Reservation created = useCase.execute(validCommand());

    assertThat(notificationReservations).containsExactly(created.id().value());
    assertThat(created.tenantId()).isEqualTo(TENANT);
    assertThat(created.personId()).isEqualTo(PersonId.of(PERSON));
    assertThat(created.establishmentId()).isEqualTo(ESTABLISHMENT);
    assertThat(created.spaceElementIds()).containsExactlyInAnyOrder(ELEMENT_A, ELEMENT_B);
    assertThat(created.status()).isEqualTo(ReservationStatus.CREATED);
    assertThat(created.createdAt()).isEqualTo(NOW);
    assertThat(created.createdBy()).isEqualTo(ACTOR);
    assertThat(reservations.saved).isSameAs(created);
    assertThat(concurrencyGuard.lockedIds).containsExactlyInAnyOrder(ELEMENT_A, ELEMENT_B);
    assertThat(auditEvents.events).singleElement().satisfies(event -> {
      assertThat(event.tenantId()).isEqualTo(TENANT);
      assertThat(event.actorId()).isEqualTo(ACTOR);
      assertThat(event.occurredAt()).isEqualTo(NOW);
      assertThat(event.resourceType()).isEqualTo(AuditResourceType.RESERVATION);
      assertThat(event.resourceId()).isEqualTo(created.id().value());
      assertThat(event.eventType()).isEqualTo(AuditEventType.RESERVATION_CREATED);
      assertThat(event.details())
          .containsExactlyInAnyOrderEntriesOf(
              java.util.Map.of(
                  "status", "CREATED", "establishmentId", ESTABLISHMENT.toString()));
    });
  }

  @Test
  void validaCapacidadYMargenConElElementoBloqueadoAntesDeConfirmar() {
    resources.found = List.of(new ReservationResource(ELEMENT_A, ESTABLISHMENT,
        ReservationResource.Kind.TABLE, ReservationResource.OperationalState.AVAILABLE, 4));
    var command = new CreateReservation.Command(
        ESTABLISHMENT, PERSON, List.of(ELEMENT_A), STARTS_AT, ENDS_AT, 4);

    assertThat(useCase.execute(command).partySize()).isEqualTo(4);
    assertThat(concurrencyGuard.lockedIds).containsExactly(ELEMENT_A);
    assertThat(availability.checkedRange).isEqualTo(
        ReservationTimeRange.of(STARTS_AT.minusSeconds(900), ENDS_AT.plusSeconds(900)));

    var tooLarge = new CreateReservation.Command(
        ESTABLISHMENT, PERSON, List.of(ELEMENT_A), STARTS_AT, ENDS_AT, 5);
    assertThatThrownBy(() -> useCase.execute(tooLarge))
        .isInstanceOf(ReservationResourceUnavailableException.class);

    var unauthorized = new CreateReservation.Command(
        OTHER_ESTABLISHMENT, PERSON, List.of(ELEMENT_A), STARTS_AT, ENDS_AT, 4);
    assertThatThrownBy(() -> useCase.execute(unauthorized))
        .isInstanceOf(ReservationReferenceNotFoundException.class);
  }

  @Test
  void noPersisteCuandoLaPersonaNoPerteneceAlTenant() {
    people.person = null;

    assertThatThrownBy(() -> useCase.execute(validCommand()))
        .isInstanceOf(ReservationReferenceNotFoundException.class)
        .hasMessageContaining("Cliente no encontrado");
    assertThat(reservations.saved).isNull();
    assertThat(auditEvents.events).isEmpty();
  }

  @Test
  void noPersisteCuandoElEstablecimientoNoPerteneceAlTenant() {
    resources.establishmentExists = false;

    assertThatThrownBy(() -> useCase.execute(validCommand()))
        .isInstanceOf(ReservationReferenceNotFoundException.class)
        .hasMessageContaining("Establecimiento no encontrado");
    assertThat(reservations.saved).isNull();
  }

  @Test
  void trataUnElementoAusenteOAjenoComoNoEncontrado() {
    resources.found =
        List.of(resource(ELEMENT_A, ESTABLISHMENT, ReservationResource.Kind.TABLE));

    assertThatThrownBy(() -> useCase.execute(validCommand()))
        .isInstanceOf(ReservationReferenceNotFoundException.class)
        .hasMessageContaining("Elemento espacial no encontrado");
    assertThat(reservations.saved).isNull();
  }

  @Test
  void noPermiteReservarUnEscenario() {
    resources.found = List.of(
        resource(ELEMENT_A, ESTABLISHMENT, ReservationResource.Kind.STAGE),
        resource(ELEMENT_B, ESTABLISHMENT, ReservationResource.Kind.TABLE));

    assertThatThrownBy(() -> useCase.execute(validCommand()))
        .isInstanceOf(InvalidReservationResourceException.class);
    assertThat(reservations.saved).isNull();
  }

  @Test
  void aplicaLaVentanaDeLaVerticalAntesDePersistir() {
    resources.found = List.of(new ReservationResource(ELEMENT_A, ESTABLISHMENT,
        ReservationResource.Kind.TABLE, ReservationResource.OperationalState.AVAILABLE, 4,
        com.mapit.shared.vertical.Vertical.RESTAURANT, "America/La_Paz"));
    var command = new CreateReservation.Command(ESTABLISHMENT, PERSON, List.of(ELEMENT_A),
        STARTS_AT, STARTS_AT.plusSeconds(7 * 3600));

    assertThatThrownBy(() -> useCase.execute(command)).isInstanceOf(IllegalArgumentException.class);
    assertThat(reservations.saved).isNull();
  }

  @Test
  void rechazaElementosDeOtroEstablecimiento() {
    resources.found =
        List.of(
            resource(ELEMENT_A, ESTABLISHMENT, ReservationResource.Kind.TABLE),
            resource(ELEMENT_B, OTHER_ESTABLISHMENT, ReservationResource.Kind.TABLE));

    assertThatThrownBy(() -> useCase.execute(validCommand()))
        .isInstanceOf(InvalidReservationResourceException.class)
        .hasMessageContaining("no pertenece al establecimiento");
    assertThat(reservations.saved).isNull();
  }

  @Test
  void rechazaElementosNoReservables() {
    resources.found =
        List.of(
            resource(ELEMENT_A, ESTABLISHMENT, ReservationResource.Kind.TABLE),
            resource(ELEMENT_B, ESTABLISHMENT, ReservationResource.Kind.DECOR));

    assertThatThrownBy(() -> useCase.execute(validCommand()))
        .isInstanceOf(InvalidReservationResourceException.class)
        .hasMessageContaining("no admite reservas");
    assertThat(reservations.saved).isNull();
  }

  @Test
  void rechazaElementosFueraDeServicio() {
    resources.found =
        List.of(
            resource(ELEMENT_A, ESTABLISHMENT, ReservationResource.Kind.TABLE),
            new ReservationResource(
                ELEMENT_B,
                ESTABLISHMENT,
                ReservationResource.Kind.TABLE,
                ReservationResource.OperationalState.OUT_OF_SERVICE));

    assertThatThrownBy(() -> useCase.execute(validCommand()))
        .isInstanceOf(InvalidReservationResourceException.class)
        .hasMessageContaining("fuera de servicio");
    assertThat(reservations.saved).isNull();
  }

  @Test
  void creaUnaReservaPublicaSinActorDeCreacion() {
    Reservation created =
        useCase.create(
            TENANT,
            null,
            ESTABLISHMENT,
            PersonId.of(PERSON),
            List.of(ELEMENT_A),
            STARTS_AT,
            ENDS_AT,
            true);

    assertThat(created.createdBy()).isNull();
    assertThat(created.status()).isEqualTo(ReservationStatus.CREATED);
    assertThat(reservations.saved).isSameAs(created);
  }

  @Test
  void unaReservaPublicaRechazaElementosFueraDeServicioComoNoDisponibles() {
    resources.found =
        List.of(
            new ReservationResource(
                ELEMENT_A,
                ESTABLISHMENT,
                ReservationResource.Kind.TABLE,
                ReservationResource.OperationalState.OUT_OF_SERVICE));

    assertThatThrownBy(
            () ->
                useCase.create(
                    TENANT,
                    null,
                    ESTABLISHMENT,
                    PersonId.of(PERSON),
                    List.of(ELEMENT_A),
                    STARTS_AT,
                    ENDS_AT,
                    true))
        .isInstanceOfSatisfying(
            ReservationResourceUnavailableException.class,
            exception ->
                assertThat(exception.unavailableElementIds()).containsExactly(ELEMENT_A));
    assertThat(reservations.saved).isNull();
  }

  @Test
  void rechazaTodaLaReservaSiUnElementoSeSuperpone() {
    availability.conflicts = Set.of(ELEMENT_B);

    assertThatThrownBy(() -> useCase.execute(validCommand()))
        .isInstanceOfSatisfying(
            ReservationOverlapException.class,
            exception -> assertThat(exception.conflictingElementIds()).containsExactly(ELEMENT_B));
    assertThat(reservations.saved).isNull();
  }

  @Test
  void rechazaReservaCuandoLaVerticalEstaDeshabilitadaAntesDeBloquear() {
    resources.vertical = Vertical.HOTEL;
    resources.found = List.of(new ReservationResource(ELEMENT_A, ESTABLISHMENT,
        ReservationResource.Kind.ROOM, ReservationResource.OperationalState.AVAILABLE, 2,
        Vertical.HOTEL, "America/La_Paz"));
    disabledFlags.add(FeatureFlag.VERTICAL_HOTEL);

    var command = new CreateReservation.Command(ESTABLISHMENT, PERSON, List.of(ELEMENT_A),
        Instant.parse("2026-10-04T19:00:00Z"), Instant.parse("2026-10-06T16:00:00Z"));

    assertThatThrownBy(() -> useCase.execute(command))
        .isInstanceOfSatisfying(
            VerticalDisabledException.class,
            ex -> assertThat(ex.vertical()).isEqualTo(Vertical.HOTEL));
    assertThat(concurrencyGuard.lockedIds).isEmpty();
    assertThat(reservations.saved).isNull();
  }

  @Test
  void validaCapacidadEnHabitacionDeHotelYEnFlujoPublico() {
    resources.vertical = Vertical.HOTEL;
    resources.found = List.of(new ReservationResource(ELEMENT_A, ESTABLISHMENT,
        ReservationResource.Kind.ROOM, ReservationResource.OperationalState.AVAILABLE, 2,
        Vertical.HOTEL, "America/La_Paz"));
    Instant checkIn = Instant.parse("2026-10-04T19:00:00Z");
    Instant checkOut = Instant.parse("2026-10-06T16:00:00Z");

    var staffOk = new CreateReservation.Command(
        ESTABLISHMENT, PERSON, List.of(ELEMENT_A), checkIn, checkOut, 2);
    assertThat(useCase.execute(staffOk).partySize()).isEqualTo(2);

    assertThatThrownBy(
            () ->
                useCase.create(
                    TENANT, null, ESTABLISHMENT, PersonId.of(PERSON), List.of(ELEMENT_A),
                    checkIn, checkOut, true, 3))
        .isInstanceOf(InvalidReservationResourceException.class)
        .hasMessageContaining("capacidad");
  }

  @Test
  void validaDuplicadosAntesDeConsultarOEscribir() {
    CreateReservation.Command duplicated =
        new CreateReservation.Command(
            ESTABLISHMENT, PERSON, List.of(ELEMENT_A, ELEMENT_A), STARTS_AT, ENDS_AT);

    assertThatThrownBy(() -> useCase.execute(duplicated))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessage("La reserva no puede repetir un elemento");
    assertThat(people.findCalls).isZero();
    assertThat(reservations.saved).isNull();
  }

  private static CreateReservation.Command validCommand() {
    return new CreateReservation.Command(
        ESTABLISHMENT, PERSON, List.of(ELEMENT_A, ELEMENT_B), STARTS_AT, ENDS_AT);
  }

  private static ReservationResource resource(
      UUID id, UUID establishmentId, ReservationResource.Kind kind) {
    return new ReservationResource(
        id, establishmentId, kind, ReservationResource.OperationalState.AVAILABLE);
  }

  private static final class FakePeople implements PersonRepository {
    private @Nullable Person person;
    private int findCalls;

    @Override
    public Optional<Person> findAliveById(TenantId tenantId, UUID id) {
      findCalls++;
      return Optional.ofNullable(person)
          .filter(candidate -> candidate.tenantId().equals(tenantId))
          .filter(candidate -> candidate.id().value().equals(id));
    }

    @Override
    public List<Person> searchAlive(TenantId tenantId, @Nullable String normalizedQuery) {
      return List.of();
    }

    @Override
    public Optional<Person> findAliveByEmail(TenantId tenantId, String normalizedEmail) {
      return Optional.empty();
    }

    @Override
    public Person insert(Person newPerson) {
      person = newPerson;
      return newPerson;
    }

    @Override
    public Person findOrCreatePublic(Person newPerson) {
      return insert(newPerson);
    }
  }

  private static final class FakeResources implements ReservationResourceRepository {
    private boolean establishmentExists = true;
    private Vertical vertical = Vertical.RESTAURANT;
    private String timezone = "America/La_Paz";
    private List<ReservationResource> found = new ArrayList<>();

    @Override
    public Optional<ReservationEstablishment> findEstablishment(
        TenantId tenantId, UUID establishmentId) {
      return establishmentExists
          ? Optional.of(new ReservationEstablishment(establishmentId, vertical, timezone))
          : Optional.empty();
    }

    @Override
    public List<ReservationResource> findAliveByIds(
        TenantId tenantId, Collection<UUID> elementIds) {
      return found;
    }
  }

  private static final class FakeAvailability implements ReservationAvailabilityRepository {
    private Set<UUID> conflicts = Set.of();
    private @Nullable ReservationTimeRange checkedRange;

    @Override
    public Set<UUID> findConflictingElementIds(
        TenantId tenantId, Set<UUID> elementIds, ReservationTimeRange timeRange) {
      checkedRange = timeRange;
      return conflicts;
    }
  }

  private static final class FakeConcurrencyGuard implements ReservationConcurrencyGuard {
    private Set<UUID> lockedIds = Set.of();

    @Override
    public void lockResources(TenantId tenantId, Set<UUID> elementIds) {
      lockedIds = Set.copyOf(elementIds);
    }
  }

  private static final class FakeReservations implements ReservationRepository {
    private @Nullable Reservation saved;

    @Override
    public Reservation save(Reservation reservation) {
      saved = reservation;
      return reservation;
    }

    @Override
    public List<Reservation> findAll(TenantId tenantId) {
      return List.of();
    }
  }

  private static final class FakeAuditEvents implements AuditEventRecorder {
    private final List<AuditEvent> events = new ArrayList<>();

    @Override
    public void record(AuditEvent event) {
      events.add(event);
    }
  }
}
