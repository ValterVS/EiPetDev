package dev.eipet;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

@Configuration
class LabAccess implements WebMvcConfigurer, HandlerInterceptor {
    private final Pilot pilot;

    LabAccess(Pilot pilot) {
        this.pilot = pilot;
    }

    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this);
    }

    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        String auth = req.getHeader("Authorization");
        if (!"127.0.0.1".equals(req.getRemoteAddr())
                && !"0:0:0:0:0:0:0:1".equals(req.getRemoteAddr())
                && !"::1".equals(req.getRemoteAddr()))
            throw new Problem(403, "LOCAL_ONLY", "Acesso restrito ao loopback.");
        if (handler instanceof HandlerMethod method
                && DeviceLab.class.isAssignableFrom(method.getBeanType())) {
            String token = System.getenv("EIPET_DEVICE_TOKEN");
            if (!"true".equals(System.getenv("EIPET_TEST"))
                    || !"simulated".equals(pilot.name())
                    || token == null
                    || token.length() < 32
                    || req.getHeader("Origin") != null)
                throw new Problem(403, "DEVICE_DISABLED", "Laboratório indisponível.");
            if (auth == null
                    || !MessageDigest.isEqual(
                            auth.getBytes(StandardCharsets.UTF_8),
                            ("Bearer " + token).getBytes(StandardCharsets.UTF_8)))
                throw new Problem(401, "DEVICE_AUTH", "Credencial recusada.");
        } else if (auth != null) throw new Problem(403, "SCOPE", "Credencial sem acesso à rota.");
        return true;
    }
}

@RestController
@RequestMapping("/api/device/v1")
@ConditionalOnProperty(name = "EIPET_TEST", havingValue = "true")
class DeviceLab {
    private final Operations operations;
    private final Ideas ideas;
    private final Ledger ledger;
    private final PetController pet;
    // Um emulador por processo. Somente os identificadores que ele mesmo criou.
    private final Map<UUID, Cursor> cursors = new LinkedHashMap<>();

    record Cursor(UUID ideaId, int version, Session session) {}

    record Input(String text, String source, UUID handle) {}

    DeviceLab(Operations operations, Ideas ideas, Ledger ledger, PetController pet) {
        this.operations = operations;
        this.ideas = ideas;
        this.ledger = ledger;
        this.pet = pet;
    }

    @GetMapping("/hello")
    Map<String, Object> hello() {
        ledger.enabled();
        return Map.of(
                "device",
                "native-s3",
                "provider",
                "simulated",
                "version",
                1,
                "audio",
                "pcm16le",
                "speechAudio",
                false);
    }

    private UUID operation(UUID id) {
        return UUID.nameUUIDFromBytes(("device-lab:" + id).getBytes(StandardCharsets.UTF_8));
    }

    @GetMapping("/profile")
    PetController.Profile profile() {
        return pet.get();
    }

    @PostMapping(value = "/audio", consumes = "application/octet-stream")
    Map<String, Object> audio(@RequestHeader("Idempotency-Key") UUID id, InputStream stream) {
        var answer =
                operations.run(operation(id), "simulated", null, null, () -> Audio.pcm(stream));
        return Map.of("text", answer.value());
    }

    @PostMapping("/turns")
    synchronized Map<String, Object> turn(
            @RequestHeader("Idempotency-Key") UUID id, @RequestBody Input input) {
        UUID key = input.handle();
        Cursor cursor = key == null ? new Cursor(null, 0, null) : cursors.get(key);
        if (cursor == null)
            throw new Problem(404, "HANDLE", "Conversa não disponível neste dispositivo.");
        Turn turn;
        try {
            turn =
                    new Turn(
                            input.text(),
                            input.source(),
                            cursor.ideaId(),
                            cursor.version(),
                            cursor.session() != null,
                            cursor.session());
        } catch (Problem | NullPointerException e) {
            throw new Problem(400, "INPUT", "Confira texto e origem.");
        }
        var result = operations.turn(operation(id), "simulated", turn, ideas.prepare(turn));
        var idea = result.idea();
        var analysis = result.item().analysis();
        if (key == null) key = UUID.randomUUID();
        Session session = null;
        if (idea.id() == null) {
            var recent = new ArrayList<Recent>();
            if (cursor.session() != null) recent.addAll(cursor.session().recent());
            recent.add(
                    new Recent(
                            Context.clip(turn.text(), 240), Context.clip(analysis.speech(), 240)));
            if (recent.size() > 3) recent.removeFirst();
            session = new Session(idea.original(), idea.memory(), recent);
        }
        cursors.put(key, new Cursor(idea.id(), idea.version(), session));
        if (cursors.size() > 16) cursors.remove(cursors.keySet().iterator().next());
        return Map.of(
                "handle",
                key,
                "speech",
                analysis.speech(),
                "emotion",
                analysis.emotion(),
                "reaction",
                analysis.reaction(),
                "provider",
                result.item().metrics().provider(),
                "temporary",
                session != null,
                "turns",
                idea.turns());
    }

    @DeleteMapping("/operations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancel(@PathVariable UUID id) {
        operations.cancel(operation(id));
    }
}
