package dev.eipet;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;

import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.net.InetSocketAddress;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

class ProviderTest {
    private final ObjectMapper mapper = new ObjectMapper();
    private final Pilot pilot =
            new Pilot(
                    "openai",
                    "gpt-6.1-terra",
                    "gpt-transcribe",
                    100000,
                    1,
                    5,
                    12000,
                    "medium",
                    22000,
                    12000,
                    10000,
                    2400,
                    1800);
    private final AtomicInteger calls = new AtomicInteger();
    private HttpServer server;
    private volatile String request;
    private volatile String path;
    private int status = 200;
    private final java.util.concurrent.CountDownLatch release =
            new java.util.concurrent.CountDownLatch(1);
    private volatile boolean hold;
    private String response = "{}";

    @org.junit.jupiter.params.ParameterizedTest
    @org.junit.jupiter.params.provider.CsvSource({
        "401,invalid_api_key,CREDENTIAL",
        "403,permission_denied,PERMISSION",
        "404,model_not_found,MODEL",
        "400,invalid_json_schema,CONFIGURATION",
        "429,insufficient_quota,QUOTA",
        "429,rate_limit_exceeded,RATE_LIMIT",
        "500,secret,UPSTREAM"
    })
    void classifies(int http, String code, String category) throws Exception {
        status = http;
        response =
                mapper.writeValueAsString(
                        Map.of(
                                "error",
                                Map.of("message", "private", "type", "error", "code", code)));
        try (var ai = client()) {
            assertThatThrownBy(() -> ai.evaluate("private"))
                    .isInstanceOfSatisfying(
                            Problem.class,
                            e -> {
                                assertThat(e.code).isEqualTo(category);
                                assertThat(e.getMessage()).doesNotContain("private", "secret");
                                assertThat(e.externalStatus).isEqualTo(http);
                                if (code.equals("secret")) assertThat(e.externalCode).isNull();
                            });
            assertThat(calls).hasValue(1);
        }
    }

    @Test
    void oneResponseUpdatesMemoryAndSpeech() throws Exception {
        var c =
                new Context(
                        "Organizar tarefas para programadores",
                        null,
                        java.util.List.of(),
                        "Organizar tarefas para programadores");
        var content = new Simulated().converse(c).value();
        response =
                mapper.writeValueAsString(
                        Map.of(
                                "status",
                                "completed",
                                "output",
                                java.util.List.of(
                                        Map.of(
                                                "type",
                                                "message",
                                                "content",
                                                java.util.List.of(
                                                        Map.of(
                                                                "type",
                                                                "output_text",
                                                                "text",
                                                                mapper.writeValueAsString(
                                                                        content)))))));
        try (var ai = client()) {
            var reply = ai.converse(c);
            assertThat(reply.value()).isEqualTo(content);
            assertThat(content.analysis().speech().length()).isGreaterThan(220);
            assertThat(calls).hasValue(1);
            assertThat(request)
                    .contains("memory", "analysis")
                    .doesNotContain("maxLength", "pattern", "tools");
            response = response.replace("decisions", "unrecognized");
            assertThatThrownBy(() -> ai.converse(c)).isInstanceOf(Problem.class);
        }
    }

    @Test
    void reducesBeforeReserving() throws Exception {
        try (var ai = client()) {
            var memory = Memory.seed("ideia", new Simulated().evaluate("ideia").value());
            String large = "🍎".repeat(240);
            var recent = java.util.Collections.nCopies(3, new Recent(large, large));
            var context = ai.prepare(new Context("original", memory, recent, large.repeat(2)));
            assertThat(context.recent()).hasSizeLessThan(3);
            assertThat(context.memory()).isEqualTo(memory);
            assertThat(context.original()).isEqualTo("original");
            assertThatThrownBy(
                            () ->
                                    ai.prepare(
                                            new Context(
                                                    large.repeat(4),
                                                    memory,
                                                    recent,
                                                    large.repeat(4))))
                    .isInstanceOfSatisfying(
                            Problem.class, e -> assertThat(e.status).isEqualTo(413));
            assertThat(calls).hasValue(0);
            assertThat(pilot.reserve(false)).isEqualTo(22000);
        }
    }

    @BeforeEach
    void listen() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(
                "/",
                exchange -> {
                    calls.incrementAndGet();
                    path = exchange.getRequestURI().getPath();
                    request =
                            new String(
                                    exchange.getRequestBody().readAllBytes(),
                                    java.nio.charset.StandardCharsets.UTF_8);
                    try (exchange) {
                        if (hold) release.await(10, java.util.concurrent.TimeUnit.SECONDS);
                        byte[] bytes = response.getBytes(java.nio.charset.StandardCharsets.UTF_8);
                        exchange.getResponseHeaders().set("Content-Type", "application/json");
                        exchange.sendResponseHeaders(status, bytes.length);
                        exchange.getResponseBody().write(bytes);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                });
        server.start();
    }

    @AfterEach
    void close() {
        server.stop(0);
    }

    private OpenAi client() throws Exception {
        return new OpenAi(
                pilot,
                mapper,
                "http://127.0.0.1:" + server.getAddress().getPort() + "/v1",
                "local-fixture",
                Duration.ofMillis(hold ? 1200 : 10000));
    }

    @Test
    void simulatedByDefault() {
        assertThat(Pilot.from(Map.of()).name()).isEqualTo("simulated");
        var provider = new Simulated();
        assertThat(provider.evaluate("ideia")).isEqualTo(provider.evaluate("ideia"));
        assertThatThrownBy(provider::synthesis).isInstanceOf(Problem.class);
    }

    @Test
    void missingCredentialOrInvalidLimitBlocks() {
        var config =
                new java.util.HashMap<>(
                        Map.of(
                                "EIPET_PROVIDER",
                                "openai",
                                "EIPET_ALLOW_PAID",
                                "true",
                                "EIPET_LIMIT_MICRO_USD",
                                "100000",
                                "EIPET_INPUT_USD_M",
                                "1",
                                "EIPET_OUTPUT_USD_M",
                                "5",
                                "EIPET_MINUTE_MICRO_USD",
                                "12000"));
        assertThatThrownBy(() -> Pilot.from(config)).isInstanceOf(IllegalStateException.class);
        config.putAll(
                Map.of(
                        "EIPET_EVALUATION_CAP",
                        "22000",
                        "EIPET_TRANSCRIPTION_CAP",
                        "4500",
                        "EIPET_INPUT_TOKENS",
                        "10000",
                        "EIPET_OUTPUT_TOKENS",
                        "2400",
                        "EIPET_SIMPLE_OUTPUT_TOKENS",
                        "1800"));
        config.put("OPENAI_API_KEY", "local-fixture");
        assertThat(Pilot.from(config).reserve(false)).isEqualTo(22000);
        config.put("EIPET_LIMIT_MICRO_USD", "1000000");
        assertThat(Pilot.from(config).limit()).isEqualTo(1000000);
        for (String field :
                java.util.List.of(
                        "EIPET_EVALUATION_CAP",
                        "EIPET_TRANSCRIPTION_CAP",
                        "EIPET_INPUT_TOKENS",
                        "EIPET_OUTPUT_TOKENS",
                        "EIPET_SIMPLE_OUTPUT_TOKENS")) {
            var incomplete = new java.util.HashMap<>(config);
            incomplete.remove(field);
            assertThatThrownBy(() -> Pilot.from(incomplete))
                    .isInstanceOf(IllegalStateException.class);
            incomplete.put(field, "-1");
            assertThatThrownBy(() -> Pilot.from(incomplete))
                    .isInstanceOf(IllegalStateException.class);
        }
        config.put("EIPET_LIMIT_MICRO_USD", "1000001");
        assertThatThrownBy(() -> Pilot.from(config)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> Pilot.from(Map.of("EIPET_PROVIDER", "gemini")))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void economicalFollowupUsesEnforcedOutputLimit() throws Exception {
        var c =
                new Context(
                        "Horta",
                        Memory.seed("Horta", new Simulated().evaluate("Horta").value()),
                        java.util.List.of(new Recent("Horta", "Quem usa?")),
                        "Qual o próximo passo?");
        assertThat(pilot.reserve(false, c)).isEqualTo(19000);
        assertThat(pilot.estimate(false, new Answer<>("fixture", null, null), 19000))
                .isEqualTo(19000);
        assertThat(pilot.estimate(false, new Answer<>("fixture", 11000, 1800), 19000))
                .isEqualTo(20000);
        try (var ai = client()) {
            assertThatThrownBy(() -> ai.converse(c)).isInstanceOf(Problem.class);
            var sent = mapper.readTree(request);
            assertThat(sent.path("max_output_tokens").asInt()).isEqualTo(1800);
            var input = mapper.readTree(sent.path("input").asText());
            assertThat(input.at("/recent/0/user").isMissingNode()).isTrue();
            assertThat(input.path("original").asText()).isEqualTo("Horta");
        }
    }

    @Test
    void complexQuestionsKeepFullProfile() {
        var p =
                new Pilot(
                        "openai",
                        "fixture",
                        "fixture",
                        1000000,
                        1,
                        5,
                        4500,
                        "adaptive",
                        22000,
                        4500,
                        10000,
                        2400,
                        1800);
        var memory = Memory.seed("Horta", new Simulated().evaluate("Horta").value());
        var c = new Context("Horta", memory, java.util.List.of(), "Quais alternativas e riscos?");
        assertThat(p.reserve(false, c)).isEqualTo(22000);
        assertThat(p.reasoning(c)).isEqualTo("medium");
        assertThat(p.reasoning(new Context("Horta", memory, java.util.List.of(), "Pode resumir?")))
                .isEqualTo("low");
    }

    @Test
    void structuredResponse() throws Exception {
        Analysis value = new Simulated().evaluate("ideia").value();
        response =
                mapper.writeValueAsString(
                        Map.of(
                                "status",
                                "completed",
                                "output",
                                java.util.List.of(
                                        Map.of(
                                                "type",
                                                "message",
                                                "content",
                                                java.util.List.of(
                                                        Map.of(
                                                                "type",
                                                                "output_text",
                                                                "text",
                                                                mapper.writeValueAsString(
                                                                        value))))),
                                "usage",
                                Map.of("input_tokens", 100, "output_tokens", 20)));
        try (var ai = client()) {
            var result = ai.evaluate("ideia");
            assertThat(result.value()).isEqualTo(value);
            assertThat(pilot.estimate(false, result)).isEqualTo(200);
            var tree = mapper.readTree(request);
            assertThat(path).isEqualTo("/v1/responses");
            assertThat(tree.path("store").asBoolean(true)).isFalse();
            assertThat(tree.has("tools")).isFalse();
            assertThat(tree.at("/text/format/strict").asBoolean()).isTrue();
            assertThat(tree.at("/reasoning/effort").textValue()).isEqualTo("medium");
            assertThat(tree.path("max_output_tokens").asInt()).isEqualTo(Pilot.MAX_OUTPUT);
        }
    }

    @Test
    void multipart() throws Exception {
        response = "{\"text\":\"Teste local\"}";
        try (var ai = client()) {
            assertThat(ai.transcribe(new byte[50]).value()).isEqualTo("Teste local");
            assertThat(path).isEqualTo("/v1/audio/transcriptions");
            assertThat(request).contains("idea.wav", "audio/wav", "gpt-transcribe");
        }
    }

    @Test
    void keepsWholeTranscriptOrSaysWhy() throws Exception {
        String whole = "ã".repeat(1000);
        response = "{\"text\":\"" + whole + "\"}";
        try (var ai = client()) {
            assertThat(ai.transcribe(new byte[50]).value()).isEqualTo(whole);
            response = "{\"text\":\"" + whole + "a\"}";
            assertThatThrownBy(() -> ai.transcribe(new byte[50]))
                    .isInstanceOfSatisfying(
                            Problem.class,
                            e -> {
                                assertThat(e.status).isEqualTo(413);
                                assertThat(e.code).isEqualTo("TRANSCRIPT_LIMIT");
                            });
            assertThat(calls.get()).isEqualTo(2);
        }
    }

    @ParameterizedTest
    @ValueSource(ints = {429, 503, 200})
    void noRetryOrLeakedBody(int code) throws Exception {
        status = code;
        response = "{\"message\":\"conteúdo privado\"}";
        try (var ai = client()) {
            assertThatThrownBy(() -> ai.evaluate("teste"))
                    .isInstanceOfSatisfying(
                            Problem.class,
                            e -> {
                                assertThat(e.status).isEqualTo(code == 200 ? 502 : code);
                                assertThat(e.getMessage()).doesNotContain("privado");
                            });
            assertThat(calls.get()).isOne();
        }
    }

    @Test
    void rejectsInvalidAnalysis() {
        assertThat(pilot.estimate(false, new Answer<>("teste", null, null)))
                .isEqualTo(pilot.reserve(false));
        assertThat(pilot.estimate(true, new Answer<>("teste", 1, 2)))
                .isEqualTo(pilot.reserve(true));
        assertThatThrownBy(() -> mapper.readValue("{}", Analysis.class))
                .hasRootCauseInstanceOf(Problem.class);
        assertThatThrownBy(() -> Analysis.check("a".repeat(221), 220)).isInstanceOf(Problem.class);
    }

    @Test
    void timeout() throws Exception {
        // Inicialize o SDK fora do prazo curto medido pelo teste.
        try (var warmup = client()) {
            assertThatThrownBy(() -> warmup.evaluate("warmup")).isInstanceOf(Problem.class);
        }
        calls.set(0);
        hold = true;
        try (var ai = client()) {
            assertThatThrownBy(() -> ai.evaluate("teste"))
                    .isInstanceOfSatisfying(
                            Problem.class, e -> assertThat(e.status).isEqualTo(504));
            assertThat(calls.get()).isOne();
        } finally {
            release.countDown();
        }
    }
}
