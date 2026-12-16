package com.mapit.shared.realtime;

import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/** Destino STOMP público que invalida la disponibilidad de un establecimiento. */
public final class PublicAvailabilityTopic {

  private static final String PREFIX = "/topic/establishments/";
  private static final String SUFFIX = "/availability";

  private PublicAvailabilityTopic() {}

  public static String topic(UUID establishmentId) {
    Objects.requireNonNull(establishmentId, "establishmentId no puede ser null");
    return PREFIX + establishmentId + SUFFIX;
  }

  public static Optional<UUID> parse(String destination) {
    if (destination == null || !destination.startsWith(PREFIX) || !destination.endsWith(SUFFIX)) {
      return Optional.empty();
    }
    String establishment = destination.substring(PREFIX.length(), destination.length() - SUFFIX.length());
    if (establishment.isBlank() || establishment.contains("/")) return Optional.empty();
    try {
      return Optional.of(UUID.fromString(establishment));
    } catch (IllegalArgumentException ignored) {
      return Optional.empty();
    }
  }
}
