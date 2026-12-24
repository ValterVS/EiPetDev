# Arquitetura e protocolo

O navegador conversa por REST com o Spring Boot. O servidor é o único responsável por seleção de provedor, chave, validação do áudio, orçamento e persistência. O cliente valida respostas com Ajv usando o [OpenAPI v2](../../packages/contracts/openapi.v2.json). O Maven inclui o mesmo arquivo no JAR para fornecer o esquema Analysis à Responses API. O backend valida campos, enumerações e tamanhos na criação do objeto. Playwright compara respostas em execução com os três contratos.

## Ciclo

1. O painel sai de booting para idle e consulta prontidão e capacidades. A sondagem se repete em repouso a cada 10 s. O modo offline interrompe a rede de simulação.
2. Edição manual usa listening. A opção de voz percorre requesting, recording, transcribing e review. Só a confirmação explícita produz uma avaliação. Os dois caminhos aceitam até 1.000 pontos de código.
3. Em thinking o cliente bloqueia duplicação. A API confere X-Provider e uma Idempotency-Key UUID, reserva o custo, chama o adaptador fora da transação e finaliza resultado e histórico em transação curta. A chave só pode ser usada uma vez. Repetição retorna 409.
4. Em preparing o painel tenta sintetizar a fala. O evento de início ativa speaking. Fim, interrupção ou falha devolvem idle preservando o texto. Um limite defensivo de 45 s ou 160 ms por unidade UTF-16, o que for maior, evita travamento caso um navegador perca eventos.
5. Cancelar, reiniciar ou entrar em offline encerra captura e reprodução, aborta fetch e solicita cancelamento da operação pendente. O cliente ignora conclusões tardias. Não é possível desfazer um processamento já concluído ou garantir cancelamento no provedor. A comunicação tem timeout e permite recuperação manual.

## Rotas

O endereço é http://127.0.0.1:8090. O perfil local libera CORS para localhost e 127.0.0.1 na porta 3000 e origens explícitas dos mesmos hosts em EIPET_LOCAL_ORIGINS. Não exponha o serviço sem autenticação. O identificador X-Request-Id permite correlação sem conteúdo. GET /api/health e POST /api/v1/interactions preservam o [contrato anterior](../../packages/contracts/openapi.v1.json) com resposta simulada e limite de 280 caracteres. O v1 também requer a inicialização da aplicação com PostgreSQL.

As rotas de voz, perfil e compatibilidade têm prefixo `/api/v2`.

| Método e recurso               | Comportamento                                                                             |
| ------------------------------ | ----------------------------------------------------------------------------------------- |
| GET /ready                     | Confere a leitura do perfil no PostgreSQL                                                 |
| GET /capabilities              | Adaptador e modelos configurados, processamento externo e reservas. Sem sondagem de conta |
| GET /usage                     | Teto, total comprometido e parcela incerta em microdólares                                |
| POST /evaluations              | JSON com text e source (text ou voice). Retorna value com Analysis e metrics              |
| POST /transcriptions           | Corpo binário audio/webm ou audio/mp4. Retorna texto editável em value e metrics          |
| DELETE /operations/{id}        | Solicita interrupção por UUID, 204                                                        |
| GET ou PUT /settings           | Objeto com historyEnabled booleano                                                        |
| GET /history?page=0&size=5     | Mais recentes primeiro, páginas iniciadas em zero, tamanho de 1 a 50                      |
| GET ou DELETE /history/{id}    | Consulta um registro ou o remove                                                          |
| DELETE /history?confirm=DELETE | Apaga as interações. Exige confirmação explícita                                          |

Os dois POST v2 exigem os cabeçalhos Idempotency-Key e X-Provider. Fonte de exemplo para avaliação:

```json
{ "text": "Um lembrete para regar plantas", "source": "text" }
```

Erros da aplicação contêm code e message. HTTP 400 indica entrada inválida, 402 falta de orçamento, 404 registro ausente, 409 duplicação, interrupção ou provedor alterado, 413 excesso de bytes, 415 mídia incompatível, 422 áudio inválido, 429 limite, 502 resposta incompatível, 503 indisponibilidade e 504 timeout. Não repetir automaticamente um envio pago.

## Extensão

Evaluator e Transcriber definem capacidades separadas. Provider as reúne para o piloto. Synthesizer é uma extensão futura e hoje retorna erro UNSUPPORTED se solicitada no backend. No painel, SpeechOutput encapsula a síntese nativa. Pilot valida configuração e Providers escolhe o adaptador na inicialização. Não há troca automática.

Ao integrar Gemini, Grok, DeepSeek ou um modelo local, implemente capacidades reais, declare limites e preços verificados, teste as respostas com fixtures e registre a seleção em Providers. Se houver roteamento por capacidade, mantenha consentimento, modelo e reserva vinculados à operação. Não reenvie dados a um segundo provedor sem consentimento.

## Conversas na v3

O [OpenAPI v3](../../packages/contracts/openapi.v3.json) é adicional. O painel usa v3 para conversas e biblioteca, v2 para as demais operações. Os mesmos dois cabeçalhos são obrigatórios em POST /api/v3/turns. Cancele pelo UUID em DELETE /api/v2/operations/{id}.

| Método e recurso sob /api/v3                | Uso                                                                 |
| ------------------------------------------- | ------------------------------------------------------------------- |
| POST /turns                                 | Cria ou continua. Devolve idea e item com análise, fala e métricas. |
| GET /ideas?q=&stage=&page=0                 | Dez ideias por página, da última atividade para a primeira          |
| GET /ideas/{id}                             | Ideia atual e items em ordem de interação                           |
| PUT /ideas/{id}                             | title de até 80 caracteres, stage e version esperada                |
| DELETE /ideas/{id}?confirm=DELETE&version=1 | Exclui somente a versão confirmada, incluindo o resumo              |
| GET /accounting?page=0                      | Totais técnicos e até 50 operações OpenAI por página                |

Primeiro envio com histórico permitido

```json
{
  "text": "Organizar tarefas de uma equipe",
  "source": "text",
  "ideaId": null,
  "version": 0,
  "temporary": false,
  "session": null
}
```

Para continuar, informe ideaId e version retornados. A versão aumenta também em edições. HTTP 409 exige revisar o conflito e reabrir a versão atual. Se houver 404, a ideia não está mais disponível. Não crie outra automaticamente. Com histórico desligado ou temporary=true, a resposta é temporária e retorna id nulo e versão zero. Na continuação temporária envie temporary=true e session com original, memory e recent, sem ID de ideia. Nunca envie session para gravação. A [ADR 003](adr-003-conversas.md) detalha limites e concorrência.

Na v2 cada avaliação isolada continua gerando uma ideia independente quando o histórico está ativo. A leitura v2 de uma interação v3 limita a fala aos primeiros 220 caracteres sem alterar o banco. Para evitar manter em um resumo conteúdo excluído, a exclusão unitária antiga retorna 409 THREAD em conversas com mais de uma interação. Use a exclusão de ideia com confirmação na v3. O DELETE geral v2 também apaga as ideias. O limite de contexto pode produzir 413 antes de uma chamada paga.

## Perfil na v3

A [ADR 005](adr-005-mascotes.md) descreve o relógio local. O contrato v3 acrescenta quatro operações compatíveis. Todas retornam HTTP 200 com `PetProfile` contendo `preferences` (objeto v1 ou null) e `bond` (0 a 1.000.000). O contador é de leitura para o cliente.

| Método e recurso        | Uso                                                      |
| ----------------------- | -------------------------------------------------------- |
| GET /api/v3/pet         | Consultar perfil e vínculo                               |
| PUT /api/v3/pet         | Substituir preferências com JSON PetPreferences completo |
| DELETE /api/v3/pet      | Excluir preferências, mantendo vínculo                   |
| DELETE /api/v3/pet/bond | Zerar a contagem, mantendo preferências                  |

PUT rejeita nomes inválidos, campos extras, tipos incompatíveis, catálogos desconhecidos e versão diferente de 1 com 400. Tipo de mídia incompatível retorna 415. São operações do painel local. O token do dispositivo não libera essas rotas.

Na Etapa 04.1, `PetPreferences.mascot` aceita também `brotim`, `fagulha`, `quina`, `molin`, `marola`, `pirua`, `malha` e `dobra`. A versão do perfil continua 1, sem coluna ou migração nova. Os perfis antigos permanecem válidos. Atualize API e painel juntos antes de salvar um novo ID, pois um cliente anterior com validação estrita pode recusá-lo. Velocidade, pausa, dupla e favoritos ficam fora da API.
