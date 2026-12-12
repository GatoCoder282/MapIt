package com.mapit.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.converter.StringMessageConverter;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandler;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import com.mapit.shared.realtime.RealtimeEvent;
import com.mapit.shared.realtime.RealtimeEventPublisher;
import com.mapit.shared.realtime.SpaceElementState;
import com.mapit.shared.tenant.TenantId;
import com.mapit.shared.tenant.TenantScope;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
class PublicAvailabilityStompTest {

  @Container
  private static final PostgreSQLContainer<?> POSTGRES =
      new PostgreSQLContainer<>("postgres:16-alpine")
          .withDatabaseName("mapit")
          .withUsername("mapit")
          .withPassword("test_password");

  @LocalServerPort private int port;
  @Autowired private JdbcTemplate jdbc;
  @Autowired private TransactionTemplate transactions;
  @Autowired private RealtimeEventPublisher publisher;
  @Autowired private com.mapit.operations.infrastructure.realtime.RealtimeOutboxDispatcher dispatcher;

  private final UUID establishment = UUID.randomUUID();
  private final UUID otherEstablishment = UUID.randomUUID();
  private final String slug = "public-availability-" + establishment;
  private final String otherSlug = "public-availability-" + otherEstablishment;
  private WebSocketStompClient client;
  private StompSession session;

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
    registry.add("mapit.realtime.outbox.poll-interval-ms", () -> "3600000");
    registry.add("mapit.realtime.outbox.cleanup-interval-ms", () -> "3600000");
  }

  @BeforeEach
  void prepare() {
    jdbc.update(
        "insert into establishment (id, tenant_id, name, type, slug) values (?, 'demo', ?, 'RESTAURANT', ?)",
        establishment, "Disponibilidad pública", slug);
    jdbc.update(
        "insert into establishment (id, tenant_id, name, type, slug) values (?, 'demo', ?, 'RESTAURANT', ?)",
        otherEstablishment, "Otro establecimiento", otherSlug);
    client = new WebSocketStompClient(new StandardWebSocketClient());
    client.setMessageConverter(new StringMessageConverter());
    client.start();
  }

  @AfterEach
  void cleanup() {
    if (session != null && session.isConnected()) session.disconnect();
    client.stop();
    jdbc.update("delete from realtime_event_outbox where establishment_id in (?, ?)", establishment, otherEstablishment);
    jdbc.update("delete from establishment where id in (?, ?)", establishment, otherEstablishment);
  }

  @Test
  void suscriptor_anonimo_recibe_solo_la_invalidador_publica_sanitizada() throws Exception {
    session = connect(slug, new StompSessionHandlerAdapter() {});
    CountDownLatch received = new CountDownLatch(1);
    AtomicReference<String> payload = new AtomicReference<>();
    session.subscribe(
        "/topic/establishments/" + establishment + "/availability",
        new StompFrameHandler() {
          @Override public java.lang.reflect.Type getPayloadType(StompHeaders headers) {
            return String.class;
          }

          @Override public void handleFrame(StompHeaders headers, Object body) {
            payload.set(String.valueOf(body));
            received.countDown();
          }
        });
    TimeUnit.SECONDS.sleep(2);

    transactions.executeWithoutResult(status -> {
      jdbc.queryForObject(TenantScope.SET_LOCAL_SQL, String.class, "demo");
      publisher.publish(RealtimeEvent.spaceElementStateChanged(
          UUID.randomUUID(), Instant.now(), TenantId.of("demo"), establishment, Optional.empty(),
          UUID.randomUUID(), Optional.of(SpaceElementState.AVAILABLE), SpaceElementState.RESERVED, 1));
    });
    dispatcher.dispatchPending();

    assertThat(received.await(2, TimeUnit.SECONDS)).as("payload=%s", payload.get()).isTrue();
    Map<String, Object> body = JsonMapper.builder().build()
        .readValue(payload.get(), new TypeReference<Map<String, Object>>() {});
    assertThat(body)
        .containsOnlyKeys("eventType", "establishmentId")
        .containsEntry("eventType", "availability.changed.v1")
        .containsEntry("establishmentId", establishment.toString());
  }

  @Test
  void no_permite_suscribirse_al_topic_de_otro_establecimiento() throws Exception {
    session = connect(slug, new StompSessionHandlerAdapter() {});
    CountDownLatch received = new CountDownLatch(1);
    session.subscribe(
        "/topic/establishments/" + otherEstablishment + "/availability",
        new StompFrameHandler() {
          @Override public java.lang.reflect.Type getPayloadType(StompHeaders headers) {
            return String.class;
          }

          @Override public void handleFrame(StompHeaders headers, Object body) {
            received.countDown();
          }
        });
    TimeUnit.SECONDS.sleep(1);

    transactions.executeWithoutResult(status -> {
      jdbc.queryForObject(TenantScope.SET_LOCAL_SQL, String.class, "demo");
      publisher.publish(RealtimeEvent.spaceElementStateChanged(
          UUID.randomUUID(), Instant.now(), TenantId.of("demo"), otherEstablishment, Optional.empty(),
          UUID.randomUUID(), Optional.of(SpaceElementState.AVAILABLE), SpaceElementState.RESERVED, 1));
    });
    dispatcher.dispatchPending();

    assertThat(received.await(500, TimeUnit.MILLISECONDS)).isFalse();
  }

  private StompSession connect(String establishmentSlug, StompSessionHandler handler) throws Exception {
    StompHeaders headers = new StompHeaders();
    headers.add("tenantSlug", "demo");
    headers.add("establishmentSlug", establishmentSlug);
    return client.connectAsync(
            URI.create("ws://localhost:" + port + "/ws"),
            new org.springframework.web.socket.WebSocketHttpHeaders(),
            headers,
            handler)
        .get(10, TimeUnit.SECONDS);
  }
}
