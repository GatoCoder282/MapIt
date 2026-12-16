package com.mapit.reservations.infrastructure.availability;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.mapit.reservations.domain.availability.PublicAvailabilityMap;
import com.mapit.reservations.domain.availability.PublicAvailabilityMapRepository;
import com.mapit.reservations.domain.reservation.PublicReservationTimeRange;
import com.mapit.reservations.domain.reservation.ReservationResource;
import com.mapit.shared.spaces.SectorAppearance;
import com.mapit.shared.spaces.SpaceDisplayName;
import com.mapit.shared.tenant.TenantId;
import com.mapit.shared.tenant.TenantScope;
import com.mapit.shared.vertical.Vertical;
import com.mapit.shared.vertical.VerticalCatalog;
import com.mapit.shared.vertical.VerticalGate;
import com.mapit.shared.vertical.VerticalProfile;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Repository
public class JdbcPublicAvailabilityMapRepository implements PublicAvailabilityMapRepository {
  private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("HH:mm");

  private static final TypeReference<Map<String, Object>> APPEARANCE_TYPE = new TypeReference<>() {};

  private final JdbcTemplate jdbc;
  private final Clock clock;
  private final VerticalGate verticalGate;
  private final ObjectMapper objectMapper;

  public JdbcPublicAvailabilityMapRepository(
      JdbcTemplate jdbc, Clock clock, VerticalGate verticalGate, ObjectMapper objectMapper) {
    this.jdbc = jdbc;
    this.clock = clock;
    this.verticalGate = verticalGate;
    this.objectMapper = objectMapper;
  }

  @Override
  public Optional<PublicAvailabilityMap> find(
      String tenantSlug,
      String establishmentSlug,
      LocalDate date,
      @Nullable LocalDate endDate,
      @Nullable LocalTime start,
      @Nullable LocalTime end) {
    var tenants =
        jdbc.query(
            "select id from tenant where slug=? and status='ACTIVE'",
            (r, n) -> r.getString(1),
            tenantSlug);
    if (tenants.isEmpty()) return Optional.empty();
    String tenant = tenants.getFirst();
    jdbc.queryForObject(TenantScope.SET_LOCAL_SQL, String.class, tenant);
    var venues =
        jdbc.query(
            "select id,name,timezone,type from establishment where tenant_id=? and slug=? and deleted_at is null",
            (r, n) ->
                new Venue(
                    r.getObject("id", UUID.class),
                    r.getString("name"),
                    r.getString("timezone"),
                    r.getString("type")),
            tenant,
            establishmentSlug);
    if (venues.isEmpty()) return Optional.empty();
    var venue = venues.getFirst();
    ZoneId zone = ZoneId.of(venue.timezone());
    Vertical vertical = Vertical.of(venue.type());
    VerticalProfile profile = VerticalCatalog.of(vertical);
    boolean enabled = verticalGate.isEnabled(vertical, TenantId.of(tenant));

    boolean intervalMode = start != null || endDate != null;
    Instant startsAt;
    Instant endsAt;
    LocalDate resolvedEndDate;
    @Nullable String formattedStart;
    @Nullable String formattedEnd;
    if (intervalMode) {
      var range = PublicReservationTimeRange.resolve(date, endDate, start, end, zone, vertical);
      startsAt = range.startsAt();
      endsAt = range.endsAt();
      if (!startsAt.isAfter(clock.instant())) {
        throw new IllegalArgumentException("El inicio debe ser futuro");
      }
      resolvedEndDate = endsAt.atZone(zone).toLocalDate();
      formattedStart = LocalTime.ofInstant(startsAt, zone).format(TIME_FORMAT);
      formattedEnd = LocalTime.ofInstant(endsAt, zone).format(TIME_FORMAT);
    } else {
      startsAt = date.atStartOfDay(zone).toInstant();
      endsAt = date.plusDays(1).atStartOfDay(zone).toInstant();
      resolvedEndDate = date;
      formattedStart = null;
      formattedEnd = null;
    }

    var floors =
        jdbc.query(
            "select id,name,level,canvas_width,canvas_height from floor where tenant_id=? and establishment_id=? and deleted_at is null order by level,id",
            (f, n) -> {
              UUID floor = f.getObject("id", UUID.class);
              var sectors =
                  jdbc.query(
                      "select id,name,width,height,x,y,rotation,appearance::text as appearance from sector where tenant_id=? and floor_id=? and deleted_at is null order by name,id",
                      (s, m) -> {
                        UUID sector = s.getObject("id", UUID.class);
                        var elements =
                            jdbc.query(
                                """
                                select se.id,se.type,se.label,se.capacity,se.x,se.y,se.width,se.height,se.rotation,se.state,
                                  exists(select 1 from reservation_space_element rse join reservation r
                                    on r.tenant_id=rse.tenant_id and r.id=rse.reservation_id
                                    where rse.tenant_id=se.tenant_id and rse.space_element_id=se.id
                                      and r.establishment_id=? and r.status in ('CREATED','CONFIRMED','ACTIVE')
                                      and r.starts_at<? and ?<r.ends_at) as has_conflict
                                from space_element se where se.tenant_id=? and se.sector_id=? and se.deleted_at is null order by se.id
                                """,
                                (e, k) -> {
                                  String type = e.getString("type");
                                  String state = e.getString("state");
                                  boolean hasConflict = e.getBoolean("has_conflict");
                                  String availability;
                                  if (!profile.isReservable(type) || !"AVAILABLE".equals(state)) {
                                    availability = "UNAVAILABLE";
                                  } else if (hasConflict) {
                                    availability = "RESERVED";
                                  } else {
                                    availability = "AVAILABLE";
                                  }
                                  boolean selectable = enabled && "AVAILABLE".equals(availability);
                                  return new PublicAvailabilityMap.Element(
                                      e.getObject("id", UUID.class),
                                      type,
                                      e.getString("label"),
                                      SpaceDisplayName.format(type, e.getString("label")),
                                      e.getObject("capacity", Integer.class),
                                      e.getDouble("x"),
                                      e.getDouble("y"),
                                      e.getDouble("width"),
                                      e.getDouble("height"),
                                      e.getDouble("rotation"),
                                      selectable,
                                      availability);
                                },
                                venue.id(),
                                Timestamp.from(endsAt),
                                Timestamp.from(startsAt),
                                tenant,
                                sector);
                        return new PublicAvailabilityMap.Sector(
                            sector,
                            s.getString("name"),
                            s.getDouble("width"),
                            s.getDouble("height"),
                            s.getDouble("x"),
                            s.getDouble("y"),
                            s.getDouble("rotation"),
                            appearance(s.getString("appearance")),
                            elements);
                      },
                      tenant,
                      floor);
              return new PublicAvailabilityMap.Floor(
                  floor,
                  f.getString("name"),
                  f.getInt("level"),
                  f.getDouble("canvas_width"),
                  f.getDouble("canvas_height"),
                  sectors);
            },
            tenant,
            venue.id());

    return Optional.of(
        new PublicAvailabilityMap(
            venue.id(),
            venue.name(),
            tenantSlug,
            establishmentSlug,
            venue.timezone(),
            date,
            resolvedEndDate,
            formattedStart,
            formattedEnd,
            startsAt,
            endsAt,
            intervalMode ? "INTERVAL" : "DAY",
            verticalInfo(profile, enabled),
            floors));
  }

  private static PublicAvailabilityMap.VerticalInfo verticalInfo(
      VerticalProfile profile, boolean enabled) {
    return new PublicAvailabilityMap.VerticalInfo(
        profile.vertical().name(),
        profile.bookingMode(),
        enabled,
        ordered(profile.allowedElementTypes()),
        ordered(profile.reservableElementTypes()),
        profile.allowsOvernight(),
        profile.maxDuration() == null ? null : profile.maxDuration().toMinutes(),
        profile.minNights(),
        profile.maxNights(),
        hhmm(profile.defaultStartTime()),
        hhmm(profile.defaultEndTime()));
  }

  private static List<String> ordered(Set<String> types) {
    return Arrays.stream(ReservationResource.Kind.values())
        .map(Enum::name)
        .filter(types::contains)
        .toList();
  }

  private static @Nullable String hhmm(@Nullable LocalTime time) {
    return time == null ? null : time.format(TIME_FORMAT);
  }

  /**
   * Relee la apariencia guardada y la revalida: el jsonb es de libre escritura en la BD y el
   * endpoint es anónimo, así que solo se expone lo que {@link SectorAppearance} admite.
   */
  private @Nullable Map<String, Object> appearance(String raw) {
    if (raw == null || raw.isBlank()) return null;
    try {
      return SectorAppearance.normalize(objectMapper.readValue(raw, APPEARANCE_TYPE));
    } catch (RuntimeException exception) {
      throw new IllegalStateException("No se pudo leer la apariencia del sector", exception);
    }
  }

  private record Venue(UUID id, String name, String timezone, String type) {}
}
