package dev.eipet;

import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

record Session(String original, Memory memory, List<Recent> recent) {
    Session {
        Analysis.check(original, 1000);
        if (memory == null
                || recent == null
                || recent.size() > 3
                || recent.stream().anyMatch(java.util.Objects::isNull)) throw Problem.invalid();
    }
}

record Turn(
        String text, String source, UUID ideaId, int version, boolean temporary, Session session) {
    Turn {
        Analysis.check(text, 1000);
        if (!Set.of("voice", "text").contains(source)
                || version < 0
                || (ideaId == null) != (version == 0)
                || session != null && (!temporary || ideaId != null)) throw Problem.invalid();
    }
}

record Prepared(Idea idea, long revision, boolean temporary, Context context) {}

record ThreadView(Idea idea, List<Item> items) {}

record TurnResult(Idea idea, Item item) {}

@Service
class Ideas {
    private final JdbcTemplate db;
    private final Ledger ledger;
    private final ObjectMapper mapper;
    private static final Set<String> STAGES =
            Set.of("new", "exploring", "validating", "mature", "archived");

    Ideas(JdbcTemplate db, Ledger ledger, ObjectMapper mapper) {
        this.db = db;
        this.ledger = ledger;
        this.mapper = mapper;
    }

    private Idea read(java.sql.ResultSet r, int index) throws java.sql.SQLException {
        try {
            return new Idea(
                    r.getObject("id", UUID.class),
                    r.getString("title"),
                    r.getString("original"),
                    mapper.readValue(r.getString("memory"), Memory.class),
                    r.getString("stage"),
                    r.getInt("version"),
                    r.getInt("turns"),
                    r.getTimestamp("created_at").toInstant(),
                    r.getTimestamp("updated_at").toInstant());
        } catch (java.io.IOException e) {
            throw Problem.invalid();
        }
    }

    List<Idea> list(String q, String stage, int page) {
        if (page < 0
                || q.codePointCount(0, q.length()) > 100
                || !stage.isEmpty() && !STAGES.contains(stage))
            throw new Problem(400, "FILTER", "Confira a etapa, a busca e a página.");
        return db.query(
                """
                select * from ideas where (?='' or stage=?) and
                strpos(lower(title||' '||original||' '||(memory->>'goal')), lower(?))>0
                order by updated_at desc,id desc limit 10 offset ?
                """,
                this::read,
                stage,
                stage,
                q.strip(),
                (long) page * 10);
    }

    private Idea get(UUID id) {
        return db.query("select * from ideas where id=?", this::read, id).stream()
                .findFirst()
                .orElseThrow(() -> new Problem(404, "NOT_FOUND", "Ideia não encontrada."));
    }

    @Transactional(isolation = Isolation.REPEATABLE_READ, readOnly = true)
    public ThreadView view(UUID id) {
        return new ThreadView(
                get(id),
                db.query(Ledger.SELECT + " where i.idea_id=? order by turn", ledger::read, id));
    }

    @Transactional(isolation = Isolation.REPEATABLE_READ, readOnly = true)
    public Prepared prepare(Turn turn) {
        long revision =
                db.queryForObject("select revision from local_profile where id=1", Long.class);
        Idea idea = null;
        var session = turn.session();
        String original = session == null ? turn.text() : session.original();
        Memory memory = session == null ? null : session.memory();
        List<Recent> recent = session == null ? List.of() : session.recent();
        if (turn.ideaId() != null) {
            idea = get(turn.ideaId());
            idea.check(turn.version());
            if (idea.stage().equals("archived"))
                throw new Problem(409, "ARCHIVED", "Reative a ideia antes de continuar.");
            original = idea.original();
            memory = idea.memory();
            recent =
                    db.query(
                                    """
select left(phrase,240),left(analysis->>'speech',240) from interactions
where idea_id=? order by turn desc limit 3
""",
                                    (r, n) -> new Recent(r.getString(1), r.getString(2)),
                                    idea.id())
                            .reversed();
        }
        return new Prepared(
                idea,
                revision,
                turn.temporary() || !ledger.enabled(),
                new Context(original, memory, recent, turn.text()));
    }

    @Transactional
    public Idea edit(UUID id, String title, String stage, int version) {
        if (title == null
                || title.isBlank()
                || title.codePointCount(0, title.length()) > 80
                || stage == null
                || !STAGES.contains(stage))
            throw new Problem(400, "EDIT", "Confira o título e a etapa.");
        ledger.lock();
        get(id).check(version);
        db.update(
                "update ideas set title=?,stage=?,version=version+1 where id=?",
                title.strip(),
                stage,
                id);
        return get(id);
    }

    @Transactional
    public void delete(UUID id, int version) {
        ledger.lock();
        get(id).check(version);
        db.update("delete from ideas where id=?", id);
    }

    // O chamador mantém o lock do perfil e a transação de conclusão.
    static TurnResult finish(
            JdbcTemplate db,
            ObjectMapper mapper,
            Prepared plan,
            UUID id,
            String text,
            String source,
            Conversation result,
            Metrics metrics,
            boolean save) {
        Idea prior = plan.idea();
        var analysis = result.analysis();
        int count = prior == null ? 1 : prior.turns() + 1;
        String stage =
                prior == null ? "new" : prior.stage().equals("new") ? "exploring" : prior.stage();
        var now = Instant.now();
        UUID key = prior == null ? id : prior.id();
        var idea =
                new Idea(
                        save ? key : null,
                        prior == null ? analysis.title() : prior.title(),
                        plan.context().original(),
                        result.memory(),
                        stage,
                        !save ? 0 : prior == null ? 1 : prior.version() + 1,
                        count,
                        prior == null ? now : prior.createdAt(),
                        now);
        if (prior != null
                && !db.queryForObject(
                        "select exists(select 1 from ideas where id=? and version=?)",
                        Boolean.class,
                        key,
                        prior.version())) throw Problem.cancelled();
        if (save)
            try {
                var memory = mapper.writeValueAsString(idea.memory());
                db.update(
                        "update local_profile set bond=least(bond+1,1000000) where id=1 and"
                            + " history_enabled");
                var stamp = java.sql.Timestamp.from(now);
                if (prior == null)
                    db.update(
                            "insert into"
                                    + " ideas(id,title,original,memory,stage,created_at,updated_at)"
                                    + " values(?,?,?,?::jsonb,?,?,?)",
                            key,
                            idea.title(),
                            idea.original(),
                            memory,
                            stage,
                            stamp,
                            stamp);
                else
                    db.update(
                            "update ideas set"
                                + " memory=?::jsonb,stage=?,updated_at=?,turns=?,version=version+1"
                                + " where id=?",
                            memory,
                            stage,
                            stamp,
                            count,
                            key);
                db.update(
                        "insert into"
                            + " interactions(id,mode,source,phrase,analysis,idea_id,turn,created_at)"
                            + " values(?,'idea',?,?,?::jsonb,?,?,?)",
                        id,
                        source,
                        text,
                        mapper.writeValueAsString(analysis),
                        key,
                        count,
                        stamp);
            } catch (java.io.IOException e) {
                throw Problem.invalid();
            }
        return new TurnResult(idea, new Item(id, now, "idea", source, text, analysis, metrics));
    }
}
