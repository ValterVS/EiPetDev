package dev.eipet;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

record Metrics(
        String provider,
        String model,
        long latencyMs,
        Integer inputTokens,
        Integer outputTokens,
        long costMicroUsd) {}

record Item(
        UUID id,
        Instant createdAt,
        String mode,
        String source,
        String text,
        Analysis analysis,
        Metrics metrics) {}

record Usage(long limitMicroUsd, long committedMicroUsd, long uncertainMicroUsd) {}

record Ticket(UUID id, long revision, boolean audio, String model, long reserved) {}

@Service
class Ledger {
    private final JdbcTemplate db;
    private final Pilot pilot;
    private final ObjectMapper mapper;

    Ledger(JdbcTemplate db, Pilot pilot, ObjectMapper mapper) {
        this.db = db;
        this.pilot = pilot;
        this.mapper = mapper;
    }

    boolean enabled() {
        return db.queryForObject(
                "select history_enabled from local_profile where id=1", Boolean.class);
    }

    void configure(boolean enabled) {
        db.update(
                "update local_profile set history_enabled=?, revision=revision+1 where id=1",
                enabled);
    }

    Usage usage() {
        return db.queryForObject(
                """
select coalesce(sum(cost),0), coalesce(sum(cost) filter(where status <> 'success'),0)
from operations where provider='openai'
""",
                (rs, n) -> new Usage(pilot.limit(), rs.getLong(1), rs.getLong(2)));
    }

    // O lock só abrange a reserva ou a conclusão, nunca a chamada de rede.
    long lock() {
        return db.queryForObject(
                "select revision from local_profile where id=1 for update", Long.class);
    }

    @Transactional
    public Ticket reserve(UUID id, boolean audio) {
        return reserve(id, audio, null);
    }

    @Transactional
    public Ticket reserve(UUID id, boolean audio, Prepared plan) {
        long revision = lock();
        if (plan != null) {
            if (revision != plan.revision()) throw Problem.cancelled();
            if (plan.idea() != null
                    && !db.queryForObject(
                            "select exists(select 1 from ideas where id=? and version=?)",
                            Boolean.class,
                            plan.idea().id(),
                            plan.idea().version())) throw Problem.cancelled();
        }
        long price = pilot.reserve(audio, plan == null ? null : plan.context());
        if (db.queryForObject(
                "select exists(select 1 from operations where id=?)", Boolean.class, id))
            throw new Problem(409, "DUPLICATE", "Este pedido já foi registrado.");
        if (price > (audio ? pilot.transcriptionCap() : pilot.evaluationCap()))
            throw new Problem(
                    402,
                    "OPERATION_CAP",
                    "A reserva excede o teto desta operação. Confira os limites e tarifas.");
        var usage = usage();
        if (price > 0
                && price + usage.committedMicroUsd() > pilot.limit()
                && usage.uncertainMicroUsd() > 0
                && price + usage.committedMicroUsd() - usage.uncertainMicroUsd() <= pilot.limit())
            throw new Problem(
                    402,
                    "BUDGET_RESERVED",
                    "Saldo comprometido por reservas em andamento ou incertas. Consulte a"
                        + " contabilidade.");
        if (price > 0 && price + usage.committedMicroUsd() > pilot.limit())
            throw new Problem(402, "BUDGET", "Saldo insuficiente para reservar esta operação.");
        String model = audio ? pilot.audioModel() : pilot.textModel();
        db.update(
                """
                insert into operations(id,capability,provider,model,status,cost)
                values(?,?,?,?,'reserved',?)
                """,
                id,
                audio ? "transcription" : "evaluation",
                pilot.name(),
                model,
                price);
        return new Ticket(id, enabled() ? revision : -1, audio, model, price);
    }

    @Transactional
    public Metrics finish(Ticket ticket, Answer<?> answer, String text, String source, long ms) {
        return complete(ticket, answer, text, source, ms, null).metrics();
    }

    @Transactional
    public Operations.Result complete(
            Ticket ticket, Answer<?> answer, String text, String source, long ms, Prepared plan) {
        long current = lock();
        long cost = pilot.estimate(ticket.audio(), answer, ticket.reserved());
        int rows =
                db.update(
                        """
update operations set status='success', cost=?, input_tokens=?, output_tokens=?, latency_ms=?,provider_request_id=?
where id=? and status='reserved'
""",
                        cost,
                        answer.inputTokens(),
                        answer.outputTokens(),
                        ms,
                        answer.requestId(),
                        ticket.id());
        if (rows != 1) throw Problem.cancelled();
        var metrics =
                new Metrics(
                        pilot.name(),
                        ticket.model(),
                        ms,
                        answer.inputTokens(),
                        answer.outputTokens(),
                        cost);
        boolean save = current == ticket.revision() && enabled();
        if (plan != null) {
            var turn =
                    Ideas.finish(
                            db,
                            mapper,
                            plan,
                            ticket.id(),
                            text,
                            source,
                            (Conversation) answer.value(),
                            metrics,
                            save && !plan.temporary());
            return new Operations.Result(turn, metrics);
        }
        if (!ticket.audio() && save) {
            var a = (Analysis) answer.value();
            Ideas.finish(
                    db,
                    mapper,
                    new Prepared(null, current, false, new Context(text, null, List.of(), text)),
                    ticket.id(),
                    text,
                    source,
                    new Conversation(a, Memory.seed(text, a)),
                    metrics,
                    true);
        }
        return new Operations.Result(answer.value(), metrics);
    }

    void abandon(UUID id, boolean cancelled) {
        abandon(id, cancelled, null, null);
    }

    void abandon(UUID id, boolean cancelled, Problem problem, Long latency) {
        db.update(
                """
update operations set status=?,error_category=?,external_status=?,external_code=?,provider_request_id=?,latency_ms=?
where id=? and status='reserved'
""",
                cancelled ? "cancelled" : "unknown",
                problem == null ? null : problem.code,
                problem == null ? null : problem.externalStatus,
                problem == null ? null : problem.externalCode,
                problem == null ? null : problem.requestId,
                latency,
                id);
    }

    @Transactional(
            isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ,
            readOnly = true)
    public java.util.Map<String, Object> accounting(int page) {
        if (page < 0) throw new Problem(400, "PAGE", "Página inválida.");
        var usage = usage();
        long reserved =
                db.queryForObject(
                        "select coalesce(sum(cost),0) from operations where provider='openai' and"
                                + " status='reserved'",
                        Long.class);
        return java.util.Map.of(
                "limitMicroUsd",
                pilot.limit(),
                "availableMicroUsd",
                Math.max(0, pilot.limit() - usage.committedMicroUsd()),
                "committedMicroUsd",
                usage.committedMicroUsd(),
                "reservedMicroUsd",
                reserved,
                "uncertainMicroUsd",
                usage.uncertainMicroUsd() - reserved,
                "completedMicroUsd",
                usage.committedMicroUsd() - usage.uncertainMicroUsd(),
                "evaluationCap",
                pilot.evaluationCap(),
                "transcriptionCap",
                pilot.transcriptionCap(),
                "groups",
                db.queryForList(
                        """
select provider,model,capability,sum(cost)::bigint as committed,
sum(input_tokens) as inputs,sum(output_tokens) as outputs
from operations group by provider,model,capability order by provider,model,capability
"""),
                "operations",
                db.queryForList(
                        """
select id,to_char(created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as created_at,
       capability,provider,model,status,cost,input_tokens,output_tokens,latency_ms,
       error_category,external_status,external_code,provider_request_id
from operations where provider='openai' order by created_at desc,id desc limit 50 offset ?
""",
                        50L * page));
    }

    static final String SELECT =
            """
            select i.*, o.provider,o.model,o.latency_ms,o.input_tokens,o.output_tokens,o.cost
            from interactions i join operations o using(id)
            """;

    Item read(java.sql.ResultSet rs, int row) throws java.sql.SQLException {
        try {
            return new Item(
                    rs.getObject("id", UUID.class),
                    rs.getTimestamp("created_at").toInstant(),
                    rs.getString("mode"),
                    rs.getString("source"),
                    rs.getString("phrase"),
                    mapper.readValue(rs.getString("analysis"), Analysis.class),
                    new Metrics(
                            rs.getString("provider"),
                            rs.getString("model"),
                            rs.getLong("latency_ms"),
                            rs.getObject("input_tokens", Integer.class),
                            rs.getObject("output_tokens", Integer.class),
                            rs.getLong("cost")));
        } catch (JsonProcessingException e) {
            throw Problem.invalid();
        }
    }

    private Item legacy(java.sql.ResultSet r, int index) throws java.sql.SQLException {
        var item = read(r, index);
        return new Item(
                item.id(),
                item.createdAt(),
                item.mode(),
                item.source(),
                item.text(),
                item.analysis().legacy(),
                item.metrics());
    }

    List<Item> list(int page, int size) {
        if (page < 0 || size < 1 || size > 50)
            throw new Problem(400, "PAGE", "Página ou tamanho inválido.");
        return db.query(
                SELECT + " order by i.created_at desc,i.id desc limit ? offset ?",
                this::legacy,
                size,
                (long) page * size);
    }

    Item detail(UUID id) {
        return db.query(SELECT + " where i.id=?", this::legacy, id).stream()
                .findFirst()
                .orElseThrow(() -> new Problem(404, "NOT_FOUND", "Interação não encontrada."));
    }

    @Transactional
    public void remove(UUID id) {
        lock();
        if (db.queryForObject(
                "select exists(select 1 from interactions i join ideas a on a.id=i.idea_id where"
                        + " i.id=? and a.turns>1)",
                Boolean.class,
                id)) throw new Problem(409, "THREAD", "Exclua a ideia completa na biblioteca.");
        db.update("delete from ideas where id=(select idea_id from interactions where id=?)", id);
    }

    @Transactional
    public void clear() {
        db.update("update local_profile set revision=revision+1 where id=1");
        db.update("delete from ideas");
    }
}
