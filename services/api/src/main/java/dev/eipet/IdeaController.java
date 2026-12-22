package dev.eipet;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.io.InputStream;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v2")
class IdeaController {
    private final Operations operations;
    private final Ledger ledger;
    private final Pilot pilot;

    IdeaController(Operations operations, Ledger ledger, Pilot pilot) {
        this.operations = operations;
        this.ledger = ledger;
        this.pilot = pilot;
    }

    record Idea(
            @NotBlank @Pattern(regexp = "(?s).{1,1000}") String text,
            @NotNull @Pattern(regexp = "text|voice") String source) {}

    record Settings(@NotNull Boolean historyEnabled) {}

    @GetMapping("/ready")
    Map<String, String> ready() {
        ledger.enabled();
        return Map.of("status", "UP");
    }

    @GetMapping("/capabilities")
    Map<String, Object> capabilities() {
        return Map.of(
                "provider",
                pilot.name(),
                "evaluation",
                pilot.textModel(),
                "transcription",
                pilot.audioModel(),
                "serverSpeech",
                false,
                "external",
                pilot.name().equals("openai"),
                "evaluationReserve",
                pilot.reserve(false),
                "transcriptionReserve",
                pilot.reserve(true));
    }

    @GetMapping("/usage")
    Usage usage() {
        return ledger.usage();
    }

    @PostMapping("/evaluations")
    Operations.Result evaluate(
            @RequestHeader("Idempotency-Key") UUID id,
            @RequestHeader("X-Provider") String provider,
            @Valid @RequestBody Idea idea) {
        return operations.run(id, provider, idea.text(), idea.source(), null);
    }

    @PostMapping(
            value = "/transcriptions",
            consumes = {"audio/webm", "audio/mp4"})
    Operations.Result transcribe(
            @RequestHeader("Idempotency-Key") UUID id,
            @RequestHeader("X-Provider") String provider,
            InputStream input,
            HttpServletRequest request) {
        String mime = request.getContentType().split(";")[0].trim();
        return operations.run(id, provider, null, null, () -> Audio.decode(input, mime));
    }

    @DeleteMapping("/operations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancel(@PathVariable UUID id) {
        operations.cancel(id);
    }

    @GetMapping("/settings")
    Settings settings() {
        return new Settings(ledger.enabled());
    }

    @PutMapping("/settings")
    Settings configure(@Valid @RequestBody Settings settings) {
        ledger.configure(settings.historyEnabled());
        return settings;
    }

    @GetMapping("/history")
    List<Item> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "5") int size) {
        return ledger.list(page, size);
    }

    @GetMapping("/history/{id}")
    Item detail(@PathVariable UUID id) {
        return ledger.detail(id);
    }

    @DeleteMapping("/history/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@PathVariable UUID id) {
        ledger.remove(id);
    }

    @DeleteMapping("/history")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void clear(@RequestParam String confirm) {
        if (!"DELETE".equals(confirm)) throw new Problem(400, "CONFIRM", "Confirme a exclusão.");
        ledger.clear();
    }
}
