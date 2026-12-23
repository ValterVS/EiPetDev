package dev.eipet;

import java.util.List;
import java.util.Set;

interface Evaluator {
    Answer<Analysis> evaluate(String idea);

    Answer<Conversation> converse(Context context);

    default Context prepare(Context context) {
        return context;
    }

    default void checkInput(String input) {}
}

interface Transcriber {
    Answer<String> transcribe(byte[] wav);
}

interface Synthesizer {
    byte[] synthesize(String speech);
}

record Answer<T>(T value, Integer inputTokens, Integer outputTokens, String requestId) {
    Answer(T value, Integer input, Integer output) {
        this(value, input, output, null);
    }

    Answer {
        if (value == null
                || inputTokens != null && inputTokens < 0
                || outputTokens != null && outputTokens < 0) throw Problem.invalid();
    }
}

record Analysis(
        String title,
        String summary,
        String assessment,
        List<String> strengths,
        List<String> risks,
        List<String> hypotheses,
        String nextAction,
        String question,
        String speech,
        String emotion,
        String reaction) {
    Analysis {
        check(title, 48);
        check(summary, 300);
        check(assessment, 500);
        check(nextAction, 240);
        if (question != null) check(question, 180);
        check(speech, 900);
        check(emotion, 12);
        check(reaction, 12);
        if (!Set.of("happy", "curious", "thoughtful").contains(emotion)
                || !Set.of("sparkle", "bounce", "nod").contains(reaction)) throw Problem.invalid();
        for (var group : java.util.Arrays.asList(strengths, risks, hypotheses)) {
            if (group == null || group.isEmpty() || group.size() > 3) throw Problem.invalid();
            group.forEach(point -> check(point, 180));
        }
    }

    Analysis legacy() {
        return new Analysis(
                title,
                summary,
                assessment,
                strengths,
                risks,
                hypotheses,
                nextAction,
                question,
                Context.clip(speech, 220),
                emotion,
                reaction);
    }

    static void check(String value, int limit) {
        if (value == null
                || value.isBlank()
                || value.indexOf(0) >= 0
                || value.codePointCount(0, value.length()) > limit) throw Problem.invalid();
    }
}

interface Provider extends Evaluator, Transcriber {
    default Synthesizer synthesis() {
        throw new Problem(501, "UNSUPPORTED", "Este provedor não oferece síntese no servidor.");
    }
}

class Simulated implements Provider {
    public Answer<Analysis> evaluate(String idea) {
        boolean concise = idea.length() < 45;
        String excerpt =
                idea.substring(
                        0,
                        idea.offsetByCodePoints(
                                0, Math.min(140, idea.codePointCount(0, idea.length()))));
        boolean reminder =
                idea.toLowerCase(java.util.Locale.ROOT)
                        .matches("(?s).*(lembr|alarme|avis|rotina).*");
        return new Answer<>(
                new Analysis(
                        reminder ? "Um lembrete útil?" : "Teste da proposta",
                        "Proposta recebida: " + excerpt,
                        concise
                                ? "A descrição é curta. Falta demonstrar em qual situação a"
                                        + " proposta faz diferença."
                                : "Antes de construir a solução, compare a experiência proposta com"
                                        + " o que a pessoa faz hoje.",
                        List.of(
                                reminder
                                        ? "O momento do aviso pode ser testado manualmente."
                                        : "A proposta pode ser explorada com uma demonstração"
                                                + " simples."),
                        List.of(
                                reminder
                                        ? "Alertas frequentes podem virar distração."
                                        : "A nova rotina pode exigir mais esforço que a alternativa"
                                                + " atual."),
                        List.of(
                                "Hipótese: o problema se repete e a pessoa voltaria a usar a"
                                        + " solução."),
                        reminder
                                ? "Simule um aviso no horário escolhido por uma pessoa e observe se"
                                        + " ela age."
                                : "Mostre um esboço a uma pessoa e peça que tente resolver uma"
                                        + " tarefa sem instruções.",
                        "Quando esse problema aconteceu pela última vez?",
                        reminder
                                ? "Teste um aviso manual. Ele ajudou ou interrompeu a pessoa?"
                                : "Antes de construir, teste um esboço. Quando o problema aconteceu"
                                        + " pela última vez?",
                        concise ? "curious" : "thoughtful",
                        concise ? "sparkle" : "nod"),
                null,
                null);
    }

    public Answer<Conversation> converse(Context context) {
        return new Answer<>(
                SimulatedConversation.respond(context, evaluate(context.original()).value()),
                null,
                null);
    }

    public Answer<String> transcribe(byte[] wav) {
        return new Answer<>("Um assistente para lembrar de regar minhas plantas.", null, null);
    }
}
