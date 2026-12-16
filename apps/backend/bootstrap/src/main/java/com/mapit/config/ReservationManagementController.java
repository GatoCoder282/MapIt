package com.mapit.config;

import java.time.Instant;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import org.jspecify.annotations.Nullable;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import com.mapit.operations.application.state.UpdateSpaceElementState;
import com.mapit.operations.application.state.UpdateSpaceElementStateCommand;
import com.mapit.reservations.application.reservation.ManageReservation;
import com.mapit.reservations.domain.booking.ReservationAccessRepository;
import com.mapit.reservations.domain.reservation.ReservationManagementRepository.Detail;
import com.mapit.reservations.infrastructure.reservation.ReservationController.ReservationResponse;
import com.mapit.shared.notification.ReservationNotificationEvents;
import com.mapit.shared.realtime.SpaceElementState;
import com.mapit.shared.tenant.TenantContext;

@RestController
@RequestMapping("/api/v1/establishments/{establishmentId}/reservations/{reservationId}")
public class ReservationManagementController {
  private final ManageReservation management;
  private final ReservationAccessRepository access;
  private final UpdateSpaceElementState operations;
  private final TenantContext tenants;
  private final ReservationNotificationEvents notifications;

  public ReservationManagementController(ManageReservation management, ReservationAccessRepository access,
      UpdateSpaceElementState operations, TenantContext tenants, ReservationNotificationEvents notifications) {
    this.management = management; this.access = access; this.operations = operations;
    this.tenants = tenants; this.notifications = notifications;
  }

  @GetMapping
  public ResponseEntity<Managed> read(@PathVariable UUID establishmentId, @PathVariable UUID reservationId) {
    return response(management.read(establishmentId, reservationId));
  }

  @PutMapping
  public ResponseEntity<Managed> edit(@PathVariable UUID establishmentId, @PathVariable UUID reservationId,
      @Valid @RequestBody Edit request) {
    return response(management.edit(establishmentId, reservationId, request.expectedUpdatedAt(),
        request.startsAt(), request.endsAt(), request.partySize(), request.notes()));
  }

  @PostMapping("/actions")
  @Transactional
  public ResponseEntity<Managed> act(@PathVariable UUID establishmentId, @PathVariable UUID reservationId,
      @Valid @RequestBody Action request) {
    Detail result = management.act(establishmentId, reservationId, request.expectedUpdatedAt(), request.action());
    if (request.action() == ManageReservation.Action.CHECK_IN) {
      var view = access.read(tenants.require(), reservationId).orElseThrow(ManageReservation.NotFound::new);
      view.spaces().stream().sorted(java.util.Comparator.comparing(com.mapit.reservations.domain.booking.ReservationAccessView.Space::id))
          .forEach(space -> operations.execute(new UpdateSpaceElementStateCommand(space.sectorId(), space.id(), SpaceElementState.OCCUPIED)));
      notifications.record(UUID.randomUUID(), tenants.require(), "RESERVATION_CHECKED_IN", result.updatedAt(), establishmentId, reservationId);
    }
    return response(result);
  }

  private ResponseEntity<Managed> response(Detail detail) {
    return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Managed(
        ReservationResponse.fromDomain(detail.reservation(), detail.customerName()), detail.updatedAt(), detail.internal(),
        management.canCheckIn(detail.reservation().establishmentId())));
  }

  @ExceptionHandler(ManageReservation.NotFound.class)
  ResponseEntity<ProblemDetail> missing() { return problem(HttpStatus.NOT_FOUND, "Reserva no encontrada"); }
  @ExceptionHandler(ManageReservation.Forbidden.class)
  ResponseEntity<ProblemDetail> forbidden() { return problem(HttpStatus.FORBIDDEN, "Operación no autorizada para este establecimiento"); }
  @ExceptionHandler(ManageReservation.Conflict.class)
  ResponseEntity<ProblemDetail> conflict(ManageReservation.Conflict exception) { return problem(HttpStatus.CONFLICT, exception.getMessage()); }
  @ExceptionHandler(IllegalArgumentException.class)
  ResponseEntity<ProblemDetail> invalid(IllegalArgumentException exception) { return problem(HttpStatus.BAD_REQUEST, exception.getMessage()); }
  private ResponseEntity<ProblemDetail> problem(HttpStatus status, String message) {
    return ResponseEntity.status(status).cacheControl(CacheControl.noStore()).body(ProblemDetail.forStatusAndDetail(status, message));
  }

  public record Managed(ReservationResponse reservation, Instant updatedAt, boolean internal, boolean canCheckIn) {}
  public record Action(@NotNull ManageReservation.Action action, @NotNull Instant expectedUpdatedAt) {}
  public record Edit(@NotNull Instant expectedUpdatedAt, @NotNull Instant startsAt, @NotNull Instant endsAt,
      @Positive int partySize, @Nullable @Size(max=1000) String notes) {}
}
