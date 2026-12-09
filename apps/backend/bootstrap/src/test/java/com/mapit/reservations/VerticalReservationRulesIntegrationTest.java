package com.mapit.reservations;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import javax.sql.DataSource;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.client.RestTestClient;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import com.mapit.identity.domain.AccessTokenIssuer;
import com.mapit.identity.domain.AuthenticatedUser;
import com.mapit.identity.domain.UserRole;
import com.mapit.shared.flags.FeatureFlag;
import com.mapit.shared.flags.FeatureFlagPort;
import com.mapit.shared.tenant.TenantId;

/**
 * MAP-326 / MAP-233 (HU-7.01/7.02): reglas de reservas por vertical (Restaurante, Discoteca, Salón
 * de eventos y Hotel), capacidad, timezone/DST, aislamiento multi-tenant, flags OFF/ON y
 * concurrencia real sobre el motor único de reservas.
 */
@Tag("integration")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@Import(VerticalReservationRulesIntegrationTest.ControlledFlagsAndClock.class)
class VerticalReservationRulesIntegrationTest {

  @Container
  private static final PostgreSQLContainer<?> POSTGRES =
      new PostgreSQLContainer<>("postgres:16-alpine")
          .withDatabaseName("mapit")
          .withUsername("mapit")
          .withPassword("test_password");

  private static final Set<String> DISABLED_FLAGS = ConcurrentHashMap.newKeySet();

  private static final String TENANT_A = "vert-rules-a";
  private static final String TENANT_B = "vert-rules-b";
  private static final UUID ADMIN_A = uuid("75000000-0000-0000-0000-000000000001");
  private static final UUID ADMIN_B = uuid("76000000-0000-0000-0000-000000000001");
  private static final UUID PERSON_A = uuid("75000000-0000-0000-0000-000000000009");
  private static final UUID PERSON_B = uuid("76000000-0000-0000-0000-000000000009");

  private static final UUID RESTAURANT_A = uuid("75000000-0000-0000-0000-000000000011");
  private static final UUID NIGHTCLUB_A = uuid("75000000-0000-0000-0000-000000000012");
  private static final UUID EVENT_HALL_A = uuid("75000000-0000-0000-0000-000000000013");
  private static final UUID HOTEL_A = uuid("75000000-0000-0000-0000-000000000014");
  private static final UUID HOTEL_B = uuid("76000000-0000-0000-0000-000000000014");

  private static final UUID REST_TABLE = uuid("75000000-0000-0000-0000-000000000101");
  private static final UUID REST_STAGE = uuid("75000000-0000-0000-0000-000000000102");
  private static final UUID REST_DECOR = uuid("75000000-0000-0000-0000-000000000103");
  private static final UUID CLUB_VIP = uuid("75000000-0000-0000-0000-000000000201");
  private static final UUID CLUB_ZONE = uuid("75000000-0000-0000-0000-000000000202");
  private static final UUID CLUB_STAGE = uuid("75000000-0000-0000-0000-000000000203");
  private static final UUID HALL_SEAT_1 = uuid("75000000-0000-0000-0000-000000000301");
  private static final UUID HALL_SEAT_2 = uuid("75000000-0000-0000-0000-000000000302");
  private static final UUID HALL_BAR = uuid("75000000-0000-0000-0000-000000000303");
  private static final UUID HALL_STAGE = uuid("75000000-0000-0000-0000-000000000304");
  private static final UUID HOTEL_ROOM_A = uuid("75000000-0000-0000-0000-000000000401");
  private static final UUID HOTEL_DECOR_A = uuid("75000000-0000-0000-0000-000000000402");
  private static final UUID HOTEL_ROOM_B = uuid("76000000-0000-0000-0000-000000000401");

  @LocalServerPort private int port;
  @Autowired private JdbcTemplate jdbc;
  @Autowired private DataSource dataSource;
  @Autowired private AccessTokenIssuer tokens;

  @DynamicPropertySource
  static void databaseProperties(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
    registry.add("spring.datasource.username", POSTGRES::getUsername);
    registry.add("spring.datasource.password", POSTGRES::getPassword);
    registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
    registry.add("spring.flyway.user", POSTGRES::getUsername);
    registry.add("spring.flyway.password", POSTGRES::getPassword);
    registry.add("spring.flyway.placeholders.mapitAppDbPassword", () -> "test_app_password");
    registry.add("mapit.unleash.enabled", () -> "false");
    registry.add("mapit.notifications.delivery-interval-ms", () -> "3600000");
    registry.add("mapit.realtime.outbox.poll-interval-ms", () -> "3600000");
    registry.add("mapit.realtime.outbox.cleanup-interval-ms", () -> "3600000");
  }

  @BeforeEach
  void fixtures() {
    DISABLED_FLAGS.clear();
    jdbc.execute("truncate table audit_log");
    jdbc.update(
        "delete from reservation_space_element where tenant_id in (?, ?)", TENANT_A, TENANT_B);
    jdbc.update("delete from reservation_access where tenant_id in (?, ?)", TENANT_A, TENANT_B);
    jdbc.update(
        "delete from notification_event_candidate where tenant_id in (?, ?)", TENANT_A, TENANT_B);
    jdbc.update(
        "delete from notification_event_outbox where tenant_id in (?, ?)", TENANT_A, TENANT_B);
    jdbc.update("delete from reservation where tenant_id in (?, ?)", TENANT_A, TENANT_B);
    jdbc.update("delete from person where tenant_id in (?, ?)", TENANT_A, TENANT_B);
    jdbc.update("delete from space_element where tenant_id in (?, ?)", TENANT_A, TENANT_B);
    jdbc.update("delete from sector where tenant_id in (?, ?)", TENANT_A, TENANT_B);
    jdbc.update("delete from floor where tenant_id in (?, ?)", TENANT_A, TENANT_B);
    jdbc.update("delete from establishment where tenant_id in (?, ?)", TENANT_A, TENANT_B);
    jdbc.update("delete from app_user where tenant_id in (?, ?)", TENANT_A, TENANT_B);
    jdbc.update("delete from realtime_event_outbox where tenant_id in (?, ?)", TENANT_A, TENANT_B);
    jdbc.update("delete from tenant where id in (?, ?)", TENANT_A, TENANT_B);

    tenant(TENANT_A, "RESTAURANT");
    tenant(TENANT_B, "HOTEL");
    user(ADMIN_A, TENANT_A, "admin-a@vertrules.test");
    user(ADMIN_B, TENANT_B, "admin-b@vertrules.test");
    person(PERSON_A, TENANT_A, ADMIN_A, "Cliente A", "cliente-a@vertrules.test");
    person(PERSON_B, TENANT_B, ADMIN_B, "Cliente B", "cliente-b@vertrules.test");

    UUID restSector = seedVenue(TENANT_A, RESTAURANT_A, "RESTAURANT", "rest-a", "America/La_Paz");
    element(REST_TABLE, TENANT_A, restSector, "TABLE", "Mesa 1", 4);
    element(REST_STAGE, TENANT_A, restSector, "STAGE", "Escenario", null);
    element(REST_DECOR, TENANT_A, restSector, "DECOR", "Planta", null);

    UUID clubSector = seedVenue(TENANT_A, NIGHTCLUB_A, "NIGHTCLUB", "club-a", "America/La_Paz");
    element(CLUB_VIP, TENANT_A, clubSector, "TABLE", "VIP 1", 6);
    element(CLUB_ZONE, TENANT_A, clubSector, "SECTOR_ZONE", "Pista VIP", 12);
    element(CLUB_STAGE, TENANT_A, clubSector, "STAGE", "Cabina DJ", null);

    UUID hallSector = seedVenue(TENANT_A, EVENT_HALL_A, "EVENT_HALL", "hall-a", "America/La_Paz");
    element(HALL_SEAT_1, TENANT_A, hallSector, "SEAT", "A-01", 1);
    element(HALL_SEAT_2, TENANT_A, hallSector, "SEAT", "A-02", 1);
    element(HALL_BAR, TENANT_A, hallSector, "BAR", "Barra", 2);
    element(HALL_STAGE, TENANT_A, hallSector, "STAGE", "Escenario", null);

    UUID hotelSectorA = seedVenue(TENANT_A, HOTEL_A, "HOTEL", "hotel-a", "America/La_Paz");
    element(HOTEL_ROOM_A, TENANT_A, hotelSectorA, "ROOM", "Hab 101", 2);
    element(HOTEL_DECOR_A, TENANT_A, hotelSectorA, "DECOR", "Lobby", null);

    UUID hotelSectorB = seedVenue(TENANT_B, HOTEL_B, "HOTEL", "hotel-b", "America/La_Paz");
    element(HOTEL_ROOM_B, TENANT_B, hotelSectorB, "ROOM", "Suite B1", 2);
  }

  @Test
  void restaurantEnforcesShiftWindowCapacityAndReservableElements() {
    String token = adminToken(ADMIN_A, TENANT_A);

    // Turno válido público (2h) + capacidad cubierta
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "rest-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-25",
                "startTime", "19:00",
                "endTime", "21:00",
                "partySize", 4,
                "spaceElementIds", List.of(REST_TABLE),
                "customer", Map.of("fullName", "Ana", "email", "ana@vertrules.test")))
        .exchange()
        .expectStatus()
        .isCreated()
        .expectBody()
        .jsonPath("$.date").isEqualTo("2026-10-25")
        .jsonPath("$.endDate").isEqualTo("2026-10-25")
        .jsonPath("$.startTime").isEqualTo("19:00")
        .jsonPath("$.endTime").isEqualTo("21:00");

    // Turno consecutivo (21:00 -> 23:00) no colisiona
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "rest-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-25",
                "startTime", "21:00",
                "endTime", "23:00",
                "partySize", 4,
                "spaceElementIds", List.of(REST_TABLE),
                "customer", Map.of("fullName", "Luis", "email", "luis@vertrules.test")))
        .exchange()
        .expectStatus()
        .isCreated();

    // Solapamiento -> 409
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "rest-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-25",
                "startTime", "20:00",
                "endTime", "22:00",
                "spaceElementIds", List.of(REST_TABLE),
                "customer", Map.of("fullName", "Eva", "email", "eva@vertrules.test")))
        .exchange()
        .expectStatus()
        .isEqualTo(409);

    // Capacidad excedida en público (5 > 4) -> 400
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "rest-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-26",
                "startTime", "19:00",
                "endTime", "21:00",
                "partySize", 5,
                "spaceElementIds", List.of(REST_TABLE),
                "customer", Map.of("fullName", "Grupo", "email", "grupo@vertrules.test")))
        .exchange()
        .expectStatus()
        .isBadRequest();

    // Turno > 6h en público -> 400
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "rest-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-26",
                "startTime", "12:00",
                "endTime", "19:00",
                "spaceElementIds", List.of(REST_TABLE),
                "customer", Map.of("fullName", "Largo", "email", "largo@vertrules.test")))
        .exchange()
        .expectStatus()
        .isBadRequest();

    // Cruzar medianoche en restaurante -> 400 (staff y público)
    staffCreate(
            token,
            RESTAURANT_A,
            PERSON_A,
            List.of(REST_TABLE),
            "2026-10-27T03:00:00Z",
            "2026-10-27T05:00:00Z")
        .expectStatus()
        .isBadRequest();

    // STAGE y DECOR no son reservables -> 400
    staffCreate(
            token,
            RESTAURANT_A,
            PERSON_A,
            List.of(REST_STAGE),
            "2026-10-26T18:00:00Z",
            "2026-10-26T20:00:00Z")
        .expectStatus()
        .isBadRequest();
    staffCreate(
            token,
            RESTAURANT_A,
            PERSON_A,
            List.of(REST_DECOR),
            "2026-10-26T18:00:00Z",
            "2026-10-26T20:00:00Z")
        .expectStatus()
        .isBadRequest();

    // Mapa público expone perfil SHIFT y marca STAGE/DECOR como UNAVAILABLE / no seleccionables
    http()
        .get()
        .uri(publicMapPath(TENANT_A, "rest-a") + "?date=2026-10-25&startTime=19:30&endTime=20:30")
        .exchange()
        .expectStatus()
        .isOk()
        .expectBody()
        .jsonPath("$.vertical.establishmentType").isEqualTo("RESTAURANT")
        .jsonPath("$.vertical.bookingMode").isEqualTo("SHIFT")
        .jsonPath("$.vertical.enabled").isEqualTo(true)
        .jsonPath("$.endDate").isEqualTo("2026-10-25")
        .jsonPath("$.floors[0].sectors[0].elements[?(@.id=='" + REST_TABLE + "')].availability")
        .isEqualTo("RESERVED")
        .jsonPath("$.floors[0].sectors[0].elements[?(@.id=='" + REST_STAGE + "')].selectable")
        .isEqualTo(false)
        .jsonPath("$.floors[0].sectors[0].elements[?(@.id=='" + REST_STAGE + "')].availability")
        .isEqualTo("UNAVAILABLE");
  }

  @Test
  void nightclubSupportsOvernightReservationsDetectsOverlapAndBlocksStage() {
    // 23:00 -> 04:00 (cruza medianoche sin endDate) -> 201 con endDate = día siguiente
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "club-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-25",
                "startTime", "23:00",
                "endTime", "04:00",
                "partySize", 6,
                "spaceElementIds", List.of(CLUB_VIP),
                "customer", Map.of("fullName", "Sofía", "email", "sofia@vertrules.test")))
        .exchange()
        .expectStatus()
        .isCreated()
        .expectBody()
        .jsonPath("$.date").isEqualTo("2026-10-25")
        .jsonPath("$.endDate").isEqualTo("2026-10-26")
        .jsonPath("$.startTime").isEqualTo("23:00")
        .jsonPath("$.endTime").isEqualTo("04:00")
        .jsonPath("$.startsAt").isEqualTo("2026-10-26T03:00:00Z")
        .jsonPath("$.endsAt").isEqualTo("2026-10-26T08:00:00Z");

    // Solapamiento en la madrugada -> 409
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "club-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-26",
                "startTime", "02:00",
                "endTime", "05:00",
                "spaceElementIds", List.of(CLUB_VIP),
                "customer", Map.of("fullName", "Pedro", "email", "pedro@vertrules.test")))
        .exchange()
        .expectStatus()
        .isEqualTo(409);

    // > 12h (21:00 -> 10:00 = 13h) -> 400
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "club-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-27",
                "startTime", "21:00",
                "endTime", "10:00",
                "spaceElementIds", List.of(CLUB_ZONE),
                "customer", Map.of("fullName", "Largo", "email", "largo-club@vertrules.test")))
        .exchange()
        .expectStatus()
        .isBadRequest();

    // STAGE -> 400
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "club-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-27",
                "startTime", "23:00",
                "endTime", "03:00",
                "spaceElementIds", List.of(CLUB_STAGE),
                "customer", Map.of("fullName", "DJ", "email", "dj@vertrules.test")))
        .exchange()
        .expectStatus()
        .isBadRequest();

    // Mapa público refleja cruce nocturno y reserva existente
    http()
        .get()
        .uri(publicMapPath(TENANT_A, "club-a") + "?date=2026-10-25&startTime=23:30&endTime=03:00")
        .exchange()
        .expectStatus()
        .isOk()
        .expectBody()
        .jsonPath("$.endDate").isEqualTo("2026-10-26")
        .jsonPath("$.vertical.bookingMode").isEqualTo("NIGHT")
        .jsonPath("$.vertical.allowsOvernight").isEqualTo(true)
        .jsonPath("$.floors[0].sectors[0].elements[?(@.id=='" + CLUB_VIP + "')].availability")
        .isEqualTo("RESERVED")
        .jsonPath("$.floors[0].sectors[0].elements[?(@.id=='" + CLUB_ZONE + "')].availability")
        .isEqualTo("AVAILABLE")
        .jsonPath("$.floors[0].sectors[0].elements[?(@.id=='" + CLUB_STAGE + "')].availability")
        .isEqualTo("UNAVAILABLE");
  }

  @Test
  void eventHallReservesNumberedSeatsRejectsBarAndStageAndEnforces24HourWindow() {
    String token = adminToken(ADMIN_A, TENANT_A);

    // Reserva pública de butaca numerada en evento nocturno
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "hall-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-25",
                "startTime", "20:00",
                "endTime", "02:00",
                "spaceElementIds", List.of(HALL_SEAT_1),
                "customer", Map.of("fullName", "Carla", "email", "carla@vertrules.test")))
        .exchange()
        .expectStatus()
        .isCreated()
        .expectBody()
        .jsonPath("$.endDate").isEqualTo("2026-10-26");

    // Colisión en la misma butaca -> 409
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "hall-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-25",
                "startTime", "21:00",
                "endTime", "23:00",
                "spaceElementIds", List.of(HALL_SEAT_1),
                "customer", Map.of("fullName", "Mario", "email", "mario@vertrules.test")))
        .exchange()
        .expectStatus()
        .isEqualTo(409);

    // Staff puede reservar múltiples butacas numeradas juntas (hasta 24h exactas)
    staffCreate(
            token,
            EVENT_HALL_A,
            PERSON_A,
            List.of(HALL_SEAT_1, HALL_SEAT_2),
            "2026-10-28T14:00:00Z",
            "2026-10-29T14:00:00Z")
        .expectStatus()
        .isCreated();

    // > 24h -> 400
    staffCreate(
            token,
            EVENT_HALL_A,
            PERSON_A,
            List.of(HALL_SEAT_2),
            "2026-10-30T14:00:00Z",
            "2026-10-31T14:01:00Z")
        .expectStatus()
        .isBadRequest();

    // BAR y STAGE no son reservables en EVENT_HALL -> 400
    staffCreate(
            token,
            EVENT_HALL_A,
            PERSON_A,
            List.of(HALL_BAR),
            "2026-10-27T14:00:00Z",
            "2026-10-27T18:00:00Z")
        .expectStatus()
        .isBadRequest();
    staffCreate(
            token,
            EVENT_HALL_A,
            PERSON_A,
            List.of(HALL_STAGE),
            "2026-10-27T14:00:00Z",
            "2026-10-27T18:00:00Z")
        .expectStatus()
        .isBadRequest();

    // Lista pública de disponibilidad excluye BAR y STAGE en EVENT_HALL
    http()
        .get()
        .uri(publicAvailabilityPath(TENANT_A, "hall-a") + "?date=2026-10-27")
        .exchange()
        .expectStatus()
        .isOk()
        .expectBody()
        .jsonPath("$.elements.length()").isEqualTo(2)
        .jsonPath("$.elements[0].type").isEqualTo("SEAT")
        .jsonPath("$.elements[1].type").isEqualTo("SEAT");
  }

  @Test
  void hotelEnforcesStayNightsDefaultHoursConsecutiveCheckInOutAndOverlap() {
    // Estadía pública D -> D+2 sin enviar horas -> aplica 15:00 / 12:00 en America/La_Paz
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "hotel-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-25",
                "endDate", "2026-10-27",
                "partySize", 2,
                "spaceElementIds", List.of(HOTEL_ROOM_A),
                "customer", Map.of("fullName", "Huésped 1", "email", "h1@vertrules.test")))
        .exchange()
        .expectStatus()
        .isCreated()
        .expectBody()
        .jsonPath("$.date").isEqualTo("2026-10-25")
        .jsonPath("$.endDate").isEqualTo("2026-10-27")
        .jsonPath("$.startTime").isEqualTo("15:00")
        .jsonPath("$.endTime").isEqualTo("12:00")
        .jsonPath("$.startsAt").isEqualTo("2026-10-25T19:00:00Z")
        .jsonPath("$.endsAt").isEqualTo("2026-10-27T16:00:00Z");

    // Estadía solapada (D+1 -> D+3) -> 409
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "hotel-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-26",
                "endDate", "2026-10-28",
                "spaceElementIds", List.of(HOTEL_ROOM_A),
                "customer", Map.of("fullName", "Solapado", "email", "solapado@vertrules.test")))
        .exchange()
        .expectStatus()
        .isEqualTo(409);

    // Estadía consecutiva el día de salida (D+2 15:00 -> D+4 12:00) -> 201 (sin colisión)
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "hotel-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-27",
                "endDate", "2026-10-29",
                "spaceElementIds", List.of(HOTEL_ROOM_A),
                "customer", Map.of("fullName", "Huésped 2", "email", "h2@vertrules.test")))
        .exchange()
        .expectStatus()
        .isCreated();

    // Mapa público para rango solapado marca habitación como RESERVED; rango posterior AVAILABLE
    http()
        .get()
        .uri(publicMapPath(TENANT_A, "hotel-a") + "?date=2026-10-26&endDate=2026-10-27")
        .exchange()
        .expectStatus()
        .isOk()
        .expectBody()
        .jsonPath("$.mode").isEqualTo("INTERVAL")
        .jsonPath("$.endDate").isEqualTo("2026-10-27")
        .jsonPath("$.startTime").isEqualTo("15:00")
        .jsonPath("$.endTime").isEqualTo("12:00")
        .jsonPath("$.vertical.bookingMode").isEqualTo("STAY")
        .jsonPath("$.vertical.minNights").isEqualTo(1)
        .jsonPath("$.vertical.maxNights").isEqualTo(30)
        .jsonPath("$.vertical.maxDurationMinutes").isEmpty()
        .jsonPath("$.floors[0].sectors[0].elements[?(@.id=='" + HOTEL_ROOM_A + "')].availability")
        .isEqualTo("RESERVED");

    http()
        .get()
        .uri(publicMapPath(TENANT_A, "hotel-a") + "?date=2026-10-29&endDate=2026-10-31")
        .exchange()
        .expectStatus()
        .isOk()
        .expectBody()
        .jsonPath("$.floors[0].sectors[0].elements[?(@.id=='" + HOTEL_ROOM_A + "')].availability")
        .isEqualTo("AVAILABLE")
        .jsonPath("$.floors[0].sectors[0].elements[?(@.id=='" + HOTEL_DECOR_A + "')].selectable")
        .isEqualTo(false);

    // 0 noches, >30 noches y falta de endDate -> 400
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "hotel-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-11-01",
                "endDate", "2026-11-01",
                "startTime", "10:00",
                "endTime", "12:00",
                "spaceElementIds", List.of(HOTEL_ROOM_A),
                "customer", Map.of("fullName", "Cero", "email", "cero@vertrules.test")))
        .exchange()
        .expectStatus()
        .isBadRequest();
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "hotel-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-11-01",
                "endDate", "2026-12-02",
                "spaceElementIds", List.of(HOTEL_ROOM_A),
                "customer", Map.of("fullName", "Largo", "email", "largo@vertrules.test")))
        .exchange()
        .expectStatus()
        .isBadRequest();
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "hotel-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-11-01",
                "startTime", "15:00",
                "endTime", "12:00",
                "spaceElementIds", List.of(HOTEL_ROOM_A),
                "customer", Map.of("fullName", "SinSalida", "email", "sinsalida@vertrules.test")))
        .exchange()
        .expectStatus()
        .isBadRequest();
  }

  @Test
  void disabledVerticalFlagReturns403PerTenantWithoutLeakingForeignTenants() {
    DISABLED_FLAGS.add(FeatureFlag.VERTICAL_HOTEL.clave() + "@" + TENANT_A);
    String tokenA = adminToken(ADMIN_A, TENANT_A);
    String tokenB = adminToken(ADMIN_B, TENANT_B);

    // Staff en Tenant A Hotel -> 403 vertical-disabled
    staffCreate(
            tokenA,
            HOTEL_A,
            PERSON_A,
            List.of(HOTEL_ROOM_A),
            "2026-10-25T19:00:00Z",
            "2026-10-27T16:00:00Z")
        .expectStatus()
        .isForbidden()
        .expectBody()
        .jsonPath("$.type").isEqualTo("https://mapit.local/problems/vertical-disabled")
        .jsonPath("$.vertical").isEqualTo("HOTEL");

    // Público en Tenant A Hotel -> 403 vertical-disabled sin crear persona ni reserva
    http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "hotel-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-10-25",
                "endDate", "2026-10-27",
                "spaceElementIds", List.of(HOTEL_ROOM_A),
                "customer", Map.of("fullName", "NoPersistir", "email", "nopersist@vertrules.test")))
        .exchange()
        .expectStatus()
        .isForbidden()
        .expectBody()
        .jsonPath("$.type").isEqualTo("https://mapit.local/problems/vertical-disabled")
        .jsonPath("$.vertical").isEqualTo("HOTEL");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from person where tenant_id = ? and email = 'nopersist@vertrules.test'",
                Integer.class,
                TENANT_A))
        .isZero();

    // Mapa público sigue consultable (200) pero con enabled=false y selectable=false
    http()
        .get()
        .uri(publicMapPath(TENANT_A, "hotel-a") + "?date=2026-10-25&endDate=2026-10-27")
        .exchange()
        .expectStatus()
        .isOk()
        .expectBody()
        .jsonPath("$.vertical.enabled").isEqualTo(false)
        .jsonPath("$.floors[0].sectors[0].elements[?(@.id=='" + HOTEL_ROOM_A + "')].availability")
        .isEqualTo("AVAILABLE")
        .jsonPath("$.floors[0].sectors[0].elements[?(@.id=='" + HOTEL_ROOM_A + "')].selectable")
        .isEqualTo(false);

    // Aislamiento: Tenant B intenta reservar en HOTEL_A (de Tenant A) -> 404, nunca 403
    staffCreate(
            tokenB,
            HOTEL_A,
            PERSON_B,
            List.of(HOTEL_ROOM_A),
            "2026-10-25T19:00:00Z",
            "2026-10-27T16:00:00Z")
        .expectStatus()
        .isNotFound();

    // Tenant B Hotel (flag activa para B) -> 201
    staffCreate(
            tokenB,
            HOTEL_B,
            PERSON_B,
            List.of(HOTEL_ROOM_B),
            "2026-10-25T19:00:00Z",
            "2026-10-27T16:00:00Z")
        .expectStatus()
        .isCreated();

    // Cross-establishment dentro de Tenant A (mesa de restaurante en hotel) -> 400 cuando flag ON
    DISABLED_FLAGS.clear();
    staffCreate(
            tokenA,
            HOTEL_A,
            PERSON_A,
            List.of(REST_TABLE),
            "2026-10-25T19:00:00Z",
            "2026-10-27T16:00:00Z")
        .expectStatus()
        .isBadRequest();
  }

  @Test
  void concurrentHotelBookingsForSameRoomProduceExactlyOne201AndOne409() throws Exception {
    CountDownLatch callersReady = new CountDownLatch(2);
    CountDownLatch start = new CountDownLatch(1);

    try (Connection blocker = dataSource.getConnection();
        ExecutorService executor = Executors.newFixedThreadPool(2)) {
      blocker.setAutoCommit(false);
      lockElement(blocker, HOTEL_ROOM_A);

      Future<Integer> first =
          executor.submit(() -> concurrentHotelPublicStatus(callersReady, start, "c1@vertrules.test"));
      Future<Integer> second =
          executor.submit(() -> concurrentHotelPublicStatus(callersReady, start, "c2@vertrules.test"));

      assertThat(callersReady.await(5, TimeUnit.SECONDS)).isTrue();
      start.countDown();
      awaitBlockedRequests(2);
      blocker.commit();

      assertThat(List.of(first.get(10, TimeUnit.SECONDS), second.get(10, TimeUnit.SECONDS)))
          .containsExactlyInAnyOrder(201, 409);
    }

    assertThat(
            jdbc.queryForObject(
                "select count(*) from reservation where tenant_id = ? and establishment_id = ?",
                Integer.class,
                TENANT_A,
                HOTEL_A))
        .isEqualTo(1);
  }

  private int concurrentHotelPublicStatus(
      CountDownLatch callersReady, CountDownLatch start, String email)
      throws InterruptedException {
    callersReady.countDown();
    if (!start.await(5, TimeUnit.SECONDS)) {
      throw new AssertionError("Las solicitudes concurrentes no recibieron la señal de inicio");
    }
    return http()
        .post()
        .uri(publicReservationsPath(TENANT_A, "hotel-a"))
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "date", "2026-11-10",
                "endDate", "2026-11-12",
                "spaceElementIds", List.of(HOTEL_ROOM_A),
                "customer", Map.of("fullName", "Concurrente", "email", email)))
        .exchange()
        .returnResult(Void.class)
        .getStatus()
        .value();
  }

  private void lockElement(Connection connection, UUID elementId) throws Exception {
    try (PreparedStatement statement =
        connection.prepareStatement("select id from space_element where id = ? for update")) {
      statement.setObject(1, elementId);
      statement.executeQuery().close();
    }
  }

  private void awaitBlockedRequests(int expected) throws InterruptedException {
    long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
    while (System.nanoTime() < deadline) {
      Long blocked =
          jdbc.queryForObject(
              """
              select count(*)
              from pg_stat_activity
              where pid <> pg_backend_pid()
                and query like '%reservation-concurrency-guard%'
                and wait_event_type = 'Lock'
              """,
              Long.class);
      if (blocked != null && blocked >= expected) {
        return;
      }
      Thread.sleep(25);
    }
    throw new AssertionError("Las solicitudes concurrentes no alcanzaron el bloqueo FOR UPDATE");
  }

  private RestTestClient.ResponseSpec staffCreate(
      String token,
      UUID establishmentId,
      UUID personId,
      List<UUID> elementIds,
      String startsAt,
      String endsAt) {
    return http()
        .post()
        .uri("/api/v1/establishments/{id}/reservations", establishmentId)
        .header("Authorization", "Bearer " + token)
        .contentType(MediaType.APPLICATION_JSON)
        .body(
            Map.of(
                "personId", personId,
                "spaceElementIds", elementIds,
                "startsAt", startsAt,
                "endsAt", endsAt))
        .exchange();
  }

  private RestTestClient http() {
    return RestTestClient.bindToServer().baseUrl("http://localhost:" + port).build();
  }

  private String adminToken(UUID userId, String tenantId) {
    return tokens
        .issue(
            new AuthenticatedUser(
                userId,
                TenantId.of(tenantId),
                "admin@" + tenantId + ".test",
                "Vertical Rules Tester",
                UserRole.ADMIN))
        .value();
  }

  private String publicReservationsPath(String tenantSlug, String establishmentSlug) {
    return "/api/v1/public/tenants/"
        + tenantSlug
        + "/establishments/"
        + establishmentSlug
        + "/reservations";
  }

  private String publicMapPath(String tenantSlug, String establishmentSlug) {
    return publicAvailabilityPath(tenantSlug, establishmentSlug) + "/map";
  }

  private String publicAvailabilityPath(String tenantSlug, String establishmentSlug) {
    return "/api/v1/public/tenants/"
        + tenantSlug
        + "/establishments/"
        + establishmentSlug
        + "/availability";
  }

  private UUID seedVenue(
      String tenantId, UUID establishmentId, String type, String slug, String timezone) {
    UUID floorId = UUID.randomUUID();
    UUID sectorId = UUID.randomUUID();
    jdbc.update(
        "insert into establishment (id, tenant_id, name, type, slug, timezone) values (?, ?, ?, ?, ?, ?)",
        establishmentId,
        tenantId,
        "Local " + slug,
        type,
        slug,
        timezone);
    jdbc.update(
        "insert into floor (id, tenant_id, establishment_id, name, level, slug) values (?, ?, ?, 'Piso 1', 1, 'piso-1')",
        floorId,
        tenantId,
        establishmentId);
    jdbc.update(
        "insert into sector (id, tenant_id, floor_id, name, slug, max_capacity) values (?, ?, ?, 'Principal', 'principal', 100)",
        sectorId,
        tenantId,
        floorId);
    return sectorId;
  }

  private void element(
      UUID id, String tenantId, UUID sectorId, String type, String label, Integer capacity) {
    jdbc.update(
        "insert into space_element (id, tenant_id, sector_id, type, state, label, capacity, x, y) values (?, ?, ?, ?, 'AVAILABLE', ?, ?, 1, 1)",
        id,
        tenantId,
        sectorId,
        type,
        label,
        capacity);
  }

  private void tenant(String id, String vertical) {
    jdbc.update(
        "insert into tenant (id, name, slug, status, vertical) values (?, ?, ?, 'ACTIVE', ?)",
        id,
        "Empresa " + id,
        id,
        vertical);
  }

  private void user(UUID id, String tenantId, String email) {
    jdbc.update(
        "insert into app_user (id, tenant_id, email, password_hash, full_name, role) values (?, ?, ?, 'unused', 'Vertical Rules Admin', 'ADMIN')",
        id,
        tenantId,
        email);
  }

  private void person(UUID id, String tenantId, UUID actor, String name, String email) {
    jdbc.update(
        "insert into person (id, tenant_id, full_name, email, created_by, updated_by) values (?, ?, ?, ?, ?, ?)",
        id,
        tenantId,
        name,
        email,
        actor,
        actor);
  }

  private static UUID uuid(String value) {
    return UUID.fromString(value);
  }

  @TestConfiguration
  static class ControlledFlagsAndClock {

    @Bean
    @Primary
    Clock fixedClock() {
      return Clock.fixed(Instant.parse("2026-10-20T12:00:00Z"), ZoneOffset.UTC);
    }

    @Bean
    @Primary
    FeatureFlagPort featureFlags() {
      return new FeatureFlagPort() {
        @Override
        public boolean isEnabled(FeatureFlag flag) {
          return flag.valorPorDefecto();
        }

        @Override
        public boolean isEnabled(FeatureFlag flag, boolean defaultValue) {
          return defaultValue;
        }

        @Override
        public boolean isEnabledFor(FeatureFlag flag, TenantId tenantId) {
          return !DISABLED_FLAGS.contains(flag.clave() + "@" + tenantId.value());
        }
      };
    }
  }
}
