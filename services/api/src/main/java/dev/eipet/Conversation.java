package dev.eipet;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

record Idea(
        UUID id,
        String title,
        String original,
        Memory memory,
        String stage,
        int version,
        int turns,
        Instant createdAt,
        Instant updatedAt) {
    void check(int expected) {
        if (version != expected)
            throw new Problem(409, "STALE", "Ideia alterada. Reabra a conversa antes de enviar.");
    }
}

record Memory(
        String goal,
        String audience,
        String problem,
        String solution,
        String differences,
        String risks,
        String hypotheses,
        String decisions,
        String pending,
        String next) {
    Memory {
        for (String field :
                java.util.Arrays.asList(
                        goal,
                        audience,
                        problem,
                        solution,
                        differences,
                        risks,
                        hypotheses,
                        pending,
                        next)) check(field, 240);
        check(decisions, 480);
    }

    private static void check(String value, int max) {
        if (value == null || value.codePointCount(0, value.length()) > max || value.indexOf(0) >= 0)
            throw Problem.invalid();
    }

    static Memory seed(String original, Analysis a) {
        return new Memory(
                Context.clip(original, 240),
                "",
                "",
                Context.clip(a.summary(), 240),
                "",
                a.risks().getFirst(),
                a.hypotheses().getFirst(),
                "",
                a.question() == null ? "" : a.question(),
                a.nextAction());
    }
}

record Recent(String user, String assistant) {
    Recent {
        Analysis.check(user, 240);
        Analysis.check(assistant, 240);
    }
}

record Context(String original, Memory memory, List<Recent> recent, String message) {
    static String clip(String text, int size) {
        return text.substring(
                0,
                text.offsetByCodePoints(0, Math.min(size, text.codePointCount(0, text.length()))));
    }

    Context shorter() {
        if (recent.isEmpty())
            throw new Problem(413, "CONTEXT_LIMIT", "Contexto grande demais. Encurte a mensagem.");
        return new Context(original, memory, recent.subList(1, recent.size()), message);
    }
}

record Conversation(Analysis analysis, Memory memory) {
    Conversation {
        if (analysis == null
                || memory == null
                || memory.goal().isBlank()
                || memory.next().isBlank()) throw Problem.invalid();
    }
}
