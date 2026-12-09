package com.mapit.platform.infrastructure.flags;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import com.mapit.shared.flags.FeatureFlag;
import com.mapit.shared.tenant.TenantId;

import io.getunleash.Unleash;
import io.getunleash.UnleashContext;
import io.getunleash.UnleashException;
import io.getunleash.event.ClientFeaturesResponse;

class UnleashFeatureFlagAdapterTest {
  @Test
  void resuelve_la_inyeccion_compartida_sin_constructores_ambiguos() {
    var transport = new UnleashLoggingSubscriber();
    var availability = new MyAccountFlagAvailability(System::nanoTime, transport);
    new ApplicationContextRunner()
        .withUserConfiguration(UnleashFeatureFlagAdapter.class)
        .withBean(Unleash.class, () -> mock(Unleash.class))
        .withBean(UnleashLoggingSubscriber.class, () -> transport)
        .withBean(MyAccountFlagAvailability.class, () -> availability)
        .run(context -> assertThat(context).hasSingleBean(UnleashFeatureFlagAdapter.class));
  }

  @Test
  void solicitudes_caen_a_off_tras_perder_unleash_y_vuelven_al_recuperarse() {
    Unleash unleash = mock(Unleash.class);
    when(unleash.isEnabled(FeatureFlag.BUSINESS_APPLICATIONS.clave(), false)).thenReturn(true);
    when(unleash.isEnabled(org.mockito.ArgumentMatchers.eq(FeatureFlag.BUSINESS_APPLICATIONS.clave()),
        org.mockito.ArgumentMatchers.any(UnleashContext.class), org.mockito.ArgumentMatchers.eq(false)))
        .thenReturn(true);
    var transport = new UnleashLoggingSubscriber();
    var availability = new MyAccountFlagAvailability(System::nanoTime, transport);
    var adapter = new UnleashFeatureFlagAdapter(unleash, transport, availability);
    TenantId tenant = TenantId.of("platform");

    assertThat(adapter.isEnabled(FeatureFlag.BUSINESS_APPLICATIONS)).isTrue();
    assertThat(adapter.isEnabledFor(FeatureFlag.BUSINESS_APPLICATIONS, tenant)).isTrue();
    availability.onError(mock(UnleashException.class));
    assertThat(adapter.isEnabled(FeatureFlag.BUSINESS_APPLICATIONS)).isFalse();
    assertThat(adapter.isEnabledFor(FeatureFlag.BUSINESS_APPLICATIONS, tenant)).isFalse();

    var recovered = mock(ClientFeaturesResponse.class);
    when(recovered.getStatus()).thenReturn(Arrays.stream(ClientFeaturesResponse.Status.values())
        .filter(status -> status != ClientFeaturesResponse.Status.UNAVAILABLE).findFirst().orElseThrow());
    availability.togglesFetched(recovered);
    assertThat(adapter.isEnabled(FeatureFlag.BUSINESS_APPLICATIONS)).isTrue();
  }

  @Test
  void vertical_hotel_usa_el_tenant_y_respeta_un_off_explicito() {
    Unleash unleash = mock(Unleash.class);
    when(unleash.isEnabled(eq(FeatureFlag.VERTICAL_HOTEL.clave()), any(UnleashContext.class), eq(true)))
        .thenAnswer(invocation -> {
          UnleashContext context = invocation.getArgument(1);
          return "tenant-a".equals(context.getProperties().get(UnleashFeatureFlagAdapter.TENANT_PROPERTY));
        });
    var transport = new UnleashLoggingSubscriber();
    var adapter = new UnleashFeatureFlagAdapter(unleash, transport,
        new MyAccountFlagAvailability(System::nanoTime, transport));

    assertThat(adapter.isEnabledFor(FeatureFlag.VERTICAL_HOTEL, TenantId.of("tenant-a"))).isTrue();
    assertThat(adapter.isEnabledFor(FeatureFlag.VERTICAL_HOTEL, TenantId.of("tenant-b"))).isFalse();

    ArgumentCaptor<UnleashContext> contexts = ArgumentCaptor.forClass(UnleashContext.class);
    verify(unleash, times(2)).isEnabled(eq(FeatureFlag.VERTICAL_HOTEL.clave()), contexts.capture(), eq(true));
    assertThat(contexts.getAllValues())
        .extracting(context -> context.getProperties().get(UnleashFeatureFlagAdapter.TENANT_PROPERTY))
        .containsExactly("tenant-a", "tenant-b");
  }

  @Test
  void verticales_delegan_el_default_true_cuando_el_sdk_lo_aplica() {
    Unleash unleash = mock(Unleash.class);
    when(unleash.isEnabled(any(String.class), any(UnleashContext.class), eq(true)))
        .thenAnswer(invocation -> invocation.getArgument(2));
    var transport = new UnleashLoggingSubscriber();
    var adapter = new UnleashFeatureFlagAdapter(unleash, transport,
        new MyAccountFlagAvailability(System::nanoTime, transport));
    TenantId tenant = TenantId.of("tenant-a");

    assertThat(adapter.isEnabledFor(FeatureFlag.VERTICAL_HOTEL, tenant)).isTrue();
    assertThat(adapter.isEnabledFor(FeatureFlag.VERTICAL_EVENT_HALL, tenant)).isTrue();
    verify(unleash).isEnabled(eq(FeatureFlag.VERTICAL_HOTEL.clave()), any(UnleashContext.class), eq(true));
    verify(unleash).isEnabled(eq(FeatureFlag.VERTICAL_EVENT_HALL.clave()), any(UnleashContext.class), eq(true));
  }
}
