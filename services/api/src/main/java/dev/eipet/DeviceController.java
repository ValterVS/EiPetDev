package dev.eipet;

import java.util.Locale;
import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class DeviceController {
    // Um ponto de código por caractere, inclusive emojis, como em JSON Schema.
    record Interaction(@NotBlank @Pattern(regexp = "(?s).{1,280}") String text) {}
    record Reply(String title, String speech, String emotion, String reaction, String nextState) {}

    @GetMapping("/api/health")
    Map<String, String> health() {
        return Map.of("status", "UP");
    }

    @PostMapping("/api/v1/interactions")
    Reply interact(@Valid @RequestBody Interaction input) {
        if (input.text().toLowerCase(Locale.ROOT).contains("ideia")) {
            return new Reply("Uma ideia!", "Gostei da ideia! Que tal testar uma versão pequena hoje?",
                    "curious", "sparkle", "idle");
        }
        return new Reply("Olá!", "Estou aqui! O que vamos explorar juntos?",
                "happy", "bounce", "idle");
    }
}
