package com.mapit.shared.realtime;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.junit.jupiter.api.Test;

class PublicAvailabilityTopicTest {

  @Test
  void genera_y_parsea_solo_el_topic_publico_de_disponibilidad() {
    UUID establishment = UUID.randomUUID();

    assertThat(PublicAvailabilityTopic.topic(establishment))
        .isEqualTo("/topic/establishments/" + establishment + "/availability");
    assertThat(PublicAvailabilityTopic.parse("/topic/establishments/" + establishment + "/availability"))
        .contains(establishment);
    assertThat(PublicAvailabilityTopic.parse("/topic/establishments/" + establishment))
        .isEmpty();
    assertThat(PublicAvailabilityTopic.parse("/topic/establishments/" + establishment + "/availability/extra"))
        .isEmpty();
    assertThat(PublicAvailabilityTopic.parse("/topic/establishments/not-a-uuid/availability"))
        .isEmpty();
  }
}
