package dev.eipet;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;

import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

// Provedor falso: nenhuma rede, chave ou custo real.
@SpringBootTest(properties = "spring.main.allow-bean-definition-overriding=true")
@AutoConfigureMockMvc
@ActiveProfiles("local")
@Import(DevicePaidTest.Fakes.class)
@EnabledIfEnvironmentVariable(named = "EIPET_TEST", matches = "true")
class DevicePaidTest {
    static final String TOKEN = "t".repeat(48);
    static final String PILOT = "teste-" + UUID.randomUUID().toString().substring(0, 8);
    static final AtomicInteger transcriptions = new AtomicInteger();
    static final AtomicInteger evaluations = new AtomicInteger();
    static volatile boolean failTranscription;
    static volatile String evaluated;
    static final String SPOKEN = "Uma ideia sintética para regar plantas. ".repeat(24) + "Fim.";
    // Resposta no limite do contrato, com acentos e a ressalva no final.
    static final String LONG =
            "Ação rápida já é útil. ".repeat(37) + "Não atrase a rega necessária.";

    static class Fake implements Provider {
        public Answer<Analysis> evaluate(String idea) {
            throw new AssertionError("não usado pelo dispositivo");
        }

        public Answer<Conversation> converse(Context context) {
            evaluations.incrementAndGet();
            evaluated = context.message();
            var base = new Simulated().converse(context).value();
            var a = base.analysis();
            var analysis =
                    new Analysis(
                            a.title(),
                            a.summary(),
                            a.assessment(),
                            a.strengths(),
                            a.risks(),
                            a.hypotheses(),
                            a.nextAction(),
                            a.question(),
                            LONG,
                            a.emotion(),
                            a.reaction());
            return new Answer<>(new Conversation(analysis, base.memory()), 100, 50);
        }

        public Answer<String> transcribe(byte[] wav) {
            transcriptions.incrementAndGet();
            if (failTranscription) throw new Problem(502, "UPSTREAM", "Falha simulada.");
            return new Answer<>("Uma ideia sintética para regar plantas.", null, null);
        }
    }

    @TestConfiguration
    static class Fakes {
        @Bean
        Pilot pilot() {
            return new Pilot(
                    "openai", "fixture", "fixture", 1000000, 1, 5, 4500, "low", 22000, 4500,
                    10000, 2400, 1800);
        }

        @Bean
        Provider provider() {
            return new Fake();
        }

        @Bean
        DeviceMode deviceMode() {
            return new DeviceMode(true, false, PILOT, 3, TOKEN);
        }
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate db;
    @Autowired TransactionTemplate tx;

    @AfterAll
    static void clean(@Autowired JdbcTemplate db) {
        db.update("delete from ideas");
        db.update("delete from interactions");
        db.update("delete from operations where provider='openai'");
        db.update("delete from device_interaction");
        db.update("delete from device_pilot");
    }

    private ResultActions audio(UUID id) throws Exception {
        return mvc.perform(
                post("/api/device/v1/audio")
                        .header("Authorization", "Bearer " + TOKEN)
                        .header("Idempotency-Key", id)
                        .contentType("application/octet-stream")
                        .content(new byte[3200]));
    }

    private ResultActions turn(String source, String handle) throws Exception {
        var body = new java.util.HashMap<>(Map.of("text", SPOKEN, "source", source));
        if (handle != null) body.put("handle", handle);
        return mvc.perform(
                post("/api/device/v1/turns")
                        .header("Authorization", "Bearer " + TOKEN)
                        .header("Idempotency-Key", UUID.randomUUID())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(body)));
    }

    @Test
    void threeInteractionsOneConversationAndNoMore() throws Exception {
        assertThat(LONG.length()).isBetween(880, 900);
        db.update("update local_profile set history_enabled=true where id=1");
        mvc.perform(get("/api/device/v1/hello").header("Authorization", "Bearer " + TOKEN))
                .andExpect(jsonPath("$.provider").value("openai"));
        // Texto avulso não gera avaliação paga.
        turn("text", null).andExpect(status().isConflict());
        turn("voice", null).andExpect(status().isConflict());

        var first = UUID.randomUUID();
        audio(first).andExpect(status().isOk());
        String reply =
                turn("voice", null)
                        .andExpect(jsonPath("$.provider").value("openai"))
                        .andExpect(jsonPath("$.turns").value(1))
                        .andExpect(jsonPath("$.speech").value(LONG))
                        .andExpect(jsonPath("$.summary").isNotEmpty())
                        .andExpect(jsonPath("$.caution").isNotEmpty())
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        String handle = mapper.readTree(reply).get("handle").asText();
        // A mesma transcrição não paga duas avaliações, e o mesmo pedido não repete.
        turn("voice", handle).andExpect(status().isConflict());
        audio(first).andExpect(status().isConflict());

        assertThat(
                        db.queryForObject(
                                "select analysis->>'speech' from interactions order by created_at"
                                        + " desc limit 1",
                                String.class))
                .isEqualTo(LONG);
        assertThat(SPOKEN.length()).isBetween(900, 1000);
        assertThat(evaluated).isEqualTo(SPOKEN);
        assertThat(
                        db.queryForObject(
                                "select phrase from interactions order by created_at desc limit 1",
                                String.class))
                .isEqualTo(SPOKEN);

        audio(UUID.randomUUID()).andExpect(status().isOk());
        turn("voice", handle).andExpect(jsonPath("$.turns").value(2));

        // Uma falha também consome a interação; não há devolução nem repetição.
        failTranscription = true;
        audio(UUID.randomUUID()).andExpect(status().isBadGateway());
        failTranscription = false;
        turn("voice", handle).andExpect(status().isConflict());
        audio(UUID.randomUUID())
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("PILOT_LIMIT"));
        assertThat(transcriptions).hasValue(3);
        assertThat(evaluations).hasValue(2);

        // Uma nova instância, como após reiniciar, lê o mesmo limite no banco.
        var restarted = new DevicePilot(db, new DeviceMode(true, false, PILOT, 3, TOKEN));
        assertThatThrownBy(() -> tx.executeWithoutResult(x -> restarted.claim(UUID.randomUUID())))
                .hasMessageContaining("Limite");
        var raised = new DevicePilot(db, new DeviceMode(true, false, PILOT, 10, TOKEN));
        assertThatThrownBy(() -> tx.executeWithoutResult(x -> raised.claim(UUID.randomUUID())))
                .hasMessageContaining("não pode mudar");
        var next = new DevicePilot(db, new DeviceMode(true, false, PILOT + "-b", 3, TOKEN));
        assertThatCode(() -> tx.executeWithoutResult(x -> next.claim(UUID.randomUUID())))
                .doesNotThrowAnyException();
    }

    @Test
    void paidModeIsExplicit() {
        var paid = new Fakes().pilot();
        var simulated = Pilot.from(Map.of());
        assertThat(DeviceMode.from(Map.of(), paid).paid()).isFalse();
        assertThat(DeviceMode.from(Map.of("EIPET_TEST", "true"), simulated).paid()).isFalse();
        var env = Map.of("EIPET_DEVICE_PAID", "true", "EIPET_DEVICE_PILOT_ID", "piloto-1");
        assertThat(DeviceMode.from(env, paid).turns()).isEqualTo(3);
        assertThatThrownBy(() -> DeviceMode.from(env, simulated))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> DeviceMode.from(Map.of("EIPET_DEVICE_PAID", "true"), paid))
                .isInstanceOf(IllegalStateException.class);
    }
}
