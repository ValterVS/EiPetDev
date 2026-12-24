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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.UUID;
import java.util.concurrent.*;
import java.util.stream.IntStream;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
@EnabledIfEnvironmentVariable(named = "EIPET_TEST", matches = "true")
class StorageTest {
    @Autowired JdbcTemplate db;
    @Autowired Ledger ledger;
    @Autowired Operations operations;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired TransactionTemplate tx;

    @Test
    void corsOnlyOnAllowedOrigins() throws Exception {
        mvc.perform(get("/api/v2/settings").header("Origin", "http://localhost:3000"))
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:3000"));
        mvc.perform(get("/api/v2/settings").header("Origin", "http://evil.example:3000"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void separatesKnownReservedAndInterruptedCosts() throws Exception {
        var pilot =
                new Pilot(
                        "openai", "fixture", "fixture", 100000, 1, 5, 4500, "default", 22000, 12000,
                        10000, 2400, 1800);
        var budget = new Ledger(db, pilot, mapper);
        long previous = budget.usage().committedMicroUsd();
        long uncertain = budget.usage().uncertainMicroUsd();
        var pending = budget.reserve(UUID.randomUUID(), false);
        var success = budget.reserve(UUID.randomUUID(), false);
        var audio = budget.reserve(UUID.randomUUID(), true);
        budget.configure(false);
        budget.finish(
                success, new Answer<>("fixture", 100, 10, "req_example"), "privado", "text", 1);
        budget.abandon(audio.id(), true, Problem.cancelled(), 12L);
        var result = budget.accounting(0);
        assertThat(result)
                .containsEntry("reservedMicroUsd", 22000L)
                .containsEntry("completedMicroUsd", 150L)
                .containsEntry("uncertainMicroUsd", uncertain + 4500)
                .containsEntry("availableMicroUsd", 100000L - previous - 26650);
        assertThat(mapper.writeValueAsString(result))
                .contains(pending.id().toString(), "req_example", "CANCELLED")
                .doesNotContain("privado");
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void carriesPreviousPilotForward() {
        var pilot =
                new Pilot(
                        "openai", "fixture", "fixture", 1000000, 1, 5, 4500, "default", 22000, 4500,
                        10000, 2400, 1800);
        var book = new Ledger(db, pilot, mapper);
        var before = book.usage();
        for (int cost : new int[] {3145, 2458, 4500, 4500, 4500, 4500, 22000, 22000, 22000})
            db.update(
                    "insert into operations(id,capability,provider,model,status,cost)"
                            + " values(gen_random_uuid(),?,'openai','prior',?,?)",
                    cost == 4500 ? "transcription" : "evaluation",
                    cost == 22000 ? "unknown" : "success",
                    cost);
        var result = book.accounting(0);
        assertThat(result)
                .containsEntry("availableMicroUsd", 910397L - before.committedMicroUsd())
                .containsEntry("completedMicroUsd", 23603L)
                .containsEntry("uncertainMicroUsd", 66000L + before.uncertainMicroUsd());
        assertThat(result.get("groups").toString()).contains("prior", "18000", "71603");
        book.reserve(UUID.randomUUID(), false);
        assertThat(book.usage().uncertainMicroUsd()).isEqualTo(88000 + before.uncertainMicroUsd());
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void independentCapsBlockBeforeReservation() {
        for (boolean audio : new boolean[] {true, false}) {
            var p =
                    new Pilot(
                            "openai",
                            "fixture",
                            "fixture",
                            1000000,
                            1,
                            5,
                            4500,
                            "default",
                            audio ? 22000 : 21999,
                            audio ? 4499 : 4500,
                            10000,
                            2400,
                            1800);
            var book = new Ledger(db, p, mapper);
            var before = book.usage();
            assertThatThrownBy(() -> book.reserve(UUID.randomUUID(), audio))
                    .isInstanceOfSatisfying(
                            Problem.class, e -> assertThat(e.code).isEqualTo("OPERATION_CAP"));
            assertThat(book.usage()).isEqualTo(before);
            book.reserve(UUID.randomUUID(), !audio);
        }
    }

    @Test
    void noLanOrImplicitDevice() throws Exception {
        mvc.perform(
                        get("/api/v3/ideas")
                                .with(
                                        request -> {
                                            request.setRemoteAddr("192.0.2.5");
                                            return request;
                                        }))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/device/v1/hello")).andExpect(status().isForbidden());
    }

    @Test
    void migrationAndReadiness() throws Exception {
        assertThat(
                        db.queryForObject(
                                "select count(*) from flyway_schema_history where success and"
                                        + " version='1'",
                                Integer.class))
                .isOne();
        mvc.perform(get("/api/v2/ready")).andExpect(status().isOk());
    }

    @Test
    void historyAndPrivacy() {
        ledger.configure(true);
        var first = UUID.randomUUID();
        var second = UUID.randomUUID();
        operations.run(first, "simulated", "Ideia", "text", null);
        operations.run(second, "simulated", "Lembrete", "voice", null);
        assertThat(ledger.list(0, 1)).hasSize(1);
        assertThat(ledger.list(1, 1).getFirst().id()).isEqualTo(first);
        assertThat(ledger.detail(second).source()).isEqualTo("voice");
        ledger.remove(first);
        assertThatThrownBy(() -> ledger.detail(first)).isInstanceOf(Problem.class);
        var ticket = ledger.reserve(UUID.randomUUID(), false);
        ledger.configure(false);
        operations.run(UUID.randomUUID(), "simulated", "privado", "voice", null);
        ledger.configure(true);
        ledger.finish(ticket, new Simulated().evaluate("teste"), "teste", "text", 1);
        assertThat(ledger.list(0, 5)).hasSize(1);
        ledger.clear();
        assertThat(ledger.list(0, 5)).isEmpty();
    }

    @Test
    void duplicateAndProviderChange() {
        var key = UUID.randomUUID();
        ledger.reserve(key, false);
        assertThatThrownBy(() -> ledger.reserve(key, false))
                .isInstanceOfSatisfying(
                        Problem.class, e -> assertThat(e.code).isEqualTo("DUPLICATE"));
        assertThatThrownBy(() -> operations.run(UUID.randomUUID(), "openai", "teste", "text", null))
                .isInstanceOfSatisfying(
                        Problem.class, e -> assertThat(e.code).isEqualTo("PROVIDER_CHANGED"));
    }

    @Test
    void concurrentReservationsSurviveUnknownUsage() throws Exception {
        var pilot =
                new Pilot(
                        "openai", "fixture", "fixture", 22000, 1, 5, 12000, "default", 22000, 12000,
                        10000, 2400, 1800);
        var budget = new Ledger(db, pilot, mapper);
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            var tasks =
                    IntStream.range(0, 8)
                            .mapToObj(
                                    i ->
                                            pool.submit(
                                                    () -> {
                                                        try {
                                                            return tx.execute(
                                                                    s ->
                                                                            budget.reserve(
                                                                                    UUID
                                                                                            .randomUUID(),
                                                                                    false));
                                                        } catch (Problem e) {
                                                            assertThat(e.code)
                                                                    .isEqualTo("BUDGET_RESERVED");
                                                            return null;
                                                        }
                                                    }))
                            .toList();
            int count = 0;
            for (var task : tasks) {
                Ticket ticket = task.get(10, TimeUnit.SECONDS);
                if (ticket != null) {
                    count++;
                    budget.abandon(ticket.id(), false);
                }
            }
            assertThat(count).isOne();
            assertThat(budget.usage().uncertainMicroUsd()).isEqualTo(22000);
            assertThat(budget.accounting(0))
                    .containsEntry("uncertainMicroUsd", 22000L)
                    .containsEntry("reservedMicroUsd", 0L)
                    .containsEntry("availableMicroUsd", 0L);
            assertThatThrownBy(() -> tx.execute(s -> budget.reserve(UUID.randomUUID(), true)))
                    .isInstanceOf(Problem.class);
        }
    }

    @Test
    void validatesBeforeSending() throws Exception {
        mvc.perform(
                        post("/api/v2/evaluations")
                                .contentType("application/json")
                                .header("Idempotency-Key", UUID.randomUUID())
                                .header("X-Provider", "simulated")
                                .content(
                                        "{\"source\":\"text\",\"text\":\""
                                                + "a".repeat(1001)
                                                + "\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(delete("/api/v2/history").param("confirm", "no"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void erasesAudioEvenOnProviderFailure() {
        var broken =
                new Simulated() {
                    public Answer<String> transcribe(byte[] bytes) {
                        throw Problem.invalid();
                    }
                };
        var service = new Operations(ledger, broken, Pilot.from(java.util.Map.of()));
        byte[] wav = {1, 2, 3};
        assertThatThrownBy(() -> service.run(UUID.randomUUID(), "simulated", null, null, () -> wav))
                .isInstanceOf(Problem.class);
        assertThat(wav).containsExactly(0, 0, 0);
    }

    @Test
    void cancelWhileDecodingNeverReserves() {
        var id = UUID.randomUUID();
        byte[] wav = {1, 2, 3};
        assertThatThrownBy(
                        () ->
                                operations.run(
                                        id,
                                        "simulated",
                                        null,
                                        null,
                                        () -> {
                                            operations.cancel(id);
                                            return wav;
                                        }))
                .isInstanceOf(Problem.class);
        assertThat(wav).containsExactly(0, 0, 0);
        assertThat(
                        db.queryForObject(
                                "select count(*) from operations where id=?", Integer.class, id))
                .isZero();
    }

    @Test
    void cancellationDoesNotCommitLateResult() throws Exception {
        var entered = new CountDownLatch(1);
        var blocking =
                new Simulated() {
                    public Answer<Analysis> evaluate(String text) {
                        entered.countDown();
                        try {
                            new CountDownLatch(1).await(4, TimeUnit.SECONDS);
                        } catch (InterruptedException e) {
                            throw Problem.cancelled();
                        }
                        return super.evaluate(text);
                    }
                };
        var service = new Operations(ledger, blocking, Pilot.from(java.util.Map.of()));
        var id = UUID.randomUUID();
        var pending =
                CompletableFuture.runAsync(
                        () -> service.run(id, "simulated", "teste", "text", null));
        assertThat(entered.await(3, TimeUnit.SECONDS)).isTrue();
        service.cancel(id);
        assertThatThrownBy(pending::join).hasRootCauseInstanceOf(Problem.class);
        assertThatThrownBy(() -> ledger.detail(id)).isInstanceOf(Problem.class);
    }

    private static final String PET =
            """
            {"version":1,"name":"Tamu","mascot":"tamu","scene":"valley","style":"cartoon",
            "voice":"text","celebration":"bounce","energy":2,"curiosity":3,"humor":2,
            "focus":1,"warmth":3,"boldness":1,"frequency":1,"intensity":2}
            """;

    @Test
    @org.springframework.transaction.annotation.Transactional
    void petEditsDoNotRecordOperationsOrChangePrivacy() throws Exception {
        var snapshot = ledger.accounting(0);
        var revision = ledger.lock();
        var path = "/api/v3/pet";
        mvc.perform(put(path).contentType("application/json").content(PET))
                .andExpect(status().isOk());
        mvc.perform(get(path)).andExpect(jsonPath("$.preferences.name").value("Tamu"));
        mvc.perform(delete(path + "/bond"))
                .andExpect(jsonPath("$.bond").value(0))
                .andExpect(jsonPath("$.preferences.style").value("cartoon"));
        mvc.perform(delete(path)).andExpect(jsonPath("$.preferences").doesNotExist());
        assertThat(ledger.lock()).isEqualTo(revision);
        assertThat(ledger.accounting(0)).isEqualTo(snapshot);
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void petRejectsUnknownFieldsAndInvalidScalars() throws Exception {
        for (String body :
                java.util.List.of(
                        PET.replace("Tamu", "<svg>"),
                        PET.replace("tamu", "other"),
                        PET.replace("valley", "https://example.org"),
                        PET.replace("cartoon", "art"),
                        PET.replace(":2", ":4"),
                        PET.replace(":2", ":-1"),
                        PET.replace(":2", ":1.5"),
                        PET.replace(":2", ":\"1\""),
                        PET.replace(":1", ":2"),
                        PET.replace("}", ",\"bond\":4}"))) {
            mvc.perform(put("/api/v3/pet").contentType("application/json").content(body))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void petCountsSavedTurnsOnceAndFreezesWhenPrivate() throws Exception {
        ledger.configure(true);
        var path = "/api/v3/pet";
        mvc.perform(delete(path + "/bond"));
        UUID id = UUID.randomUUID();
        operations.run(id, "simulated", "Ideia", "text", null);
        assertThatThrownBy(() -> operations.run(id, "simulated", "Ideia", "text", null))
                .isInstanceOf(Problem.class);
        ledger.configure(false);
        operations.run(UUID.randomUUID(), "simulated", "Privada", "text", null);
        mvc.perform(get(path)).andExpect(jsonPath("$.bond").value(1));
        mvc.perform(delete(path)).andExpect(jsonPath("$.bond").value(1));
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void newCandidatesKeepSharedBondAndLedger() throws Exception {
        var before = ledger.accounting(0);
        ledger.configure(false);
        db.update("update local_profile set bond=41 where id=1");
        for (String id :
                java.util.List.of(
                        "brotim", "fagulha", "quina", "molin", "marola", "pirua", "malha",
                        "dobra")) {
            mvc.perform(
                            put("/api/v3/pet")
                                    .contentType("application/json")
                                    .content(PET.replace("tamu", id)))
                    .andExpect(status().isOk());
            mvc.perform(get("/api/v3/pet"))
                    .andExpect(jsonPath("$.preferences.mascot").value(id))
                    .andExpect(jsonPath("$.bond").value(41));
        }
        assertThat(ledger.accounting(0)).isEqualTo(before);
    }
}
