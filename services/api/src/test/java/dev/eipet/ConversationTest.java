package dev.eipet;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.util.UUID;
import java.util.concurrent.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
@EnabledIfEnvironmentVariable(named = "EIPET_TEST", matches = "true")
class ConversationTest {
    @Autowired Ideas ideas;
    @Autowired Ledger ledger;
    @Autowired Operations service;
    @Autowired JdbcTemplate db;
    @Autowired ObjectMapper mapper;

    @AfterEach
    void reset() {
        ledger.configure(true);
        ledger.clear();
    }

    Turn turn(Idea idea, String text) {
        return new Turn(
                text,
                "text",
                idea == null ? null : idea.id(),
                idea == null ? 0 : idea.version(),
                false,
                null);
    }

    Idea send(Idea prior, String text) {
        var input = turn(prior, text);
        return service.turn(UUID.randomUUID(), "simulated", input, ideas.prepare(input)).idea();
    }

    @Test
    void migratesPopulatedV1() throws Exception {
        var data = db.getDataSource();
        Flyway.configure().dataSource(data).schemas("legacy").target("1").load().migrate();
        var a = new Simulated().evaluate("plantas").value();
        var id = UUID.randomUUID();
        db.update(
                "insert into legacy.operations(id,capability,provider,model,status,cost)"
                    + " values(?,'evaluation','openai','fixture','success',123),(gen_random_uuid(),'transcription','openai','fixture','unknown',4500)",
                id);
        db.update(
                "insert into legacy.interactions(id,mode,source,phrase,analysis)"
                        + " values(?,'idea','voice','plantas',?::jsonb)",
                id,
                mapper.writeValueAsString(a));
        var flyway = Flyway.configure().dataSource(data).schemas("legacy").load();
        flyway.migrate();
        flyway.validate();
        assertThat(
                        db.queryForObject(
                                "select count(*) from legacy.ideas where id=? and"
                                    + " original='plantas' and turns=1 and memory->>'pending'=?",
                                Integer.class,
                                id,
                                a.question()))
                .isOne();
        assertThat(
                        db.queryForObject(
                                "select count(*) from legacy.interactions where idea_id=id and"
                                        + " source='voice' and analysis=?::jsonb",
                                Integer.class,
                                mapper.writeValueAsString(a)))
                .isOne();
        assertThat(db.queryForObject("select sum(cost) from legacy.operations", Long.class))
                .isEqualTo(4623);
        assertThat(
                        db.queryForObject(
                                "select cost from legacy.operations where status='unknown'",
                                Long.class))
                .isEqualTo(4500);
    }

    @Test
    void retainsAllTurnsButUsesOnlyRecentAndIsolates() {
        var first = send(null, "Programadores");
        var second = send(null, "Horta");
        var idea = send(first, "Equipes pequenas");
        assertThat(idea.memory().audience()).isEqualTo("Equipes pequenas");
        for (var message :
                java.util.List.of(
                        "decidi usar issues", "discordo do risco", "outra opção", "aprofundar"))
            idea = send(idea, message);
        assertThat(ideas.view(idea.id()).items()).hasSize(6);
        var context = ideas.prepare(turn(idea, "e agora?")).context();
        assertThat(context.original()).isEqualTo("Programadores");
        assertThat(context.memory().decisions()).contains("issues");
        assertThat(context.recent()).hasSize(3);
        assertThat(context.recent().getFirst().user()).contains("discordo");
        assertThat(ideas.view(second.id()).items()).hasSize(1);
        assertThatThrownBy(() -> ledger.remove(first.id())).isInstanceOf(Problem.class);
        assertThatThrownBy(() -> send(first, "antiga"))
                .isInstanceOfSatisfying(Problem.class, e -> assertThat(e.code).isEqualTo("STALE"));
    }

    @Test
    void searchEditArchiveDelete() {
        var idea = send(null, "Rotina de rega");
        var edited = ideas.edit(idea.id(), "Jardim", "archived", 1);
        assertThat(ideas.list("jardim", "archived", 0)).containsExactly(edited);
        assertThatThrownBy(() -> send(edited, "mais")).isInstanceOf(Problem.class);
        ideas.delete(edited.id(), edited.version());
        assertThatThrownBy(() -> ideas.view(idea.id())).isInstanceOf(Problem.class);
        assertThatThrownBy(() -> ledger.detail(idea.id())).isInstanceOf(Problem.class);
        assertThat(
                        db.queryForObject(
                                "select status from operations where id=?",
                                String.class,
                                idea.id()))
                .isEqualTo("success");
    }

    @Test
    void temporaryCannotBePersistedAfterReenable() {
        var saved = send(null, "Base");
        ledger.configure(false);
        var draft = send(saved, "apenas na sessão");
        assertThat(draft.id()).isNull();
        assertThat(send(null, "nova privada").id()).isNull();
        ledger.configure(true);
        var input =
                new Turn(
                        "mais",
                        "text",
                        null,
                        0,
                        true,
                        new Session(saved.original(), draft.memory(), java.util.List.of()));
        assertThat(
                        service.turn(UUID.randomUUID(), "simulated", input, ideas.prepare(input))
                                .idea()
                                .id())
                .isNull();
        assertThat(ideas.view(saved.id()).items()).hasSize(1);
        assertThat(ideas.list("privada", "", 0)).isEmpty();
    }

    @Test
    void disableDuringCallInvalidatesWrite() {
        var idea = send(null, "Base");
        var plan = ideas.prepare(turn(idea, "resposta"));
        var ticket = ledger.reserve(UUID.randomUUID(), false, plan);
        ledger.configure(false);
        ledger.configure(true);
        var outcome =
                ledger.complete(
                        ticket,
                        new Simulated().converse(plan.context()),
                        "resposta",
                        "text",
                        1,
                        plan);
        assertThat(((TurnResult) outcome.value()).idea().id()).isNull();
        assertThat(ideas.view(idea.id()).items()).hasSize(1);
    }

    @Test
    void deleteCancelsAndPreventsConcurrentTurn() throws Exception {
        var idea = send(null, "Horta");
        var entered = new CountDownLatch(1);
        var blocking =
                new Simulated() {
                    public Answer<Conversation> converse(Context c) {
                        entered.countDown();
                        try {
                            new CountDownLatch(1).await(5, TimeUnit.SECONDS);
                        } catch (InterruptedException ignored) {
                            Thread.currentThread().interrupt();
                        }
                        return super.converse(c);
                    }
                };
        var slow = new Operations(ledger, blocking, Pilot.from(java.util.Map.of()));
        var input = turn(idea, "plantas");
        var plan = ideas.prepare(input);
        var pending =
                CompletableFuture.runAsync(
                        () -> slow.turn(UUID.randomUUID(), "simulated", input, plan));
        assertThat(entered.await(3, TimeUnit.SECONDS)).isTrue();
        assertThatThrownBy(() -> slow.turn(UUID.randomUUID(), "simulated", input, plan))
                .isInstanceOfSatisfying(Problem.class, e -> assertThat(e.code).isEqualTo("BUSY"));
        ideas.delete(idea.id(), 1);
        slow.cancelIdea(idea.id());
        assertThatThrownBy(pending::join).hasRootCauseInstanceOf(Problem.class);
        assertThatThrownBy(() -> ledger.reserve(UUID.randomUUID(), false, plan))
                .isInstanceOf(Problem.class);
        assertThatThrownBy(() -> ideas.view(idea.id())).isInstanceOf(Problem.class);
    }

    @Test
    void rejectsInvalidTemporaryRequestsBeforeReservation() throws Exception {
        var mvc =
                org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup(
                                new ConversationController(service, ideas, ledger))
                        .setControllerAdvice(new ApiErrors())
                        .build();
        for (var input :
                java.util.List.of(
                        new Turn(
                                "teste",
                                "text",
                                null,
                                0,
                                true,
                                new Session(
                                        "base",
                                        Memory.seed(
                                                "base", new Simulated().evaluate("base").value()),
                                        java.util.List.of())),
                        turn(null, "teste"))) {
            var json = mapper.valueToTree(input);
            if (input.temporary())
                ((com.fasterxml.jackson.databind.node.ObjectNode) json).put("temporary", false);
            else
                ((com.fasterxml.jackson.databind.node.ObjectNode) json)
                        .put("text", "a".repeat(1001));
            var id = UUID.randomUUID();
            mvc.perform(
                            org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                                    .post("/api/v3/turns")
                                    .contentType("application/json")
                                    .header("Idempotency-Key", id)
                                    .header("X-Provider", "simulated")
                                    .content(json.toString()))
                    .andExpect(
                            org.springframework.test.web.servlet.result.MockMvcResultMatchers
                                    .status()
                                    .isBadRequest());
            assertThat(
                            db.queryForObject(
                                    "select count(*) from operations where id=?",
                                    Integer.class,
                                    id))
                    .isZero();
        }
    }

    @Test
    void failedProviderDoesNotReplaceSummary() {
        var idea = send(null, "Base");
        var input = turn(idea, "alterar");
        var broken =
                new Simulated() {
                    public Answer<Conversation> converse(Context c) {
                        throw Problem.invalid();
                    }
                };
        var faulty = new Operations(ledger, broken, Pilot.from(java.util.Map.of()));
        var id = UUID.randomUUID();
        assertThatThrownBy(() -> faulty.turn(id, "simulated", input, ideas.prepare(input)))
                .isInstanceOf(Problem.class);
        var saved = ideas.view(idea.id());
        assertThat(saved.items()).hasSize(1);
        assertThat(saved.idea().memory()).isEqualTo(idea.memory());
        assertThat(
                        db.queryForObject(
                                "select error_category from operations where id=?",
                                String.class,
                                id))
                .isEqualTo("INVALID_RESPONSE");
    }

    @Test
    void memoryAndSpeechLimits() {
        assertThatThrownBy(() -> new Memory("a".repeat(241), "", "", "", "", "", "", "", "", ""))
                .isInstanceOf(Problem.class);
        assertThatThrownBy(
                        () ->
                                new Analysis(
                                        "a",
                                        "a",
                                        "a",
                                        null,
                                        null,
                                        null,
                                        "a",
                                        null,
                                        "x".repeat(901),
                                        "happy",
                                        "nod"))
                .isInstanceOf(Problem.class);
    }
}
