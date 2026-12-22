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

record Ticket(UUID id, long revision, boolean audio, String model) {}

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
    private long lock() {
        return db.queryForObject(
                "select revision from local_profile where id=1 for update", Long.class);
    }

    @Transactional
    public Ticket reserve(UUID id, boolean audio) {
        long revision = lock();
        long price = pilot.reserve(audio);
        if (db.queryForObject(
                "select exists(select 1 from operations where id=?)", Boolean.class, id))
            throw new Problem(409, "DUPLICATE", "Este pedido já foi registrado.");
        if (price > 0 && price + usage().committedMicroUsd() > pilot.limit())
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
        return new Ticket(id, enabled() ? revision : -1, audio, model);
    }

    @Transactional
    public Metrics finish(Ticket ticket, Answer<?> answer, String text, String source, long ms) {
        long current = lock();
        long cost = pilot.estimate(ticket.audio(), answer);
        int rows =
                db.update(
                        """
update operations set status='success', cost=?, input_tokens=?, output_tokens=?, latency_ms=?
where id=? and status='reserved'
""",
                        cost,
                        answer.inputTokens(),
                        answer.outputTokens(),
                        ms,
                        ticket.id());
        if (rows != 1) throw Problem.cancelled();
        if (!ticket.audio() && current == ticket.revision() && enabled()) {
            try {
                db.update(
                        """
                        insert into interactions(id,mode,source,phrase,analysis)
                        values(?,'idea',?,?,?::jsonb)
                        """,
                        ticket.id(),
                        source,
                        text,
                        mapper.writeValueAsString(answer.value()));
            } catch (JsonProcessingException e) {
                throw Problem.invalid();
            }
        }
        return new Metrics(
                pilot.name(),
                ticket.model(),
                ms,
                answer.inputTokens(),
                answer.outputTokens(),
                cost);
    }

    void abandon(UUID id, boolean cancelled) {
        db.update(
                "update operations set status=? where id=? and status='reserved'",
                cancelled ? "cancelled" : "unknown",
                id);
    }

    private static final String SELECT =
            """
            select i.*, o.provider,o.model,o.latency_ms,o.input_tokens,o.output_tokens,o.cost
            from interactions i join operations o using(id)
            """;

    private Item read(java.sql.ResultSet rs, int row) throws java.sql.SQLException {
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

    List<Item> list(int page, int size) {
        if (page < 0 || size < 1 || size > 50)
            throw new Problem(400, "PAGE", "Página ou tamanho inválido.");
        return db.query(
                SELECT + " order by i.created_at desc,i.id desc limit ? offset ?",
                this::read,
                size,
                (long) page * size);
    }

    Item detail(UUID id) {
        return db.query(SELECT + " where i.id=?", this::read, id).stream()
                .findFirst()
                .orElseThrow(() -> new Problem(404, "NOT_FOUND", "Interação não encontrada."));
    }

    void remove(UUID id) {
        db.update("delete from interactions where id=?", id);
    }

    @Transactional
    public void clear() {
        db.update("update local_profile set revision=revision+1 where id=1");
        db.update("delete from interactions");
    }
}
