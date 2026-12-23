# Integração OpenAI e piloto futuro no Windows

**Etapa 02.1 sem inferência externa.** O proprietário relatou duas avaliações reais bem-sucedidas na versão anterior no Windows. A hipótese de erro ao inserir a chave não foi comprovada. Faltam precisão da transcrição, custo externo final, saldo atual e homologação do novo contrato conversacional. Uma nova execução exige autorização específica.

## Fontes e ressalvas

Referências do proprietário de **23/12/2026** nas páginas oficiais [GPT-6.1 Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra) e [GPT-Transcribe](https://developers.openai.com/api/docs/models/gpt-transcribe). Terra custa, segundo essa consulta, US$ 1 por milhão de tokens de entrada e US$ 5 por milhão de saída. A transcrição foi indicada a US$ 0,0045 por minuto, ou 4.500 microdólares. O programa rejeita tarifas menores que essas e não preenche as variáveis automaticamente. Reconfirme antes de autorizar.

Na revisão de 23/12/2026 não foi possível repetir a verificação comercial. O proxy bloqueou o portal de preços. Foram usadas as fontes oficiais disponíveis no GitHub.

- A [especificação publicada pela OpenAI](https://github.com/openai/openai-openapi/blob/80fd06ea638580c71d989b4b3e34b09613080dcd/openapi.json) exemplifica gpt-6.1-terra em POST /v1/responses e gpt-transcribe em POST /v1/audio/transcriptions. O último aceita WAV multipart e resposta JSON. TextResponseFormatJsonSchema admite name, schema e strict com um subconjunto de JSON Schema. O cliente espera status completed, uma parte output_text e usage opcional, e limita cada corpo recebido a 65.536 bytes. Os limites específicos de cada modelo e a combinação exata de parâmetros dependem da versão e do projeto da conta. O esquema geral admite reasoning.effort medium, mas a compatibilidade depende do modelo. Não enviar esse campo por padrão. Confirmar suporte a medium e a JSON Schema estrito antes de testar.
- A [tabela de referência do projeto GABRIEL da OpenAI](https://github.com/openai/GABRIEL/blob/1e34b903baf3bd5b0562f0e631b0921d1eeaa0a5/src/gabriel/utils/openai_utils.py) indica US$ 1 por milhão de tokens de entrada e US$ 5 por milhão de saída para Terra. É referência de implementação, sem garantia de tarifa comercial vigente.
- O [guia de transcrição da OpenAI](https://github.com/openai/openai-cookbook/blob/main/examples/migrating_from_whisper_to_gpt_transcribe.ipynb) remete a confirmação de preços à fonte comercial. A fonte não confirma de forma independente o preço recebido. Não há valor padrão de áudio. Números dos testes representam fixtures, não tarifas.
- [SDK Java](https://github.com/openai/openai-java), [preços oficiais](https://developers.openai.com/api/docs/pricing), [Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra) e [transcrição](https://developers.openai.com/api/docs/models/gpt-transcribe). Confirme também que o projeto da conta tem acesso aos dois modelos. Não há sondagem automática.

## Como o bloqueio funciona

A API recusa inicialização real se faltar a seleção openai, habilitação true, chave, limite ou tarifas. Os identificadores de modelo são configuráveis mas restritos ao par aprovado. Novos modelos exigem revisar capacidades e estimador. Não há retries do SDK, ferramentas ou fallback. O timeout do cliente é 25 s e o limite de espera da operação é 30 s, separado da decodificação de áudio.

A contabilidade usa microdólares inteiros (US$ 1 = 1.000.000). O teto acumulado aceito vai de 1 a 1.000.000 microdólares (US$ 1,00 incluindo lançamentos anteriores). No perfil completo recomendado, o texto reserva 10.000 tokens de entrada como margem conservadora para até 1.000 caracteres, instruções, esquema e envelope e 2.400 tokens de saída máxima. Com a referência acima, a avaliação completa exige US$ 0,022 disponíveis. O saldo é ajustado pelos tokens finais de entrada e saída, ignorando descontos. Na ausência de valores positivos confiáveis, mantém-se o valor integral da reserva. Cada áudio de até 30 s compromete uma estimativa de um minuto inteiro, sem desconto. Esta estimativa só pode ser usada se houver um limite superior verificável para esse formato e modelo.

As reservas são persistentes e serializadas pelo PostgreSQL. Interrupção, falha, timeout ou queda do processo preservam o valor comprometido. A parcela em aberto inclui reservas e operações incertas. Não existe renovação automática nem crédito decorrente da exclusão de histórico. HTTP 402 bloqueia uma operação sem saldo. Compare divergências com a fatura e interrompa o piloto. O limite do aplicativo não controla chamadas de outros clientes, outras bases, impostos ou mudanças de preços. Não é garantia de teto na fatura.

Na v3 a [ADR 003](architecture/adr-003-conversas.md) descreve o corte de contexto antes da reserva. A reserva textual é entrada configurada × tarifa de entrada + saída do perfil × tarifa de saída, em microdólares. A API exige todos os limites no modo real. Entrada de 1 a 10.000, saída de 1.200 a 2.400 e saída simples de 1.200 até a saída completa. Esses intervalos são guardas locais. Configurações pequenas podem impedir o envio ou produzir saída incompleta. O limite de saída enviado ao SDK inclui raciocínio. O estimador mantém o orçamento integral de entrada por falta de contagem exata garantida. A verificação prévia por bytes UTF-8 do JSON e margem de 512 é conservadora e não garante o total faturado.

Apenas continuações curtas reconhecidas localmente, como “Qual o próximo passo?” ou “Pode resumir?”, usam o perfil econômico. Com 1.800 tokens de saída a reserva cai de 22.000 para 19.000 (13,6%). Novas ideias, alternativas e casos ambíguos mantêm 2.400. Para desativar a distinção, iguale os dois limites de saída. A fala continua com até 900 caracteres. São omitidas cópias exatas da descrição já presente no contexto. Nenhuma inferência classifica o pedido. O schema geral oficial admite low e medium. Use default para omitir o esforço. Somente após confirmar compatibilidade com o modelo use low, medium ou adaptive (low nas simples, medium nas demais).

Os tetos por operação são independentes, de 1 até 22.000 para texto e 1 até 4.500 para áudio. O áudio mantém a reserva de um minuto, mesmo em trechos curtos, porque os arredondamentos comerciais ainda precisam ser confirmados. A redução do histórico recente serve ao limite de entrada. O teto financeiro bloqueia antes da chamada quando a reserva necessária permanece excessiva. OPERATION_CAP identifica esse caso, BUDGET_RESERVED indica saldo preso em operações abertas ou incertas, BUDGET indica insuficiência acumulada e CONTEXT_LIMIT indica entrada excessiva. Configuração inválida impede iniciar o backend. Confira o nome da variável no terminal privado e nunca compartilhe valores secretos.

Para mudar limites, pare a API, confira os lançamentos e as tarifas, altere explicitamente as variáveis no terminal de backend e reinicie no mesmo banco. Confira o saldo antes de enviar. Aumento além do autorizado exige nova aprovação e revisão das guardas no código. Não há renovação de saldo, liberação automática ou compra de créditos. Não envie novamente uma operação interrompida sem investigar a anterior.

## Contabilidade e conciliação

O último retrato informado pelo proprietário contém duas avaliações (265 × 1 + 576 × 5 = 3.145 e 243 × 1 + 443 × 5 = 2.458) e quatro transcrições estimadas em 4.500 cada. Total concluído 23.603, incerto 66.000, reservado em andamento zero e comprometido 89.603. O saldo local passaria de 10.397 para 910.397 se esses registros permanecerem iguais. Não insira esses dados no banco. Com o mesmo volume consulte a API local.

```powershell
$livro = Invoke-RestMethod 'http://127.0.0.1:8090/api/v3/accounting?page=0'
$livro | Select-Object * -ExcludeProperty operations
$livro.operations | Format-Table created_at,id,status,capability,cost,error_category,external_status,external_code,provider_request_id
```

- reservedMicroUsd soma registros reserved, inclusive após queda. uncertainMicroUsd na v3 soma unknown e cancelled. Na v2 o campo incerto inclui também reserved.
- completedMicroUsd soma success. Para texto com ambos os totais de tokens positivos, cost é calculado com as tarifas configuradas. Sem totais ou para áudio, cost mantém a reserva integral como estimativa. Confira input_tokens e output_tokens quando disponíveis. Nenhum desses valores certifica a fatura.
- committedMicroUsd soma os três grupos. availableMicroUsd é o teto ativo menos o comprometido, com piso zero. Em simulação o teto ativo é zero. O histórico financeiro da OpenAI continua consultável. O ledger não recria limites nem renova o saldo.
- Percorra page=1, 2 e seguintes em repouso. Compare em UTC o UUID local da operação, identificador do provedor se disponível, projeto da conta, modelo, tipo, horário e tokens com evidência do portal ou suporte. Registros antigos podem não ter identificador externo. Um agregado diário pode ser insuficiente para associar cobranças.
- Interrompa o piloto em caso de divergência. Erros HTTP, timeout e cancelamento não provam isenção de cobrança. Não libere nem edite reservas. Não há rota de ajuste. Qualquer ajuste futuro exige proposta separada, evidência por operação, confirmação explícita do proprietário e auditoria imutável com autor, hora, justificativa, valor anterior, valor proposto e referência da evidência. Preserve o lançamento original.

## Diagnóstico sem inferência

Em simulação, use /api/v2/ready e /api/v2/capabilities para conferir a instalação. Nenhuma dessas rotas consulta a conta. Se o proprietário autorizar a consulta de metadados, execute em PowerShell privado, sem transcrição do terminal. O GET de modelo não gera respostas nem envia áudio.

```powershell
$secret = Read-Host 'Chave do projeto' -AsSecureString
try {
  $headers = @{ Authorization = 'Bearer ' + [System.Net.NetworkCredential]::new('', $secret).Password }
  foreach ($model in 'gpt-6.1-terra','gpt-transcribe') {
    try {
      (Invoke-RestMethod -Headers $headers -Method Get -Uri "https://api.openai.com/v1/models/$model" -TimeoutSec 10 -MaximumRedirection 0).id
    } catch {
      Write-Output "$model HTTP $([int]$_.Exception.Response.StatusCode)"
    }
  }
} finally {
  Remove-Variable headers -ErrorAction SilentlyContinue
  $secret.Dispose()
}
```

Um 200 confirma visibilidade dos metadados. Ainda é preciso verificar suporte ao endpoint, esforço, esquema e saldo. CREDENTIAL indica 401, PERMISSION indica 403, MODEL indica modelo ausente ou rota 404, CONFIGURATION cobre 400 e 422. QUOTA identifica códigos conhecidos de saldo insuficiente. RATE_LIMIT cobre os demais 429. TIMEOUT, UPSTREAM, INVALID_RESPONSE e CANCELLED distinguem prazo, falha de serviço, retorno incompatível e interrupção. Preserve apenas metadados seguros para suporte. Não publique cabeçalhos, corpos, mensagens ou a chave.

## Roteiro somente após autorização

1. Teste a simulação seguindo o README. Use um projeto OpenAI dedicado, confira preços, unidade de cobrança, limites, políticas e acesso. Configure os controles de gasto disponíveis na conta. Não presuma que alertas de orçamento bloqueiem cobranças.
2. Se não puder verificar as tarifas de ambos os modelos ou se não houver limite superior conservador para um minuto de áudio, pare. Se a cobrança for por tokens de áudio sem limite de custo por minuto demonstrável, revise primeiro o estimador.
3. Pare a API simulada. Mantenha o **mesmo** banco e o painel em outro terminal sem credenciais. No PowerShell exclusivo do backend com as versões do README, use valores inteiros verificados, arredondando para cima. O bloco usa as tarifas informadas. Confirme-as antes de executar. Não informe a chave em texto claro no comando.

```powershell
$env:EIPET_PROVIDER = 'openai'
$env:EIPET_ALLOW_PAID = 'true'
$env:EIPET_TEXT_MODEL = 'gpt-6.1-terra'
$env:EIPET_AUDIO_MODEL = 'gpt-transcribe'
$env:EIPET_REASONING = 'default'
$env:EIPET_LIMIT_MICRO_USD = '1000000'
$env:EIPET_EVALUATION_CAP = '22000'
$env:EIPET_TRANSCRIPTION_CAP = '4500'
$env:EIPET_INPUT_TOKENS = '10000'
$env:EIPET_OUTPUT_TOKENS = '2400'
$env:EIPET_SIMPLE_OUTPUT_TOKENS = '1800'
$env:EIPET_INPUT_USD_M = '1'
$env:EIPET_OUTPUT_USD_M = '5'
$env:EIPET_MINUTE_MICRO_USD = '4500'
$secret = Read-Host 'Chave privada do projeto' -AsSecureString
try {
  $env:OPENAI_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
  pnpm.cmd api
} finally {
  Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue
  Remove-Item Env:EIPET_ALLOW_PAID -ErrorAction SilentlyContinue
  $env:EIPET_PROVIDER = 'simulated'
  $secret.Dispose()
}
```

4. Recarregue o painel. Confira OpenAI, os dois modelos e o comprometimento em `GET /api/v2/usage`. Se o portal confirmar suporte e for desejado, configure EIPET_REASONING como medium antes de iniciar. Um único envio escrito curto e sem dados pessoais é o primeiro teste. Confira esquema, fala, latência, tokens e saldo. Pare em qualquer falha ou divergência.
5. Só com autorização para áudio e saldo para ambas as etapas, grave uma frase sintética curta. Parar já aciona a transcrição paga. Avaliar o texto revisto será outra operação paga. Não repita tentativas automaticamente. Registre apenas métricas e o custo observado no painel de cobrança.
6. Encerre o backend com Ctrl+C, feche o terminal privado, revogue a chave de teste e retorne ao modo simulado. Mantenha as reservas incertas comprometidas até a conciliação manual.
