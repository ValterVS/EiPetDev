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

    Result run(UUID id, String expected, String text, String source, Supplier<byte[]> decode) {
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
                                        ? provider.evaluate(text)
                                        : provider.transcribe(payload.get()));
        if (running.putIfAbsent(id, task) != null)
            throw new Problem(409, "DUPLICATE", "Pedido em andamento.");
        try {
            if (decode != null) payload.set(decode.get());
            if (task.isCancelled()) throw Problem.cancelled();
            Ticket ticket = ledger.reserve(id, decode != null);
            boolean committed = false;
            try {
                Thread.startVirtualThread(task);
                Answer<?> answer = task.get(30, TimeUnit.SECONDS);
                long ms = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start);
                var result =
                        new Result(answer.value(), ledger.finish(ticket, answer, text, source, ms));
                committed = true;
                return result;
            } catch (ExecutionException e) {
                if (e.getCause() instanceof Problem problem) throw problem;
                throw Problem.invalid();
            } catch (TimeoutException e) {
                throw new Problem(504, "TIMEOUT", "Prazo da operação excedido.");
            } catch (CancellationException | InterruptedException e) {
                throw Problem.cancelled();
            } finally {
                if (!task.isDone()) task.cancel(true);
                if (!committed) ledger.abandon(id, task.isCancelled());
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
