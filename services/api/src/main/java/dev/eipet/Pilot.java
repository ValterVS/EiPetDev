package dev.eipet;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.Map;

record Pilot(
        String name,
        String textModel,
        String audioModel,
        long limit,
        long inputRate,
        long outputRate,
        long minuteRate,
        String effort,
        long evaluationCap,
        long transcriptionCap,
        int inputLimit,
        int outputLimit,
        int simpleLimit) {
    static final int MAX_OUTPUT = 2400;
    static final int INPUT_BOUND = 10000;

    static Pilot from(Map<String, String> env) {
        String name = env.getOrDefault("EIPET_PROVIDER", "simulated");
        if (name.equals("simulated"))
            return new Pilot(
                    name,
                    "idea-v2",
                    "sample-pt",
                    0,
                    0,
                    0,
                    0,
                    "default",
                    0,
                    0,
                    INPUT_BOUND,
                    MAX_OUTPUT,
                    MAX_OUTPUT);
        String text = env.getOrDefault("EIPET_TEXT_MODEL", "gpt-6.1-terra");
        String audio = env.getOrDefault("EIPET_AUDIO_MODEL", "gpt-transcribe");
        String effort = env.getOrDefault("EIPET_REASONING", "default");
        if (!name.equals("openai")
                || env.containsKey("EIPET_TEST")
                || !"true".equals(env.get("EIPET_ALLOW_PAID"))
                || env.getOrDefault("OPENAI_API_KEY", "").isBlank()
                || !text.equals("gpt-6.1-terra")
                || !audio.equals("gpt-transcribe")
                || !java.util.Set.of("default", "low", "medium", "adaptive").contains(effort))
            throw new IllegalStateException(
                    "Seleção, permissão, credencial ou modelo incompatível.");
        int output = (int) rate(env, "EIPET_OUTPUT_TOKENS", 1200, MAX_OUTPUT);
        return new Pilot(
                name,
                text,
                audio,
                rate(env, "EIPET_LIMIT_MICRO_USD", 1, 1000000),
                rate(env, "EIPET_INPUT_USD_M", 1, 10000),
                rate(env, "EIPET_OUTPUT_USD_M", 5, 10000),
                rate(env, "EIPET_MINUTE_MICRO_USD", 4500, 10000000),
                effort,
                rate(env, "EIPET_EVALUATION_CAP", 1, 22000),
                rate(env, "EIPET_TRANSCRIPTION_CAP", 1, 4500),
                (int) rate(env, "EIPET_INPUT_TOKENS", 1, INPUT_BOUND),
                output,
                (int) rate(env, "EIPET_SIMPLE_OUTPUT_TOKENS", 1200, output));
    }

    private static long rate(Map<String, String> env, String key, long min, long max) {
        try {
            long value = Long.parseLong(env.get(key));
            if (value >= min && value <= max) return value;
        } catch (NumberFormatException ignored) {
        }
        throw new IllegalStateException("Confira o limite ou tarifa em " + key);
    }

    // Somente perguntas curtas de esclarecimento em uma conversa já iniciada.
    boolean simple(Context context) {
        if (context == null || context.memory() == null) return false;
        String question = context.message().strip().toLowerCase(java.util.Locale.ROOT);
        return question.length() <= 90
                && question.matches(
                        "(qual (é )?o próximo passo|por onde começar|o que significa [^?]+|pode"
                            + " resumir)[?]")
                && !question.matches(".*(alternativ|aprofund|compar|detalh| e ).*");
    }

    int output(Context context) {
        return simple(context) ? simpleLimit : outputLimit;
    }

    String reasoning(Context context) {
        return effort.equals("adaptive") ? (simple(context) ? "low" : "medium") : effort;
    }

    long reserve(boolean audio) {
        return reserve(audio, null);
    }

    long reserve(boolean audio, Context context) {
        return audio ? minuteRate : inputRate * inputLimit + outputRate * output(context);
    }

    long estimate(boolean audio, Answer<?> answer) {
        return estimate(audio, answer, reserve(audio));
    }

    long estimate(boolean audio, Answer<?> answer, long reserved) {
        if (audio
                || answer.inputTokens() == null
                || answer.outputTokens() == null
                || answer.inputTokens() == 0
                || answer.outputTokens() == 0) return reserved;
        return inputRate * answer.inputTokens() + outputRate * answer.outputTokens();
    }
}

@Configuration
class Providers {
    @Bean
    Pilot pilot() {
        return Pilot.from(System.getenv());
    }

    @Bean
    Provider provider(Pilot pilot, com.fasterxml.jackson.databind.ObjectMapper mapper)
            throws java.io.IOException {
        if (pilot.name().equals("simulated")) return new Simulated();
        return new OpenAi(
                pilot,
                mapper,
                "https://api.openai.com/v1",
                System.getenv("OPENAI_API_KEY"),
                java.time.Duration.ofSeconds(25));
    }
}
