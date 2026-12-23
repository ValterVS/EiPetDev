# ADR 003 — Uma conversa para cada ideia

Aceita para a Etapa 02.1. Complementa a ADR 002. O piloto relatou falas muito curtas e dificuldade para continuar uma avaliação. A unidade de navegação passa a ser a ideia. Uma troca confirmada reúne mensagem, origem, análise, fala e referência à operação. O histórico completo continua disponível localmente.

## Identidade e ciclo de vida

A migração Flyway V2 cria ideas, inclui idea_id e turn em interactions, acrescenta metadados técnicos opcionais a operations e cria uma ideia por avaliação anterior com o mesmo UUID e data. Os dados do resumo inicial vêm do texto e da análise existentes. Não há chamada ao modelo nem alteração dos custos. O índice único de ordem por ideia e a exclusão em cascata protegem a integridade. O título e a etapa podem mudar sem alterar a data da última interação. A etapa inicial é new, passa a exploring na continuidade e as demais mudanças são explícitas.

O backend obtém um retrato consistente da ideia e lê até três pares recentes de 240 pontos de código por lado. O original e cada nova mensagem têm até 1.000. A memória contém objetivo, público, problema, solução, diferenciais, riscos, hipóteses, decisões, pendências e próximo passo. Cada campo admite 240 pontos de código, exceto decisões com 480. Desconhecidos ficam vazios. A saída nova exige objetivo e próximo passo. A memória é derivada e pode errar. Confira sempre a conversa. O usuário pode corrigir premissas na próxima mensagem.

## Contexto e contrato

Ideas prepara o contexto. Evaluator oferece prepare e converse. O provedor simulado reconhece padrões em português e exemplifica continuidade, sem compreensão semântica garantida. O adaptador OpenAI usa uma única Responses API com analysis e memory na mesma saída. A v3 envia apenas estrutura, campos obrigatórios, tipos, enums e objetos fechados ao modelo. Validação de tamanhos, grupos, valores permitidos e conteúdo obrigatório ocorre no backend. Uma atualização que apague todas as decisões anteriores é recusada. A simulação e a IA podem resumir detalhes de decisões antigas de formas diferentes. As mensagens originais permanecem consultáveis.

O SDK recebe a mensagem inicial apenas uma vez. Nas continuações, recebe descrição, memória, pares recentes e nova mensagem. A estimativa local mede o JSON UTF-8 com instruções, esquema, modelo, parâmetros e dados, soma 512 de margem e usa um token por byte como aproximação conservadora. Se exceder 10.000, descarta o par mais antigo por vez. Se ainda exceder, retorna 413 antes da reserva. Nenhuma redução automática da descrição ou das decisões para caber. O limite de saída de 2.400 tokens inclui raciocínio e toda a resposta. Uma saída incompleta é inválida, sem reenvio ou segunda chamada de resumo. A validação real de qualidade e custo continua pendente.

## Concorrência e privacidade

Uma avaliação por ideia em voo em uma instância. A revisão do perfil e a versão da ideia são conferidas sob o lock curto de local_profile na reserva. Na conclusão, uma alteração de privacidade impede salvar. Uma ideia excluída ou modificada invalida a escrita. A conclusão grava mensagem, resumo, versão e custo em transação. Não há lock durante a inferência. Uma transação abortada preserva a reserva conservadora. O cancelamento do SDK e a interrupção externa são de melhor esforço.

No modo temporário, a página conserva a conversa na memória React. A API aceita o contexto temporário somente sem ID persistente e com a marca temporary. Um turno temporário baseado em uma ideia existente lê o contexto do banco e devolve uma cópia sem ID. A partir dela as continuações usam session. A preferência do servidor prevalece contra qualquer tentativa de salvar com histórico desligado. Consulte a [política de privacidade](../privacidade.md).

## Complemento de eficiência

O teto acumulado de US$ 1,00 inclui operações antigas. O cálculo usa o limite integral de entrada configurado, o limite de saída específico da operação e os [tetos independentes do piloto](../piloto.md). O mesmo seletor determinístico define a saída da reserva e da requisição. Sem uso final confiável o ticket mantém o valor reservado. O servidor elimina apenas duplicações literais da descrição e preserva o contrato de memória e fala. O GET /api/v3/accounting acrescenta evaluationCap, transcriptionCap e groups com comprometimento e tokens disponíveis por provedor, modelo e capacidade em todo o ledger. O painel soma as avaliações da ideia ativa a partir das interações carregadas. A transcrição antecede a escolha do texto final e fica no total por modelo, sem associação retroativa a uma ideia.
