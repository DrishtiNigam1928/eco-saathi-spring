package com.ecosaathi.config;

import com.ecosaathi.security.JwtAuthFilter;
import com.ecosaathi.security.JwtService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Who may call what. Public: reading complaints, the department list, statistics, and signing in.
 * Citizens: report, edit and delete their own complaints. Department admins and the super admin: move complaints
 * through the workflow. Only the super admin manages departments and admins.
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(@Value("${app.cors.allowed-origins}") String origins) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(Arrays.stream(origins.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList());
        config.setAllowedMethods(List.of("GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept"));
        config.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JwtService jwt, ObjectMapper mapper,
                                                   @Qualifier("corsConfigurationSource") CorsConfigurationSource cors)
            throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable) // stateless API: no cookies, so no CSRF
                .cors(c -> c.configurationSource(cors))
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .dispatcherTypeMatchers(DispatcherType.ERROR, DispatcherType.FORWARD).permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/api/health", "/api/ai/status").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
                        .requestMatchers(HttpMethod.GET, "/uploads/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/departments", "/api/issues", "/api/issues/*",
                                "/api/analytics/overview", "/api/citizens/lookup").permitAll()
                        .requestMatchers(HttpMethod.POST, "/report", "/uploadVoice", "/api/ai/analyze").hasRole("CITIZEN")
                        .requestMatchers(HttpMethod.PATCH, "/api/issues/*/citizen-edit").hasRole("CITIZEN")
                        .requestMatchers(HttpMethod.DELETE, "/api/issues/*/citizen-delete").hasRole("CITIZEN")
                        .requestMatchers(HttpMethod.PATCH, "/api/issues/*/status").hasAnyRole("DEPT_ADMIN", "SUPERADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/ai/verify-resolution").hasAnyRole("DEPT_ADMIN", "SUPERADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/departments").hasRole("SUPERADMIN")
                        .requestMatchers("/api/admin/**").hasRole("SUPERADMIN")
                        .requestMatchers("/api/notifications", "/api/notifications/**").authenticated()
                        .anyRequest().denyAll())
                .exceptionHandling(e -> e
                        .authenticationEntryPoint((req, res, ex) -> writeError(mapper, res, 401, "Please sign in."))
                        .accessDeniedHandler((req, res, ex) ->
                                writeError(mapper, res, 403, "Your account is not allowed to do this.")))
                .addFilterBefore(new JwtAuthFilter(jwt), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    private static void writeError(ObjectMapper mapper, HttpServletResponse res, int status, String message)
            throws IOException {
        res.setStatus(status);
        res.setContentType(MediaType.APPLICATION_JSON_VALUE);
        res.setCharacterEncoding("UTF-8");
        mapper.writeValue(res.getWriter(), Map.of("success", false, "message", message));
    }
}