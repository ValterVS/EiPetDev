package dev.eipet;

import static dev.eipet.Context.clip;

import java.util.List;
import java.util.Locale;

final class SimulatedConversation {
    static Conversation respond(Context c, Analysis base) {
        String note = clip(c.message(), 90);
        String lower = c.message().toLowerCase(Locale.ROOT);
        Memory before = c.memory();
        boolean first = before == null;
        var m = first ? Memory.seed(c.original(), base) : before;
        String focus = "“" + clip(c.original(), 58) + "”";
        String problem = m.problem();
        String audience = m.audience(),
                decisions = m.decisions(),
                solution = m.solution(),
                differences = m.differences();
        String risk = m.risks(), hypothesis = m.hypotheses(), action = m.next(), question = null;
        String point;
        String strength = base.strengths().getFirst();
        if (lower.matches("(?s).*(problema|dificuldade|não consigo|preciso).*")) problem = note;
        if (first) {
            point =
                    "Para testar "
                            + focus
                            + ", escolha uma situação em que alguém precise disso hoje.";
            if (lower.matches("(?s).*(programador|desenvolvedor|repositório).*")) {
                point = "Em " + focus + ", comece por uma tarefa que já aparece no repositório.";
                action = "Compare uma lista manual com uma sugestão a partir das issues abertas.";
                risk = "Sugestões duplicadas podem aumentar a distração.";
                question = "Você pensa em uso individual ou por equipes?";
            } else question = "Quem enfrentou esse problema mais recentemente?";
        } else if (lower.matches(
                "(?s).*(mudar|trocar|agora quero|em vez|decidi|vamos usar|prefiro).*")) {
            decisions = decisions.isEmpty() ? note : clip(decisions, 380) + " · " + note;
            solution = note;
            point =
                    "Vamos testar “"
                            + note
                            + "”"
                            + (audience.isEmpty()
                                    ? " nesse cenário"
                                    : " com o público “" + clip(audience, 60) + "”")
                            + ".";
            risk = "Resultados do cenário anterior podem não valer para a mudança.";
            action =
                    lower.contains("issues")
                            ? "Compare as prioridades sugeridas com a ordem escolhida pela equipe."
                                    + " Observe se alguma tarefa importante ficou de fora."
                            : "Repita o mesmo teste com a nova premissa e registre o que mudou.";
            question = "Qual resultado faria você reconsiderar essa mudança?";
        } else if (lower.matches("(?s).*(discord|não concord|contesto|não faz sentido).*")) {
            point = "Vamos reexaminar o risco de " + focus + " à luz de “" + note + "”.";
            hypothesis = "A objeção pode invalidar a preocupação anterior.";
            action = "Compare um caso que sustente a objeção com outro em que o risco apareceu.";
            question = "Que observação resolveria essa dúvida?";
        } else if (lower.matches("(?s).*(alternativa|outra opção|outro caminho).*")) {
            differences = "Compare atendimento manual e protótipo de autosserviço.";
            point = "Para " + focus + ", há dois caminhos. " + differences;
            risk = "Um teste assistido pode esconder dificuldades de uso.";
            action = "Dê a mesma tarefa nos dois formatos e anote os pedidos de ajuda.";
        } else if (lower.matches("(?s).*(aprofund|detalh|explique|como testar).*")) {
            point = "Vamos detalhar o próximo passo de " + focus + ". " + m.next();
            risk = "Dar pistas durante o teste pode distorcer a observação.";
            action =
                    "Observe uma tentativa sem ajuda. Registre onde a pessoa parou e repita com uma"
                            + " única mudança.";
        } else if (lower.endsWith("?")) {
            point =
                    "Para decidir sobre “"
                            + note
                            + "”, use o objetivo de "
                            + focus
                            + " como critério.";
            action = "Compare o esforço de uma tarefa com e sem a proposta.";
        } else if (!m.pending().isEmpty()) {
            if (m.pending().startsWith("Quem") || m.pending().contains("individual"))
                audience = note;
            point = "Você respondeu “" + note + "” a “" + clip(m.pending(), 85) + "”.";
            action = "Use esse recorte para observar um caso concreto de " + focus + ".";
            hypothesis = "O problema pode ocorrer no contexto descrito em “" + note + "”.";
        } else {
            point = "Para " + focus + ", vale incorporar “" + note + "” ao teste.";
            action = "Compare o resultado com e sem esse detalhe.";
            question = "Qual diferença seria importante para quem usa?";
        }
        var speech =
                point
                        + " "
                        + action
                        + (first || point.contains("detalhar") ? " " + risk : "")
                        + (question == null ? "" : " " + question);
        var analysis =
                new Analysis(
                        clip(c.original(), 48),
                        "Relato: " + note,
                        point,
                        List.of(strength),
                        List.of(clip(risk, 180)),
                        List.of(clip(hypothesis, 180)),
                        action,
                        question,
                        clip(speech, 900),
                        question == null ? "thoughtful" : "curious",
                        first ? "sparkle" : "nod");
        return new Conversation(
                analysis,
                new Memory(
                        m.goal(),
                        audience,
                        problem,
                        solution,
                        differences,
                        risk,
                        hypothesis,
                        decisions,
                        question == null ? "" : question,
                        action));
    }
}
