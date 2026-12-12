package com.mapit.reservations.infrastructure.reservation;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.mapit.reservations.domain.reservation.Reservation;
import com.mapit.reservations.domain.reservation.ReservationManagementRepository;
import com.mapit.shared.tenant.TenantId;
import com.mapit.shared.tenant.TenantScope;

@Repository
public class JdbcReservationManagementRepository implements ReservationManagementRepository {
  private final JdbcTemplate jdbc;

  public JdbcReservationManagementRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

  @Override
  public Optional<Detail> find(TenantId tenant, UUID establishmentId, UUID id, boolean lock) {
    jdbc.queryForObject(TenantScope.SET_LOCAL_SQL, String.class, tenant.value());
    return jdbc.query("""
        select r.*, p.full_name as customer_name,
          array(select space_element_id from reservation_space_element
            where tenant_id=r.tenant_id and reservation_id=r.id order by space_element_id) as element_ids,
          (r.created_by is not null and r.confirmed_payment_id is null) as internal
        from reservation r
        left join person p on p.tenant_id=r.tenant_id and p.id=r.person_id and p.deleted_at is null
        where r.tenant_id=? and r.establishment_id=? and r.id=?
        """ + (lock ? " for update of r" : ""),
        (row, index) -> new Detail(JdbcReservationRepository.map(row, index),
            row.getTimestamp("updated_at").toInstant(), row.getString("customer_name"), row.getBoolean("internal")),
        tenant.value(), establishmentId, id).stream().findFirst();
  }

  @Override
  public void update(Detail previous, Reservation next, UUID actor, Instant now) {
    Instant version = now.isAfter(previous.updatedAt()) ? now : previous.updatedAt().plusNanos(1000);
    int changed = jdbc.update("""
        update reservation set starts_at=?, ends_at=?, party_size=?, notes=?, status=?,
          updated_at=?, updated_by=?,
          checked_in_at=case when ?='ACTIVE' then ? else checked_in_at end,
          checked_in_by=case when ?='ACTIVE' then ? else checked_in_by end
        where tenant_id=? and establishment_id=? and id=? and updated_at=?
        """, Timestamp.from(next.timeRange().startsAt()), Timestamp.from(next.timeRange().endsAt()),
        next.partySize(), next.notes(), next.status().name(), Timestamp.from(version), actor,
        next.status().name(), Timestamp.from(now), next.status().name(), actor,
        next.tenantId().value(), next.establishmentId(), next.id().value(), Timestamp.from(previous.updatedAt()));
    if (changed != 1) throw new IllegalStateException("La reserva cambió durante la escritura bloqueada");
    UUID eventId = UUID.randomUUID();
    jdbc.update("""
        insert into realtime_event_outbox(event_id,tenant_id,event_type,schema_version,occurred_at,
          establishment_id,aggregate_version,payload)
        values(?,?,'reservation.updated.v1',1,?,?,1,
          jsonb_build_object('eventId',?::uuid,'eventType','reservation.updated.v1',
            'schemaVersion',1,'establishmentId',?::uuid))
        """, eventId, next.tenantId().value(), Timestamp.from(now), next.establishmentId(),
        eventId, next.establishmentId());
  }
}
