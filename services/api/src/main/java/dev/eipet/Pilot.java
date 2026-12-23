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
        boolean medium) {
    static final int MAX_OUTPUT = 2400;
    static final int INPUT_BOUND = 10000;

    static Pilot from(Map<String, String> env) {
        String name = env.getOrDefault("EIPET_PROVIDER", "simulated");
        if (name.equals("simulated"))
            return new Pilot(name, "idea-v2", "sample-pt", 0, 0, 0, 0, false);
        String text = env.getOrDefault("EIPET_TEXT_MODEL", "gpt-6.1-terra");
        String audio = env.getOrDefault("EIPET_AUDIO_MODEL", "gpt-transcribe");
        String effort = env.getOrDefault("EIPET_REASONING", "default");
        if (!name.equals("openai")
                || env.containsKey("EIPET_TEST")
                || !"true".equals(env.get("EIPET_ALLOW_PAID"))
                || env.getOrDefault("OPENAI_API_KEY", "").isBlank()
                || !text.equals("gpt-6.1-terra")
                || !audio.equals("gpt-transcribe")
                || !(effort.equals("default") || effort.equals("medium")))
            throw new IllegalStateException(
                    "Seleção, permissão, credencial ou modelo incompatível.");
        return new Pilot(
                name,
                text,
                audio,
                rate(env, "EIPET_LIMIT_MICRO_USD", 1, 100000),
                rate(env, "EIPET_INPUT_USD_M", 1, 10000),
                rate(env, "EIPET_OUTPUT_USD_M", 5, 10000),
                rate(env, "EIPET_MINUTE_MICRO_USD", 4500, 10000000),
                effort.equals("medium"));
    }

    private static long rate(Map<String, String> env, String key, long min, long max) {
        try {
            long value = Long.parseLong(env.get(key));
            if (value >= min && value <= max) return value;
        } catch (NumberFormatException ignored) {
        }
        throw new IllegalStateException("Confira o limite ou tarifa em " + key);
    }

    long reserve(boolean audio) {
        return audio ? minuteRate : inputRate * INPUT_BOUND + outputRate * MAX_OUTPUT;
    }

    long estimate(boolean audio, Answer<?> answer) {
        if (audio
                || answer.inputTokens() == null
                || answer.outputTokens() == null
                || answer.inputTokens() == 0
                || answer.outputTokens() == 0) return reserve(audio);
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
