package com.mapit.config;

import java.util.List;

import jakarta.servlet.DispatcherType;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.mapit.identity.domain.UserRole;
import com.mapit.identity.infrastructure.JwtAuthenticationFilter;
import com.mapit.shared.http.ApiPaths;

/**
 * Configuración base de seguridad.
 *
 * <p>Esto es <strong>andamiaje</strong>: define qué está abierto y qué no, y deja el resto
 * denegado por defecto. CU-23 añade la autenticación JWT mediante un filtro de
 * {@code identity-infrastructure}; la autorización detallada por rol corresponde a CU-24.
 *
 * <p>Vive en {@code bootstrap} porque es configuración transversal de la aplicación, no
 * lógica de ningún módulo de negocio.
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    /** Rutas públicas del andamiaje. Se irán acotando conforme lleguen los casos de uso. */
    private static final String[] RUTAS_PUBLICAS = {
        // Despacho interno de errores de Spring MVC. Sin esta ruta, un 400 de
        // validación hace forward a /error, vuelve a pasar por este filtro y
        // sale como 403 con el cuerpo vacío.
        "/error",
        "/actuator/health/**",
        "/actuator/info",
        "/v3/api-docs/**",
        "/swagger-ui/**",
        "/swagger-ui.html",
        // El handshake WebSocket no puede transportar el Bearer de forma portable; la identidad
        // se autentica inmediatamente en el frame STOMP CONNECT por RealtimeStompInterceptor.
        "/ws",
        "/ws/**",
        // Superficie pública de reservas (CU-15, CU-16): el cliente final es anónimo.
        ApiPaths.HEALTH,
        ApiPaths.PUBLIC,
        // El login y la activación del primer ADMIN son públicos por definición
        // (la activación no recibe contraseña temporal ni JWT; solo el token del
        // enlace, que ya es un secreto en sí mismo).
        ApiPaths.AUTH_ACTIVATE,
        // CRUD temporal que conserva acceso público para validar el stack.
        ApiPaths.DEMO_ITEMS,
        // CU-04. TEMPORAL: la autorización por rol llega en CU-23/CU-24. Hasta
        // entonces el tenant lo resuelve el servidor con DemoTenantContext.
        ApiPaths.ESTABLISHMENTS,
        // CU-05 / MAP-67 / MAP-68. Configuración de Pisos y Sectores
        "/api/v1/floors/**",
        "/api/v1/sectors/**",
        "/v1/floors/**",
        "/v1/sectors/**",
    };

    @Bean
    SecurityFilterChain filterChain(
            HttpSecurity http,
            JwtAuthenticationFilter jwtAuthenticationFilter,
            // Se cualifica por NOMBRE a propósito: Spring MVC registra su propio
            // `mvcHandlerMappingIntrospector`, que también implementa
            // CorsConfigurationSource, y la inyección por tipo queda ambigua.
            @Qualifier("corsConfigurationSource") CorsConfigurationSource cors)
            throws Exception {
        return http
                // La API es sin estado y se autentica con JWT (no con cookies de sesión),
                // así que CSRF no aplica: no hay cookie que un tercero pueda reutilizar.
                .csrf(csrf -> csrf.disable())
                .cors(c -> c.configurationSource(cors))
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .authorizeHttpRequests(auth -> auth
                        // Conserva el status real de validación/404 durante el despacho de error.
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/platform/admin-recoveries")
                        .hasRole(UserRole.SUPER_ADMIN.name())
                        .requestMatchers(HttpMethod.POST, ApiPaths.AUTH_GLOBAL_LOGIN)
                        .permitAll()
                        .requestMatchers(HttpMethod.PUT, "/api/v1/sectors/*/layout",
                            "/api/v1/floors/*/layout", "/api/v1/establishments/*/floors/order")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.MANAGER.name())
                        .requestMatchers(HttpMethod.POST, "/api/v1/floors/*/sectors:duplicate")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.MANAGER.name())
                        .requestMatchers(HttpMethod.POST, "/api/v1/establishments/*/floors",
                            "/api/v1/floors/*/sectors")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.MANAGER.name())
                        .requestMatchers(HttpMethod.PUT, "/api/v1/floors/*", "/api/v1/sectors/*")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.MANAGER.name())
                        .requestMatchers(HttpMethod.DELETE, "/api/v1/floors/*", "/api/v1/sectors/*")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.MANAGER.name())
                        .requestMatchers(HttpMethod.GET, "/api/v1/establishments/*/floors",
                            "/api/v1/floors/*", "/api/v1/floors/*/sectors",
                            "/api/v1/floors/*/layout", "/api/v1/sectors/*")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.MANAGER.name(), UserRole.STAFF.name())
                        // HU-7.07: configuración global, solo SUPER_ADMIN.
                        .requestMatchers("/api/v1/platform/settings", "/api/v1/platform/settings/**")
                        .hasRole(UserRole.SUPER_ADMIN.name())
                        // HU-7.08: agregados de la plataforma, solo SUPER_ADMIN.
                        .requestMatchers("/api/v1/platform/observability", "/api/v1/platform/observability/**")
                        .hasRole(UserRole.SUPER_ADMIN.name())
                        .requestMatchers("/api/v1/sectors/*/elements", "/api/v1/sectors/*/elements/*",
                            "/v1/sectors/*/elements", "/v1/sectors/*/elements/*")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.MANAGER.name())
                        .requestMatchers("/api/v1/payment-methods", "/api/v1/payment-methods/**")
                        .hasRole(UserRole.ADMIN.name())
                        .requestMatchers("/api/v1/payments/*/verify")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.MANAGER.name())
                        .requestMatchers(HttpMethod.GET, "/api/v1/payments")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.MANAGER.name())
                        .requestMatchers("/api/v1/establishments/*/staff-access", "/api/v1/establishments/*/staff-access/**")
                        .hasRole(UserRole.ADMIN.name())
                        .requestMatchers(HttpMethod.GET, "/api/v1/establishments/accessible")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.STAFF.name(), UserRole.MANAGER.name())
                        .requestMatchers(HttpMethod.POST, "/api/v1/establishments")
                        .hasRole(UserRole.ADMIN.name())
                        .requestMatchers("/api/v1/establishments/*/check-ins", "/api/v1/establishments/*/check-ins/**")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.MANAGER.name(), UserRole.STAFF.name())
                        // MAP-124: la ruta vive debajo de /sectors/**, que aún conserva
                        // acceso público temporal para HU-2.03. Esta regla específica debe
                        // evaluarse antes y exige los roles definidos por HU-3.01.
                        .requestMatchers(
                                HttpMethod.PATCH,
                                "/api/v1/sectors/*/elements/*/state")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.STAFF.name())
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/v1/sectors/*/elements/*/state-history")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.STAFF.name())
                        // CU-11: solo el staff operativo del tenant registra o busca clientes.
                        .requestMatchers("/api/v1/people", "/api/v1/people/**")
                        .hasAnyRole(
                                UserRole.ADMIN.name(),
                                UserRole.MANAGER.name(),
                                UserRole.STAFF.name())
                        // CU-12: debe evaluarse antes del acceso público temporal del CRUD
                        // de establecimientos, porque comparte ese prefijo de ruta.
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/v1/establishments/*/reservations")
                        .hasAnyRole(
                                UserRole.ADMIN.name(),
                                UserRole.MANAGER.name(),
                                UserRole.STAFF.name())
                        .requestMatchers(HttpMethod.GET, "/api/v1/establishments/*/reservations")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.MANAGER.name(), UserRole.STAFF.name())
                        .requestMatchers("/api/v1/establishments/*/reservations/*", "/api/v1/establishments/*/reservations/*/actions")
                        .hasAnyRole(UserRole.ADMIN.name(), UserRole.MANAGER.name(), UserRole.STAFF.name())
                        // HU-5.03: la bitácora contiene trazabilidad interna del tenant y
                        // su consulta corresponde exclusivamente al administrador.
                        .requestMatchers(HttpMethod.GET, ApiPaths.AUDIT_LOGS)
                        .hasRole(UserRole.ADMIN.name())
                        // T05: administración de cuentas, nunca rutas públicas ni rol de plataforma.
                        .requestMatchers("/api/v1/users", "/api/v1/users/**", "/api/v1/user-invitations/**")
                        .hasRole(UserRole.ADMIN.name())
                        // HU-1.04: STAFF no puede enumerar reservas del tenant hasta
                        // que MAP-260 aporte lectura por establecimiento independiente.
                        .requestMatchers(HttpMethod.GET, "/api/v1/reservations")
                        .hasAnyRole(
                                UserRole.ADMIN.name(),
                                UserRole.MANAGER.name())
                        // MAP-229: política monetaria por establecimiento, solo ADMIN.
                        .requestMatchers("/api/v1/establishments/*/payment-policy", "/api/v1/establishments/*/payment-policy/**", "/api/v1/establishments/*/payment-readiness")
                        .hasRole(UserRole.ADMIN.name())
                        .requestMatchers(RUTAS_PUBLICAS).permitAll()
                        .requestMatchers("/api/v1/business-applications", "/api/v1/business-applications/**")
                        .hasRole(UserRole.SUPER_ADMIN.name())
                        // Administración de tenants (CU-01/CU-03): operación exclusiva
                        // del SUPER_ADMIN de plataforma. Cualquier otro rol autenticado
                        // recibe 403; sin JWT recibe 401 por el entry point.
                        .requestMatchers(ApiPaths.TENANTS, ApiPaths.TENANTS_ALL)
                        .hasRole(UserRole.SUPER_ADMIN.name())
                        // Todo lo demás requiere autenticación: se deniega por defecto,
                        // que es la postura correcta. Abrir es una decisión explícita.
                        .anyRequest().authenticated())
                .addFilterBefore(jwtAuthenticationFilter, AnonymousAuthenticationFilter.class)
                .httpBasic(basic -> basic.disable())
                .formLogin(form -> form.disable())
                .build();
    }

    /**
     * CORS de la API REST y del handshake {@code /ws}.
     *
     * <p>Se usan <em>patrones</em> de origen (no orígenes literales) para admitir los previews
     * de Vercel, cuyo host cambia en cada despliegue o rama
     * ({@code https://mi-app-*-mi-equipo.vercel.app}); el patrón debe incluir el sufijo del
     * equipo, porque cualquiera puede publicar bajo {@code *.vercel.app}. Un origen sin
     * {@code *} sigue coincidiendo solo consigo mismo: en producción lista orígenes exactos.
     * El comodín total {@code *} se rechaza al arrancar (ver {@link CorsOriginPatterns}).
     */
    @Bean
    CorsConfigurationSource corsConfigurationSource(
            @Value("${mapit.cors.allowed-origins}") List<String> origenesPermitidos) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(CorsOriginPatterns.from(origenesPermitidos));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setExposedHeaders(List.of("X-Request-ID"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        source.registerCorsConfiguration("/ws/**", config);
        return source;
    }

    /** BCrypt para las contraseñas del staff (RNF09). */
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
