package com.ecosaathi.security;

import com.ecosaathi.domain.Role;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtBuilder;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;
import javax.crypto.SecretKey;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/** Creates and checks signed login tokens (JWT, HMAC-SHA). Nothing is stored on the server. */
@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);

    private final SecretKey key;
    private final Duration lifetime;

    public JwtService(@Value("${app.jwt.secret:}") String secret, @Value("${app.jwt.hours:8}") long hours) {
        byte[] bytes;
        if (secret == null || secret.isBlank()) {
            bytes = new byte[48];
            new SecureRandom().nextBytes(bytes);
            log.warn("JWT_SECRET is not set: using a random secret. Everyone is signed out whenever the server restarts.");
        } else {
            bytes = secret.getBytes(StandardCharsets.UTF_8);
            if (bytes.length < 32) {
                throw new IllegalStateException("JWT_SECRET must be at least 32 characters long");
            }
        }
        this.key = Keys.hmacShaKeyFor(bytes);
        this.lifetime = Duration.ofHours(Math.max(1, hours));
    }

    public String issue(AuthUser user) {
        Instant now = Instant.now();
        JwtBuilder builder = Jwts.builder()
                .subject(String.valueOf(user.id()))
                .claim("name", user.name())
                .claim("role", user.role().name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(lifetime)));
        if (user.email() != null) {
            builder.claim("email", user.email());
        }
        if (user.phone() != null) {
            builder.claim("phone", user.phone());
        }
        if (user.departmentId() != null) {
            builder.claim("dept", user.departmentId());
        }
        return builder.signWith(key).compact();
    }

    /** Returns the user inside a valid, unexpired token, or empty for anything else. */
    public Optional<AuthUser> parse(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        try {
            Claims c = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
            Number dept = c.get("dept", Number.class);
            return Optional.of(new AuthUser(
                    Long.valueOf(c.getSubject()),
                    c.get("name", String.class),
                    c.get("email", String.class),
                    c.get("phone", String.class),
                    Role.valueOf(c.get("role", String.class)),
                    dept == null ? null : dept.longValue()));
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}
