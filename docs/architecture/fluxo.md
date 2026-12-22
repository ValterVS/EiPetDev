# Arquitetura e protocolo

O navegador conversa por REST com o Spring Boot. O servidor é o único responsável por seleção de provedor, chave, validação do áudio, orçamento e persistência. O cliente valida respostas com Ajv usando o [OpenAPI v2](../../packages/contracts/openapi.v2.json). O Maven inclui o mesmo arquivo no JAR para fornecer o esquema Analysis à Responses API. O backend valida campos, enumerações e tamanhos na criação do objeto. Playwright compara respostas em execução com os dois contratos.

## Ciclo

1. O painel sai de booting para idle e consulta prontidão e capacidades. A sondagem se repete em repouso a cada 10 s. O modo offline interrompe a rede de simulação.
2. Edição manual usa listening. A opção de voz percorre requesting, recording, transcribing e review. Só a confirmação explícita produz uma avaliação. Os dois caminhos aceitam até 1.000 pontos de código.
3. Em thinking o cliente bloqueia duplicação. A API confere X-Provider e uma Idempotency-Key UUID, reserva o custo, chama o adaptador fora da transação e finaliza resultado e histórico em transação curta. A chave só pode ser usada uma vez. Repetição retorna 409.
4. Em preparing o painel tenta sintetizar a fala. O evento de início ativa speaking. Fim, interrupção ou falha devolvem idle preservando o texto. Um limite defensivo de 45 s evita travamento caso um navegador perca eventos.
5. Cancelar, reiniciar ou entrar em offline encerra captura e reprodução, aborta fetch e solicita cancelamento da operação pendente. O cliente ignora conclusões tardias. Não é possível desfazer um processamento já concluído ou garantir cancelamento no provedor. A comunicação tem timeout e permite recuperação manual.

## Rotas

O endereço é http://127.0.0.1:8090. O perfil local libera CORS apenas para localhost e 127.0.0.1 na porta 3000. Não exponha o serviço sem autenticação. O identificador X-Request-Id permite correlação sem conteúdo. GET /api/health e POST /api/v1/interactions preservam o [contrato anterior](../../packages/contracts/openapi.v1.json) com resposta simulada e limite de 280 caracteres. O v1 também requer a inicialização da aplicação com PostgreSQL.

As demais rotas têm prefixo `/api/v2`.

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
