package com.mapit.reservations.application.reservation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.mapit.reservations.domain.booking.PublicEstablishment;
import com.mapit.reservations.domain.booking.PublicReservationRepository;
import com.mapit.reservations.domain.person.Person;
import com.mapit.reservations.domain.person.PersonRepository;
import com.mapit.reservations.domain.reservation.Reservation;
import com.mapit.reservations.domain.reservation.ReservationAvailabilityRepository;
import com.mapit.reservations.domain.reservation.ReservationConcurrencyGuard;
import com.mapit.reservations.domain.reservation.ReservationRepository;
import com.mapit.reservations.domain.reservation.ReservationResource;
import com.mapit.reservations.domain.reservation.ReservationResourceRepository;
import com.mapit.reservations.domain.reservation.ReservationTimeRange;
import com.mapit.shared.audit.AuditEventRecorder;
import com.mapit.shared.flags.FeatureFlag;
import com.mapit.shared.flags.FeatureFlagPort;
import com.mapit.shared.security.ActorContext;
import com.mapit.shared.tenant.TenantContext;
import com.mapit.shared.tenant.TenantId;
import com.mapit.shared.vertical.Vertical;
import com.mapit.shared.vertical.VerticalDisabledException;
import com.mapit.shared.vertical.VerticalGate;

class CreatePublicReservationTest {
  private final java.util.List<UUID> notificationReservations = new java.util.ArrayList<>();

  private static final TenantId TENANT = TenantId.of("tenant-a");
  private static final UUID ACTOR = UUID.fromString("10000000-0000-0000-0000-000000000001");
  private static final UUID ESTABLISHMENT =
      UUID.fromString("20000000-0000-0000-0000-000000000001");
  private static final UUID ELEMENT = UUID.fromString("30000000-0000-0000-0000-000000000001");
  private static final Instant NOW = Instant.parse("2026-10-20T12:00:00Z");

  private FakePublicEstablishments establishments;
  private FakePeople people;
  private FakeResources resources;
  private FakeReservations reservations;
  private Set<FeatureFlag> disabledFlags;
  private CreatePublicReservation useCase;

  @BeforeEach
  void setUp() {
    establishments =
        new FakePublicEstablishments(
            new PublicEstablishment(TENANT, ESTABLISHMENT, "America/La_Paz", "RESTAURANT"));
    people = new FakePeople();
    resources = new FakeResources();
    FakeConcurrencyGuard guard = new FakeConcurrencyGuard();
    FakeAvailability availability = new FakeAvailability();
    reservations = new FakeReservations();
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
    VerticalGate gate = new VerticalGate(flags);
    Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);
    TenantContext tenantContext = () -> Optional.of(TENANT);
    ActorContext actorContext = () -> Optional.of(ACTOR);
    AuditEventRecorder auditEvents = event -> {};
    CreateReservation createReservation =
        new CreateReservation(
            people,
            resources,
            guard,
            availability,
            reservations,
            auditEvents,
            tenantContext,
            actorContext,
            CreateReservationTest.AUTHORIZED,
            gate,
            clock, (eventId, tenant, type, at, establishment, reservation) -> notificationReservations.add(reservation));
    useCase =
        new CreatePublicReservation(
            establishments,
            people,
            createReservation,
            gate,
            clock,
            new PublicReservationAccessService(
                new ReservationAccessTestRepository(), establishments, guard, resources, clock));
  }

  @Test
  void creaLaReservaPublicaConHoraLocalConvertidaYAuditoriaAnonima() {
    CreatePublicReservation.Result result =
        useCase.execute(
            new CreatePublicReservation.Command(
                "demo",
                "la-bahia",
                LocalDate.parse("2026-10-25"),
                LocalTime.parse("19:00"),
                LocalTime.parse("21:00"),
                List.of(ELEMENT),
                new CreatePublicReservation.Customer(
                    "  Ana Pérez  ", " ANA@Example.COM ", " +591 70000000 ")));

    Reservation reservation = result.reservation();
    assertThat(reservation.tenantId()).isEqualTo(TENANT);
    assertThat(reservation.establishmentId()).isEqualTo(ESTABLISHMENT);
    assertThat(reservation.spaceElementIds()).containsExactly(ELEMENT);
    assertThat(reservation.timeRange().startsAt())
        .isEqualTo(Instant.parse("2026-10-25T23:00:00Z"));
    assertThat(reservation.timeRange().endsAt()).isEqualTo(Instant.parse("2026-10-26T01:00:00Z"));
    assertThat(notificationReservations).containsExactly(reservation.id().value());
    assertThat(reservation.createdBy()).isNull();
    assertThat(people.created.fullName()).isEqualTo("Ana Pérez");
    assertThat(people.created.email()).isEqualTo("ana@example.com");
    assertThat(people.created.phone()).isEqualTo("+591 70000000");
    assertThat(people.created.createdBy()).isNull();
    assertThat(people.created.updatedBy()).isNull();
    assertThat(result.establishment().timezone()).isEqualTo("America/La_Paz");
    assertThat(result.access().token()).matches("[A-Za-z0-9_-]{43}");
    assertThat(result.access().expiresAt()).isEqualTo(Instant.parse("2026-10-27T01:00:00Z"));
    assertThat(reservations.saved).isSameAs(reservation);
  }

  @Test
  void rechazaUnaFechaPasadaAntesDeRegistrarLaPersona() {
    assertThatThrownBy(() -> useCase.execute(new CreatePublicReservation.Command(
        "demo", "la-bahia", LocalDate.parse("2026-10-19"), LocalTime.parse("19:00"),
        LocalTime.parse("21:00"), List.of(ELEMENT),
        new CreatePublicReservation.Customer("Ana Pérez", "ana@example.com", null))))
        .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("futuro");
    assertThat(people.created).isNull();
    assertThat(reservations.saved).isNull();
  }

  @Test
  void rechazaUnEstablecimientoInexistenteAntesDeCrearLaPersona() {
    establishments.found = false;

    assertThatThrownBy(
            () ->
                useCase.execute(
                    new CreatePublicReservation.Command(
                        "demo",
                        "no-existe",
                        LocalDate.parse("2026-10-25"),
                        LocalTime.parse("19:00"),
                        LocalTime.parse("21:00"),
                        List.of(ELEMENT),
                        new CreatePublicReservation.Customer(
                            "Ana Pérez", "ana@example.com", null))))
        .isInstanceOf(PublicEstablishmentNotFoundException.class);
    assertThat(people.created).isNull();
    assertThat(reservations.saved).isNull();
  }

  @Test
  void rechazaUnIntervaloInvertidoAntesDeCrearLaPersona() {
    assertThatThrownBy(
            () ->
                useCase.execute(
                    new CreatePublicReservation.Command(
                        "demo",
                        "la-bahia",
                        LocalDate.parse("2026-10-25"),
                        LocalTime.parse("21:00"),
                        LocalTime.parse("19:00"),
                        List.of(ELEMENT),
                        new CreatePublicReservation.Customer(
                            "Ana Pérez", "ana@example.com", null))))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("anterior");
    assertThat(people.created).isNull();
  }

  @Test
  void rechazaReservaPublicaCuandoLaVerticalEstaApagadaAntesDeCrearLaPersona() {
    establishments.establishment =
        new PublicEstablishment(TENANT, ESTABLISHMENT, "America/La_Paz", "HOTEL");
    resources.vertical = Vertical.HOTEL;
    disabledFlags.add(FeatureFlag.VERTICAL_HOTEL);

    assertThatThrownBy(
            () ->
                useCase.execute(
                    new CreatePublicReservation.Command(
                        "demo",
                        "hotel-sol",
                        LocalDate.parse("2026-10-25"),
                        LocalDate.parse("2026-10-27"),
                        null,
                        null,
                        List.of(ELEMENT),
                        new CreatePublicReservation.Customer("Ana Pérez", "ana@example.com", null),
                        null)))
        .isInstanceOf(VerticalDisabledException.class);
    assertThat(people.created).isNull();
    assertThat(reservations.saved).isNull();
  }

  @Test
  void resuelveNocheDeDiscotecaYEstadiaDeHotelConEndDate() {
    establishments.establishment =
        new PublicEstablishment(TENANT, ESTABLISHMENT, "America/La_Paz", "NIGHTCLUB");
    resources.vertical = Vertical.NIGHTCLUB;
    var night =
        useCase.execute(
            new CreatePublicReservation.Command(
                "demo",
                "club",
                LocalDate.parse("2026-10-25"),
                null,
                LocalTime.parse("23:00"),
                LocalTime.parse("04:00"),
                List.of(ELEMENT),
                new CreatePublicReservation.Customer("Ana Pérez", "ana@example.com", null),
                null));
    assertThat(night.date()).isEqualTo(LocalDate.parse("2026-10-25"));
    assertThat(night.endDate()).isEqualTo(LocalDate.parse("2026-10-26"));
    assertThat(night.startTime()).isEqualTo(LocalTime.parse("23:00"));
    assertThat(night.endTime()).isEqualTo(LocalTime.parse("04:00"));

    establishments.establishment =
        new PublicEstablishment(TENANT, ESTABLISHMENT, "America/La_Paz", "HOTEL");
    resources.vertical = Vertical.HOTEL;
    resources.kind = ReservationResource.Kind.ROOM;
    var stay =
        useCase.execute(
            new CreatePublicReservation.Command(
                "demo",
                "hotel",
                LocalDate.parse("2026-10-25"),
                LocalDate.parse("2026-10-27"),
                null,
                null,
                List.of(ELEMENT),
                new CreatePublicReservation.Customer("Ana Pérez", "ana@example.com", null),
                null));
    assertThat(stay.date()).isEqualTo(LocalDate.parse("2026-10-25"));
    assertThat(stay.endDate()).isEqualTo(LocalDate.parse("2026-10-27"));
    assertThat(stay.startTime()).isEqualTo(LocalTime.parse("15:00"));
    assertThat(stay.endTime()).isEqualTo(LocalTime.parse("12:00"));
  }

  private static final class FakePublicEstablishments implements PublicReservationRepository {
    private PublicEstablishment establishment;
    private boolean found = true;

    private FakePublicEstablishments(PublicEstablishment establishment) {
      this.establishment = establishment;
    }

    @Override
    public Optional<PublicEstablishment> findActiveEstablishment(
        String tenantSlug, String establishmentSlug) {
      return found ? Optional.of(establishment) : Optional.empty();
    }
  }

  private static final class FakePeople implements PersonRepository {
    private @Nullable Person created;

    @Override
    public List<Person> searchAlive(TenantId tenantId, @Nullable String normalizedQuery) {
      return List.of();
    }

    @Override
    public Optional<Person> findAliveById(TenantId tenantId, UUID id) {
      return Optional.ofNullable(created)
          .filter(person -> person.tenantId().equals(tenantId))
          .filter(person -> person.id().value().equals(id));
    }

    @Override
    public Optional<Person> findAliveByEmail(TenantId tenantId, String normalizedEmail) {
      return Optional.empty();
    }

    @Override
    public Person insert(Person person) {
      created = person;
      return person;
    }

    @Override
    public Person findOrCreatePublic(Person person) {
      return insert(person);
    }
  }

  private static final class FakeResources implements ReservationResourceRepository {
    private Vertical vertical = Vertical.RESTAURANT;
    private ReservationResource.Kind kind = ReservationResource.Kind.TABLE;

    @Override
    public Optional<ReservationEstablishment> findEstablishment(
        TenantId tenantId, UUID establishmentId) {
      return Optional.of(new ReservationEstablishment(establishmentId, vertical, "America/La_Paz"));
    }

    @Override
    public List<ReservationResource> findAliveByIds(
        TenantId tenantId, Collection<UUID> elementIds) {
      return List.of(
          new ReservationResource(
              ELEMENT,
              ESTABLISHMENT,
              kind,
              ReservationResource.OperationalState.AVAILABLE,
              null,
              vertical,
              "America/La_Paz"));
    }
  }

  private static final class FakeAvailability implements ReservationAvailabilityRepository {
    @Override
    public Set<UUID> findConflictingElementIds(
        TenantId tenantId, Set<UUID> elementIds, ReservationTimeRange timeRange) {
      return Set.of();
    }
  }

  private static final class FakeConcurrencyGuard implements ReservationConcurrencyGuard {
    @Override
    public void lockResources(TenantId tenantId, Set<UUID> elementIds) {}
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
      return saved != null && saved.tenantId().equals(tenantId) ? List.of(saved) : List.of();
    }
  }
}
