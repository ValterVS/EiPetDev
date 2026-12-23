import { BookOpen, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { Accounting, Reply } from "./api";
import { api, type Idea, type Metrics, type Stage, type Thread } from "./api";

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

const labels = {
  goal: "Objetivo",
  audience: "Público",
  problem: "Problema",
  solution: "Solução",
  differences: "Diferenciais",
  risks: "Riscos",
  hypotheses: "Hipóteses",
  decisions: "Decisões",
  pending: "Em aberto",
  next: "Próximo passo",
};
const stages = {
  new: "Nova",
  exploring: "Em exploração",
  validating: "Em validação",
  mature: "Amadurecida",
  archived: "Arquivada",
};
const options = Object.entries(stages).map(([key, label]) => (
  <option key={key} value={key}>
    {label}
  </option>
));
export function Conversation({ thread }: { thread: Thread }) {
  const { idea, items } = thread;
  return (
    <section id="conversa" className="card history conversation" aria-label="Conversa da ideia">
      <h2>{idea.title}</h2>
      <details className="memory">
        <summary>Resumo evolutivo · {idea.id ? stages[idea.stage] : "Temporária"}</summary>
        <p>Resumo derivado das avaliações. Confira as decisões na conversa.</p>
        <dl>
          {(Object.keys(labels) as (keyof typeof labels)[]).map(
            (key) =>
              idea.memory[key] && (
                <div key={key}>
                  <dt>{labels[key]}</dt>
                  <dd>{idea.memory[key]}</dd>
                </div>
              ),
          )}
        </dl>
      </details>
      {items.map((item, i) => (
        <article key={item.id}>
          <small>
            {i + 1} · {new Date(item.createdAt).toLocaleString("pt-BR")} ·{" "}
            {item.source === "voice" ? "Voz" : "Texto"}
          </small>
          <p className="message">
            <strong>Você</strong> {item.text}
          </p>
          <p>
            <strong>EiPet</strong> {item.analysis.speech}
          </p>
          <details open={i === items.length - 1}>
            <summary>Análise da interação {i + 1}</summary>
            <Detail analysis={item.analysis} metrics={item.metrics} />
          </details>
        </article>
      ))}
    </section>
  );
}

export function Consumption({ data, thread }: { data: Accounting; thread?: Thread }) {
  const { limitMicroUsd: limit, committedMicroUsd: used } = data;
  const alert = [100, 80, 50].find((n) => limit > 0 && 100 * used >= limit * n);
  const items = thread?.items ?? [];
  const tokens = (field: "inputTokens" | "outputTokens") =>
    items.some((i) => i.metrics[field] !== null)
      ? items.reduce((sum, i) => sum + (i.metrics[field] ?? 0), 0)
      : "—";
  return (
    <div className="consumption">
      {alert && <p role="alert">O comprometimento atingiu {alert}% do orçamento.</p>}
      <details open={limit > 0}>
        <summary>
          Consumo local ·{" "}
          {limit
            ? `Saldo ${money(data.availableMicroUsd)} de ${money(limit)}`
            : "Simulação · pagamentos desativados"}
        </summary>
        <p>
          Comprometido {money(used)} · Concluído {money(data.completedMicroUsd)} · Em reserva{" "}
          {money(data.reservedMicroUsd)} · Incerto {money(data.uncertainMicroUsd)}
        </p>
        <p>
          Tetos por operação · Avaliação {money(data.evaluationCap)} · Transcrição{" "}
          {money(data.transcriptionCap)}
        </p>
        {thread && (
          <p>
            Ideia ativa · Avaliações{" "}
            {money(items.reduce((sum, i) => sum + i.metrics.costMicroUsd, 0))} ·{" "}
            {tokens("inputTokens")} tokens de entrada / {tokens("outputTokens")} de saída
          </p>
        )}
        {data.groups.map((g) => (
          <p key={JSON.stringify([g.provider, g.model, g.capability])}>
            {g.provider} · {g.model} · {g.capability === "evaluation" ? "Avaliação" : "Transcrição"}{" "}
            · {money(g.committed)} · {g.inputs ?? "—"} tokens de entrada / {g.outputs ?? "—"} de
            saída
          </p>
        ))}
        <p>
          Estimativas locais e tokens informados pelo provedor. Reservas incluem margens de
          segurança. Cobrança externa sem verificação.
        </p>
      </details>
    </div>
  );
}
type LibraryProps = {
  refresh: number;
  offline: boolean;
  locked: boolean;
  processing: boolean;
  active?: Thread;
  select: (next?: Thread) => void;
  enabled?: boolean;
  enable: (value: boolean) => void;
};
export function Saved({
  refresh,
  offline,
  locked,
  processing,
  active,
  select,
  enabled,
  enable,
}: LibraryProps) {
  const [page, setPage] = useState(0);
  const [query, search] = useState("");
  const [stage, filter] = useState("");
  const [revision, reload] = useState(0);
  const [items, setItems] = useState<Idea[]>([]);
  const [editing, edit] = useState<Idea>();
  const [failure, fail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [spent, setSpent] = useState<Accounting>();
  const historyPath = `/ideas?page=${page}&q=${encodeURIComponent(query)}&stage=${stage}`;
  useEffect(() => {
    if (offline) return;
    if (refresh || revision) edit(undefined);
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]);
    async function load() {
      try {
        const [prefs, list, usage] = await Promise.all([
          api("/settings", "Settings", { signal }),
          api(historyPath, "Library", { signal }),
          api("/accounting", "Accounting", { signal }),
        ]);
        if (controller.signal.aborted) return;
        fail(false);
        enable(prefs.historyEnabled);
        setItems(list);
        setSpent(usage);
      } catch {
        if (!controller.signal.aborted) fail(true);
      }
    }
    void load();
    const timer = processing
      ? setInterval(async () => {
          try {
            const data = await api("/accounting", "Accounting", {
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(2500)]),
            });
            if (!controller.signal.aborted) setSpent(data);
          } catch {
            if (!controller.signal.aborted) setSpent(undefined);
          }
        }, 3000)
      : undefined;
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [historyPath, refresh, revision, offline, enable, processing]);
  async function update(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      edit(undefined);
      setPage(0);
      reload((n) => n + 1);
    } catch {
      fail(true);
    } finally {
      setBusy(false);
    }
  }
  function save(item: Idea) {
    void update(async () => {
      const idea = await api(`/ideas/${item.id}`, "Idea", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: item.version, title: item.title, stage: item.stage }),
      });
      if (active && active.idea.id === idea.id) select({ ...active, idea });
    });
  }
  const disabled = offline || busy;
  const blocked = disabled || locked;
  return (
    <section id="biblioteca" className="card history saved" aria-label="Biblioteca de ideias">
      <div className="row">
        <h2>
          <BookOpen /> Ideias salvas
        </h2>
        <button
          type="button"
          className="clear"
          disabled={disabled || (!items.length && !page && !query && !stage)}
          onClick={() => {
            if (
              window.confirm(
                "Excluir permanentemente todas as ideias salvas, inclusive as fora do filtro?",
              )
            )
              void update(async () => {
                await api("/history?confirm=DELETE", "None", { method: "DELETE" });
                select();
              });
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
            void update(async () => {
              const prefs = await api("/settings", "Settings", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ historyEnabled: !enabled }),
              });
              enable(prefs.historyEnabled);
            })
          }
        />
        Salvar histórico neste computador
      </label>
      {enabled === false && (
        <p>Novas avaliações não serão salvas. As anteriores continuam disponíveis.</p>
      )}
      {active?.idea.id === null && (
        <p>
          Esta conversa é temporária mesmo se você reativar o histórico. Ao trocar de ideia ou
          recarregar, ela será descartada.
        </p>
      )}
      {spent && <Consumption data={spent} thread={active} />}
      {failure && (
        <p role="alert" className="failure">
          Falha ao acessar histórico.{" "}
          <button
            type="button"
            onClick={() => {
              edit(undefined);
              reload((n) => n + 1);
            }}
          >
            Tentar novamente
          </button>
        </p>
      )}
      <div className="filters">
        <input
          aria-label="Pesquisar ideias"
          type="search"
          placeholder="Pesquisar ideias"
          maxLength={100}
          value={query}
          disabled={offline}
          onChange={(event) => {
            search(event.target.value);
            setPage(0);
          }}
        />
        <select
          aria-label="Filtrar por etapa"
          value={stage}
          disabled={offline}
          onChange={(event) => {
            filter(event.target.value);
            setPage(0);
          }}
        >
          <option value="">Todas as etapas</option>
          {options}
        </select>
      </div>
      {!items.length && !failure && <p>Nenhuma ideia nesta página.</p>}
      {items.map((item) => (
        <div className="row savedRow" key={item.id} data-selected={active?.idea.id === item.id}>
          {editing?.id === item.id ? (
            <form
              className="filters"
              onSubmit={(e) => {
                e.preventDefault();
                save(editing);
              }}
            >
              <input
                aria-label="Título da ideia"
                required
                maxLength={80}
                value={editing.title}
                onChange={(e) => edit({ ...editing, title: e.target.value })}
              />
              <select
                aria-label="Etapa da ideia"
                value={editing.stage}
                onChange={(e) => edit({ ...editing, stage: e.target.value as Stage })}
              >
                {options}
              </select>
              <button type="submit" disabled={blocked || !editing.title.trim()}>
                Salvar
              </button>
              <button type="button" onClick={() => edit(undefined)}>
                Cancelar
              </button>
            </form>
          ) : (
            <>
              <button
                type="button"
                disabled={blocked}
                aria-label={item.title}
                onClick={() =>
                  void update(async () => {
                    const thread = await api(`/ideas/${item.id}`, "Thread");
                    select(thread);
                    document.querySelector(".interaction")?.scrollIntoView({ block: "center" });
                  })
                }
              >
                <strong>{item.title}</strong>
                <small>
                  {stages[item.stage]} · {item.turns}{" "}
                  {item.turns === 1 ? "interação" : "interações"} ·{" "}
                  {new Date(item.updatedAt).toLocaleString("pt-BR")}
                </small>
                <span>{item.memory.solution || item.memory.goal}</span>
              </button>
              <button type="button" className="clear" disabled={blocked} onClick={() => edit(item)}>
                Editar
              </button>
              <button
                type="button"
                className="clear"
                disabled={blocked}
                onClick={() =>
                  save({ ...item, stage: item.stage === "archived" ? "exploring" : "archived" })
                }
              >
                {item.stage === "archived" ? "Reativar" : "Arquivar"}
              </button>
              <button
                type="button"
                disabled={disabled}
                className="icon"
                aria-label="Excluir ideia"
                onClick={() => {
                  if (window.confirm(`Excluir “${item.title}” e toda a conversa?`))
                    void update(async () => {
                      await api(
                        `/ideas/${item.id}?version=${item.version}&confirm=DELETE`,
                        "None",
                        { method: "DELETE" },
                      );
                      if (active?.idea.id === item.id) select();
                    });
                }}
              >
                <Trash2 />
              </button>
            </>
          )}
        </div>
      ))}
      {(page > 0 || items.length === 10) && (
        <div className="row">
          <button type="button" disabled={disabled || page === 0} onClick={() => setPage(page - 1)}>
            <ChevronLeft />
            Anterior
          </button>
          <span>Página {page + 1}</span>
          <button
            type="button"
            disabled={disabled || items.length < 10}
            onClick={() => setPage(page + 1)}
          >
            Próxima
            <ChevronRight />
          </button>
        </div>
      )}
    </section>
  );
}
