package com.mapit.reservations.application.reservation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.mapit.reservations.domain.person.PersonId;
import com.mapit.reservations.domain.reservation.*;
import com.mapit.shared.security.EstablishmentAuthorizationPort;
import com.mapit.shared.tenant.TenantId;
import com.mapit.shared.vertical.Vertical;

class ManageReservationTest {
  private final TenantId tenant = TenantId.of("management-a");
  private final UUID actor = UUID.randomUUID();
  private final UUID venue = UUID.randomUUID();
  private final UUID table = UUID.randomUUID();
  private final Instant now = Instant.parse("2026-11-30T15:00:00Z");
  private boolean readAllowed;
  private boolean arrivalAllowed;
  private boolean conflict;
  private int writes;
  private UUID excluded;
  private ReservationManagementRepository.Detail detail;
  private ManageReservation service;

  @BeforeEach
  void setup() {
    readAllowed = true; arrivalAllowed = true; conflict = false; writes = 0;
    var reservation = Reservation.create(ReservationId.generate(), tenant, venue, PersonId.generate(),
        Set.of(table), ReservationTimeRange.of(now.plusSeconds(600), now.plusSeconds(6000)), now.minusSeconds(60), actor, 2);
    detail = new ReservationManagementRepository.Detail(reservation, now.minusSeconds(60), "Cliente", true);
    var repository = new ReservationManagementRepository() {
      public Optional<Detail> find(TenantId t, UUID v, UUID id, boolean lock) {
        assertThat(t).isEqualTo(tenant);
        return v.equals(venue) && id.equals(detail.reservation().id().value()) ? Optional.of(detail) : Optional.empty();
      }
      public void update(Detail before, Reservation next, UUID by, Instant at) {
        assertThat(by).isEqualTo(actor);
        detail = new Detail(next, at, before.customerName(), before.internal()); writes++;
      }
    };
    var resources = new ReservationResourceRepository() {
      @Override
      public Optional<ReservationEstablishment> findEstablishment(TenantId t, UUID id) {
        return tenant.equals(t) && venue.equals(id)
            ? Optional.of(new ReservationEstablishment(venue, Vertical.RESTAURANT, "America/La_Paz"))
            : Optional.empty();
      }

      @Override
      public List<ReservationResource> findAliveByIds(TenantId t, Collection<UUID> ids) {
        return List.of(new ReservationResource(table, venue, ReservationResource.Kind.TABLE,
            ReservationResource.OperationalState.AVAILABLE, 4, Vertical.RESTAURANT, "America/La_Paz"));
      }
    };
    var availability = new ReservationAvailabilityRepository() {
      public Set<UUID> findConflictingElementIds(TenantId t, Set<UUID> ids, ReservationTimeRange range) { return Set.of(); }
      public Set<UUID> findConflictingElementIds(TenantId t, Set<UUID> ids, ReservationTimeRange range, int preparation, UUID exclude) {
        assertThat(preparation).isEqualTo(15); excluded = exclude;
        return conflict ? Set.of(table) : Set.of();
      }
    };
    var access = new EstablishmentAuthorizationPort() {
      public boolean canManagePayments(TenantId t, UUID a, UUID v) { return false; }
      public boolean canReadOperations(TenantId t, UUID a, UUID v) { return readAllowed; }
      public boolean canCheckIn(TenantId t, UUID a, UUID v) { return arrivalAllowed; }
    };
    service = new ManageReservation(repository, resources, (t, ids) -> {}, availability, access,
        () -> Optional.of(tenant), () -> Optional.of(actor), event -> {}, Clock.fixed(now, ZoneOffset.UTC));
  }

  @Test
  void acceptsThenRegistersArrivalAndRejectsFurtherMutations() {
    act(ManageReservation.Action.CONFIRM);
    assertThat(detail.reservation().status()).isEqualTo(ReservationStatus.CONFIRMED);
    act(ManageReservation.Action.CHECK_IN);
    assertThat(detail.reservation().status()).isEqualTo(ReservationStatus.ACTIVE);
    assertThatThrownBy(() -> act(ManageReservation.Action.CANCEL)).isInstanceOf(ManageReservation.Conflict.class);
    assertThat(writes).isEqualTo(2);
  }

  @Test
  void editExcludesItselfAndValidatesCapacityAndConflicts() {
    var previous = detail.reservation();
    service.edit(venue, previous.id().value(), detail.updatedAt(), now.plusSeconds(1200), now.plusSeconds(6600), 3, "Ventana");
    assertThat(excluded).isEqualTo(previous.id().value());
    assertThat(detail.reservation().notes()).isEqualTo("Ventana");
    assertThat(detail.reservation().personId()).isEqualTo(previous.personId());
    assertThatThrownBy(() -> service.edit(venue, previous.id().value(), detail.updatedAt(), now.plusSeconds(1200), now.plusSeconds(6600), 5, null))
        .isInstanceOf(ManageReservation.Conflict.class);
    conflict = true;
    assertThatThrownBy(() -> service.edit(venue, previous.id().value(), detail.updatedAt(), now.plusSeconds(1200), now.plusSeconds(6600), 2, null))
        .isInstanceOf(ManageReservation.Conflict.class);
    assertThat(writes).isEqualTo(1);
  }

  @Test
  void rejectsStaleVersionForeignVenueAndReadDenialWithoutWriting() {
    assertThatThrownBy(() -> service.act(venue, detail.reservation().id().value(), now, ManageReservation.Action.CONFIRM))
        .isInstanceOf(ManageReservation.Conflict.class);
    assertThatThrownBy(() -> service.read(UUID.randomUUID(), detail.reservation().id().value())).isInstanceOf(ManageReservation.NotFound.class);
    readAllowed = false;
    assertThatThrownBy(() -> act(ManageReservation.Action.CONFIRM)).isInstanceOf(ManageReservation.Forbidden.class);
    assertThat(writes).isZero();
  }

  @Test
  void requiresAcceptanceArrivalPermissionAndWindowAndProtectsPublicBookings() {
    assertThatThrownBy(() -> act(ManageReservation.Action.CHECK_IN)).isInstanceOf(ManageReservation.Conflict.class);
    act(ManageReservation.Action.CONFIRM);
    arrivalAllowed = false;
    assertThatThrownBy(() -> act(ManageReservation.Action.CHECK_IN)).isInstanceOf(ManageReservation.Forbidden.class);
    arrivalAllowed = true;
    var r = detail.reservation();
    var later = new Reservation(r.id(), r.tenantId(), r.establishmentId(), r.personId(), r.spaceElementIds(),
        ReservationTimeRange.of(now.plusSeconds(3600), now.plusSeconds(9000)), r.status(), r.createdAt(), r.createdBy(), r.partySize());
    detail = new ReservationManagementRepository.Detail(later, detail.updatedAt(), "Cliente", true);
    assertThatThrownBy(() -> act(ManageReservation.Action.CHECK_IN)).isInstanceOf(ManageReservation.Conflict.class);
    detail = new ReservationManagementRepository.Detail(r, detail.updatedAt(), "Cliente", false);
    assertThatThrownBy(() -> act(ManageReservation.Action.CANCEL)).isInstanceOf(ManageReservation.Conflict.class);
    assertThat(writes).isEqualTo(1);
  }

  @Test
  void cancelsPendingBookingAndRejectsAnOvernightRestaurantEdit() {
    assertThatThrownBy(() -> service.edit(venue, detail.reservation().id().value(), detail.updatedAt(),
        Instant.parse("2026-12-01T03:00:00Z"), Instant.parse("2026-12-01T04:30:00Z"), 2, null))
        .isInstanceOf(IllegalArgumentException.class);
    act(ManageReservation.Action.CANCEL);
    assertThat(detail.reservation().status()).isEqualTo(ReservationStatus.CANCELLED);
  }

  private void act(ManageReservation.Action action) {
    service.act(venue, detail.reservation().id().value(), detail.updatedAt(), action);
  }
}
