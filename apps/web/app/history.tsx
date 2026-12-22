import { BookOpen, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { Reply } from "./api";
import { api, type Item, type Metrics } from "./api";

export function money(micro: number) {
  return `US$ ${(micro / 1000000).toFixed(6).replace(".", ",")}`;
}
export function Detail({ analysis, metrics }: { analysis: Reply; metrics: Metrics }) {
  return (
    <div className="detail">
      <h2>{analysis.title}</h2>
      <p>{analysis.summary}</p>
      <p>{analysis.assessment}</p>
      <div className="insights">
        {(
          [
            ["Pontos fortes", analysis.strengths],
            ["Riscos", analysis.risks],
            ["Hipóteses", analysis.hypotheses],
          ] as const
        ).map(([label, items]) => (
          <div key={label}>
            <strong>{label}</strong>
            <ul>
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <strong>Próximo passo</strong>
      <p>{analysis.nextAction}</p>
      {analysis.question && <p>{analysis.question}</p>}
      <small>
        {metrics.provider === "simulated" ? "Simulado" : "OpenAI"} · {metrics.model} ·{" "}
        {metrics.latencyMs} ms
        {metrics.inputTokens !== null && ` · ${metrics.inputTokens} tokens de entrada`}
        {metrics.outputTokens !== null && ` · ${metrics.outputTokens} de saída`} ·{" "}
        {money(metrics.costMicroUsd)}
      </small>
    </div>
  );
}

export function Saved({ refresh, offline }: { refresh: number; offline: boolean }) {
  const [page, setPage] = useState(0);
  const [revision, reload] = useState(0);
  const [items, setItems] = useState<Item[]>([]);
  const [selected, select] = useState<Item>();
  const [enabled, enable] = useState<boolean>();
  const [failure, fail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [spent, setSpent] = useState("");
  const historyPath = `/history?page=${page}&size=5`;
  useEffect(() => {
    if (offline) return;
    if (refresh || revision) select(undefined);
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]);
    async function load() {
      try {
        const [prefs, list, usage] = await Promise.all([
          api("/settings", "Settings", { signal }),
          api(historyPath, "History", { signal }),
          api("/usage", "Usage", { signal }),
        ]);
        if (controller.signal.aborted) return;
        fail(false);
        enable(prefs.historyEnabled);
        setItems(list);
        setSpent(
          usage.limitMicroUsd
            ? `Comprometido: ${money(usage.committedMicroUsd)} de ${money(usage.limitMicroUsd)} · Em aberto: ${money(usage.uncertainMicroUsd)}`
            : "",
        );
      } catch {
        if (!controller.signal.aborted) fail(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [historyPath, refresh, revision, offline]);
  async function update(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      select(undefined);
      setPage(0);
      reload((n) => n + 1);
    } catch {
      fail(true);
    } finally {
      setBusy(false);
    }
  }
  async function show(id: string) {
    setBusy(true);
    try {
      select(await api(`/history/${id}`, "Item"));
    } catch {
      fail(true);
    } finally {
      setBusy(false);
    }
  }
  const disabled = offline || busy;
  return (
    <section className="card history saved">
      <div className="row">
        <h2>
          <BookOpen />
          Ideias salvas
        </h2>
        <button
          type="button"
          className="clear"
          disabled={disabled || (!items.length && !page)}
          onClick={() => {
            if (window.confirm("Excluir permanentemente todas as ideias salvas?"))
              void update(() => api("/history?confirm=DELETE", "None", { method: "DELETE" }));
          }}
        >
          <Trash2 />
          Excluir tudo
        </button>
      </div>
      <label className="privacy">
        <input
          type="checkbox"
          checked={enabled ?? false}
          disabled={disabled || enabled === undefined}
          onChange={() =>
            void update(() =>
              api("/settings", "Settings", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ historyEnabled: !enabled }),
              }),
            )
          }
        />
        Salvar histórico neste computador
      </label>
      {enabled === false && (
        <p>Novas avaliações não serão salvas. As anteriores continuam disponíveis.</p>
      )}
      {spent && <p>{spent}</p>}
      {failure && (
        <p role="alert" className="failure">
          Falha ao acessar histórico.{" "}
          <button type="button" onClick={() => reload((n) => n + 1)}>
            Tentar novamente
          </button>
        </p>
      )}
      {!items.length && !failure && <p>Nenhuma ideia nesta página.</p>}
      {items.map((item) => (
        <div className="row savedRow" key={item.id}>
          <button
            type="button"
            disabled={disabled}
            onClick={() => (selected?.id === item.id ? select(undefined) : void show(item.id))}
          >
            {item.text}
          </button>
          <time>{new Date(item.createdAt).toLocaleDateString("pt-BR")}</time>
          <button
            type="button"
            disabled={disabled}
            className="icon"
            aria-label="Excluir ideia"
            onClick={() =>
              void update(() => api(`/history/${item.id}`, "None", { method: "DELETE" }))
            }
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {selected && (
        <div className="stored">
          <p>{selected.text}</p>
          <Detail analysis={selected.analysis} metrics={selected.metrics} />
        </div>
      )}
      {(page > 0 || items.length === 5) && (
        <div className="row">
          <button
            type="button"
            disabled={disabled || page === 0}
            onClick={() => {
              select(undefined);
              setPage(page - 1);
            }}
          >
            <ChevronLeft />
            Anterior
          </button>
          <span>Página {page + 1}</span>
          <button
            type="button"
            disabled={disabled || items.length < 5}
            onClick={() => {
              select(undefined);
              setPage(page + 1);
            }}
          >
            Próxima
            <ChevronRight />
          </button>
        </div>
      )}
    </section>
  );
}
