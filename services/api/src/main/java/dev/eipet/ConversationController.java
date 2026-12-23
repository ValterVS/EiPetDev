package dev.eipet;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v3")
class ConversationController {
    private final Operations operations;
    private final Ideas ideas;
    private final Ledger ledger;

    ConversationController(Operations operations, Ideas ideas, Ledger ledger) {
        this.operations = operations;
        this.ideas = ideas;
        this.ledger = ledger;
    }

    @PostMapping("/turns")
    TurnResult turn(
            @RequestHeader("Idempotency-Key") UUID id,
            @RequestHeader("X-Provider") String provider,
            @RequestBody Turn input) {
        return operations.turn(id, provider, input, ideas.prepare(input));
    }

    @GetMapping("/ideas")
    List<Idea> ideas(
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "") String stage,
            @RequestParam(defaultValue = "0") int page) {
        return ideas.list(q, stage, page);
    }

    @GetMapping("/ideas/{id}")
    ThreadView view(@PathVariable UUID id) {
        return ideas.view(id);
    }

    record Edit(String title, String stage, int version) {}

    @PutMapping("/ideas/{id}")
    Idea edit(@PathVariable UUID id, @RequestBody Edit edit) {
        return ideas.edit(id, edit.title(), edit.stage(), edit.version());
    }

    @DeleteMapping("/ideas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID id, @RequestParam int version, @RequestParam String confirm) {
        if (!"DELETE".equals(confirm)) throw new Problem(400, "CONFIRM", "Confirme a exclusão.");
        ideas.delete(id, version);
        operations.cancelIdea(id);
    }

    @GetMapping("/accounting")
    Map<String, Object> accounting(@RequestParam(defaultValue = "0") int page) {
        return ledger.accounting(page);
    }
}
