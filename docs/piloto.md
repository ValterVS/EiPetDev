# Integração OpenAI e piloto futuro no Windows

**Não executado.** A implementação foi validada com simulação, fixtures e servidor local. A autorização do proprietário para uma operação real continua pendente. Não inicie o piloto somente porque existe uma chave ou um teto.

## Fontes e ressalvas

Consulta em 19/12/2026, conforme a data da sessão. O proxy bloqueou o portal de preços. Foram usadas as fontes oficiais disponíveis no GitHub.

- A [especificação publicada pela OpenAI](https://github.com/openai/openai-openapi/blob/22d9b5c36a530a4d2ec8458cbb2828404441e2fd/openapi.json) exemplifica gpt-6.1-terra em POST /v1/responses e gpt-transcribe em POST /v1/audio/transcriptions. O último aceita WAV multipart e resposta JSON. O esquema geral admite reasoning.effort medium, mas a compatibilidade depende do modelo. Não enviar esse campo por padrão. Confirmar suporte a medium e a JSON Schema estrito antes de testar.
- A [tabela de referência do projeto GABRIEL da OpenAI](https://github.com/openai/GABRIEL/blob/1e34b903baf3bd5b0562f0e631b0921d1eeaa0a5/src/gabriel/utils/openai_utils.py) indica US$ 1 por milhão de tokens de entrada e US$ 5 por milhão de saída para Terra. É referência de implementação, sem garantia de tarifa comercial vigente.
- O [guia de transcrição da OpenAI](https://github.com/openai/openai-cookbook/blob/main/examples/migrating_from_whisper_to_gpt_transcribe.ipynb) remete a confirmação de preços à fonte comercial. **Não foi verificado preço atual de gpt-transcribe.** Não há valor padrão de áudio. Números dos testes representam fixtures, não tarifas.
- [SDK Java](https://github.com/openai/openai-java), [preços oficiais](https://developers.openai.com/api/docs/pricing), [Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra) e [transcrição](https://developers.openai.com/api/docs/models/gpt-transcribe). Confirme também que o projeto da conta tem acesso aos dois modelos. Não há sondagem automática.

## Como o bloqueio funciona

A API recusa inicialização real se faltar a seleção openai, habilitação true, chave, limite ou tarifas. Os identificadores de modelo são configuráveis mas restritos ao par aprovado. Novos modelos exigem revisar capacidades e estimador. Não há retries do SDK, ferramentas ou fallback. O timeout do cliente é 25 s e o limite de espera da operação é 30 s, separado da decodificação de áudio.

A contabilidade usa microdólares inteiros (US$ 1 = 1.000.000). O teto aceito vai de 1 a 100.000 microdólares. Texto reserva 10.000 tokens de entrada como margem conservadora para até 1.000 caracteres, instruções, esquema e envelope e 2.400 tokens de saída máxima. Com a referência acima, cada avaliação exige US$ 0,022 disponíveis. O saldo é ajustado pelos tokens finais de entrada e saída, ignorando descontos. Na ausência de valores positivos confiáveis, mantém-se o valor integral da reserva. Cada áudio de até 30 s compromete uma estimativa de um minuto inteiro, sem desconto. Esta estimativa só pode ser usada se houver um limite superior verificável para esse formato e modelo.

As reservas são persistentes e serializadas pelo PostgreSQL. Interrupção, falha, timeout ou queda do processo preservam o valor comprometido. A parcela em aberto inclui reservas e operações incertas. Não existe renovação automática nem crédito decorrente da exclusão de histórico. HTTP 402 bloqueia uma operação sem saldo. Compare divergências com a fatura e interrompa o piloto. O limite do aplicativo não controla chamadas de outros clientes, outras bases, impostos ou mudanças de preços. Não é garantia de teto na fatura.

## Roteiro somente após autorização

1. Teste a simulação seguindo o README. Use um projeto OpenAI dedicado, confira preços, unidade de cobrança, limites, políticas e acesso. Configure os controles de gasto disponíveis na conta. Não presuma que alertas de orçamento bloqueiem cobranças.
2. Se não puder verificar as tarifas de ambos os modelos ou se não houver limite superior conservador para um minuto de áudio, pare. Se a cobrança for por tokens de áudio sem limite de custo por minuto demonstrável, revise primeiro o estimador.
3. Pare a API simulada. Mantenha o **mesmo** banco e o painel em outro terminal sem credenciais. No PowerShell exclusivo do backend com as versões do README, use valores inteiros verificados, arredondando para cima. Não informe a chave em texto claro no comando.

```powershell
$env:EIPET_PROVIDER = 'openai'
$env:EIPET_ALLOW_PAID = 'true'
$env:EIPET_TEXT_MODEL = 'gpt-6.1-terra'
$env:EIPET_AUDIO_MODEL = 'gpt-transcribe'
$env:EIPET_REASONING = 'default'
$env:EIPET_LIMIT_MICRO_USD = '100000'
$env:EIPET_INPUT_USD_M = Read-Host 'USD por milhão de entrada, mínimo 1'
$env:EIPET_OUTPUT_USD_M = Read-Host 'USD por milhão de saída, mínimo 5'
$env:EIPET_MINUTE_MICRO_USD = Read-Host 'Limite verificado por minuto em microdólares'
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
6. Encerre o backend com Ctrl+C, feche o terminal privado, revogue a chave de teste e retorne ao modo simulado. Se houver incerteza sobre cobranças, não reinicie o piloto até reconciliação manual.
