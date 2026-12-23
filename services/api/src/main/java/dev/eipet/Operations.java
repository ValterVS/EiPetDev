package dev.eipet;

import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.function.Supplier;

@Service
class Operations {
    private final Ledger ledger;
    private final Provider provider;
    private final Pilot pilot;
    private final ConcurrentMap<UUID, FutureTask<Answer<?>>> running = new ConcurrentHashMap<>();

    Operations(Ledger ledger, Provider provider, Pilot pilot) {
        this.ledger = ledger;
        this.provider = provider;
        this.pilot = pilot;
    }

    record Result(Object value, Metrics metrics) {}

    private final ConcurrentMap<UUID, UUID> inFlight = new ConcurrentHashMap<>();

    TurnResult turn(UUID id, String expected, Turn turn, Prepared plan) {
        UUID key = turn.ideaId();
        if (key != null && inFlight.putIfAbsent(key, id) != null)
            throw new Problem(409, "BUSY", "A ideia já tem uma avaliação em curso.");
        try {
            var context = provider.prepare(plan.context());
            return (TurnResult)
                    execute(
                                    id,
                                    expected,
                                    turn.text(),
                                    turn.source(),
                                    null,
                                    new Prepared(
                                            plan.idea(),
                                            plan.revision(),
                                            plan.temporary(),
                                            context))
                            .value();
        } finally {
            if (key != null) inFlight.remove(key, id);
        }
    }

    void cancelIdea(UUID idea) {
        var id = inFlight.get(idea);
        if (id != null) cancel(id);
    }

    Result run(UUID id, String expected, String text, String source, Supplier<byte[]> decode) {
        if (decode == null) provider.checkInput(text);
        return execute(id, expected, text, source, decode, null);
    }

    private Result execute(
            UUID id,
            String expected,
            String text,
            String source,
            Supplier<byte[]> decode,
            Prepared plan) {
        if (!pilot.name().equals(expected))
            throw new Problem(
                    409,
                    "PROVIDER_CHANGED",
                    "Provedor alterado. Atualize o painel antes de enviar.");
        long start = System.nanoTime();
        var payload = new java.util.concurrent.atomic.AtomicReference<byte[]>();
        var task =
                new FutureTask<Answer<?>>(
                        () ->
                                decode == null
                                        ? (plan == null
                                                ? provider.evaluate(text)
                                                : provider.converse(plan.context()))
                                        : provider.transcribe(payload.get()));
        if (running.putIfAbsent(id, task) != null)
            throw new Problem(409, "DUPLICATE", "Pedido em andamento.");
        try {
            if (decode != null) payload.set(decode.get());
            if (task.isCancelled()) throw Problem.cancelled();
            Ticket ticket = ledger.reserve(id, decode != null, plan);
            boolean committed = false;
            Problem failure = null;
            try {
                try {
                    Thread.startVirtualThread(task);
                    Answer<?> answer = task.get(30, TimeUnit.SECONDS);
                    long ms = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start);
                    var result = ledger.complete(ticket, answer, text, source, ms, plan);
                    committed = true;
                    return result;
                } catch (ExecutionException e) {
                    if (e.getCause() instanceof Problem problem) throw problem;
                    throw Problem.invalid();
                } catch (TimeoutException e) {
                    throw new Problem(504, "TIMEOUT", "Prazo da operação excedido.");
                } catch (CancellationException | InterruptedException e) {
                    throw Problem.cancelled();
                }
            } catch (Problem e) {
                failure = e;
                throw e;
            } finally {
                if (!task.isDone()) task.cancel(true);
                if (!committed) {
                    long ms = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start);
                    ledger.abandon(id, task.isCancelled(), failure, ms);
                    if (failure != null)
                        org.slf4j.LoggerFactory.getLogger(Operations.class)
                                .warn(
                                        "operation={} provider={} model={} capability={} error={}"
                                                + " status={} code={} latencyMs={}",
                                        id,
                                        pilot.name(),
                                        ticket.model(),
                                        ticket.audio() ? "transcription" : "evaluation",
                                        failure.code,
                                        failure.externalStatus,
                                        failure.externalCode,
                                        ms);
                }
            }
        } finally {
            running.remove(id, task);
            if (payload.get() != null) Arrays.fill(payload.get(), (byte) 0);
        }
    }

    void cancel(UUID id) {
        var task = running.get(id);
        if (task != null) task.cancel(true);
    }
}
