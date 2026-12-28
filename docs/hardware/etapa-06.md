# Etapa 06 — Voz na ES3C28P

A implementação fica bloqueada para acionamento físico até confirmar a revisão da PCB, a marcação do codec e de U6, a direção dos sinais de dados I²S, o nível de habilitação de U6 e a impedância e potência do alto-falante conectado. O manual cita FM8002E; o esquema cita SC8002B. Além disso, o registro anterior e a tabela em inglês da LCDWIKI não concordam sobre os sentidos de GPIO6 e GPIO8. A presença do alto-falante conectado não confirma a carga. Compare a inscrição do componente e a ficha do alto-falante com o esquema da revisão real; não conclua pelo anúncio ou por ACK em I²C. [Registro de hardware](hipoteses.md) · [Manual LCDWIKI](https://www.lcdwiki.com/res/ES3C28P/2.8inch_IPS_ESP32-S3_ES3C28P_ES3N28P_User_Manual.pdf#page=22) · [Tabela LCDWIKI](https://www.lcdwiki.com/res/ES3C28P/ES3C28P_ES2N28P_Specification_V1.0.pdf#page=11)

O driver prevê ES8311 escravo, 16 kHz, amostras de 16 bits, MCLK de 4,096 MHz e verificação de ID antes de configurar o codec. Sem o arquivo local ignorado `firmware/device/include/physical_audio.local.hpp`, a placa preserva o fluxo textual e não configura pinos de áudio. Após revisão e autorização, esse arquivo deve declarar `inline constexpr VoicePins voicePins` com os valores **confirmados para a unidade**, incluindo nível ativo do amplificador, tipo de microfone e slot de captura. Somente a reprodução aciona o amplificador. O primeiro ensaio deverá começar em mudo, com o menor nível, sem aumento antes da avaliação da carga e do ganho. [Referência ES8311 da Espressif](https://github.com/espressif/esp-bsp/blob/master/components/es8311/es8311.c)

O toque em Gravar aloca até 960.000 bytes em PSRAM. Parar, ou atingir 30 s, envia automaticamente; Cancelar descarta e interrompe a reprodução. O SDK mantém pequenos buffers DMA internos. O cursor da conversa é reutilizado, e o cancelamento atinge tanto a transcrição quanto a avaliação. O dispositivo não repete POST automaticamente. O perfil de voz do painel continua podendo suprimir reprodução. A resposta textual permanece disponível quando a síntese falha.

O [contrato de voz](../../packages/contracts/openapi.device.voice.v1.json) se soma ao contrato Spring existente. O gateway só habilita voz com `EIPET_PHYSICAL_VOICE=true`, após autenticação e validação TLS da Etapa 05. Normaliza o PCM em memória e o encaminha ao transcritor simulado, e o texto ao motor de conversa. A fala é liberada uma vez pelo identificador do pedido e expira em 25 s. O gateway usa `espeak-ng` e `ffmpeg` no PATH no Mac ou Windows. O texto vai pelo stdin, WAV e PCM transitam em memória e nenhum arquivo de áudio é gravado. Somente o histórico textual segue a política de privacidade já existente. [eSpeak NG](https://github.com/espeak-ng/espeak-ng)

Para verificar sem placa, execute `node --test scripts/physical-gateway.test.mjs`, `python3 -B firmware/device/test/upload_guard.py` e `pio run -d firmware/device -e es3c28p_physical`. A proteção de upload é a mesma da Etapa 05. Confirme a porta e o binário e obtenha autorização específica antes de qualquer gravação. Capture as primeiras medições de nível, silêncio, reprodução, interrupção e memória somente após liberar o hardware.

## Análise documental do áudio (28/12/2026)

Fontes: esquema de 11/06/2025, manual CR2025-MI6875 e especificação CR2025-MI6872, com os mesmos SHA-256 do [registro de hardware](hipoteses.md#fontes-do-fabricante). É uma análise de documentos; **nenhum item abaixo foi medido ou lido na unidade**.

| Item            | O que os documentos mostram                                                                                                                                                                                                                  |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Codec U5        | ES8311, I²C 0x18. MCLK no GPIO4, SCLK no GPIO5, LRCK no GPIO7                                                                                                                                                                                |
| Dados I²S       | A rede `I2S_DO` liga o GPIO6 ao pino 7, `ASDOUT` (saída do codec). A rede `I2S_DI` liga o GPIO8 ao pino 9, `DSDIN` (entrada do codec). Portanto **`espRx=6` e `espTx=8`**. Os nomes “input/output” da LCDWIKI são do ponto de vista do codec |
| Amplificador U6 | SC8002B no esquema, FM8002E no manual. Alimentação de 5 V, saída em ponte em JP3                                                                                                                                                             |
| Habilitação     | GPIO1 no pino 1 `SHUTDOWN`, com R26 de 10 kΩ para 3V3. Desligado por padrão, habilita em nível baixo                                                                                                                                         |
| Alto-falante    | Máximo declarado de 1,5 W em 8 Ω ou 2 W em 4 Ω. A carga da unidade é desconhecida                                                                                                                                                            |
| Microfone       | LMA2718B381 analógico em `MIC1P`/`MIC1N`, `digitalMic=false`. O slot de captura 0 é provisório                                                                                                                                               |

Como a saída é em ponte, nenhum terminal do alto-falante pode ir ao GND.

**Falta conferir na unidade**, com o USB desconectado: serigrafia de revisão da PCB, marcação de U5 e de U6 (registre se é SC8002B, FM8002E ou outra) e a inscrição ou ficha do alto-falante (impedância de pelo menos 4 Ω e potência compatível). Só então mude `verified` para `true` em `firmware/device/include/physical_audio.local.hpp`.

**Ganhos a avaliar na bancada.** O firmware usa `0x32=0x40` no DAC (cerca de 25% da escala da referência ESP-BSP) e ainda divide a amplitude por 8 ou mais. A reprodução pode sair inaudível. Na captura, usa `0x14=0x10` e `0x17=0x80`, abaixo dos `0x1A` e `0xC8` da [referência](https://github.com/espressif/esp-bsp/blob/master/components/es8311/es8311.c), e o sinal pode sair baixo. Os valores ficam como estão até haver medição; não aumente o nível de saída antes de confirmar a carga.

## Windows: preparação e verificação

Instale o que faltar com `winget install -e --id eSpeak-NG.eSpeak-NG` e `winget install -e --id Gyan.FFmpeg`, e abra um novo terminal. Instale o PlatformIO conforme o [guia do firmware](../../firmware/device/README.md). O teste HTTPS do gateway também precisa de `openssl` no PATH; no PowerShell, o que acompanha o Git fica em `Git\mingw64\bin`.

Para o TLS de bancada, use uma pasta privada fora do repositório, por exemplo `%LOCALAPPDATA%\EiPetDev\tls`, restrita ao seu usuário com `icacls`. Gere uma CA dedicada e um certificado de servidor com `subjectAltName=DNS:<nome-do-computador>.local`, depois rode `node scripts/physical-ca.mjs <pasta>\ca.pem`. Na placa, informe o mesmo nome como host. A resolução mDNS desse nome pelo ESP32 no Windows ainda não foi ensaiada.

Antes do ensaio, confirme o IPv4 reservado da placa e crie, em um PowerShell administrativo, uma regra restrita: `New-NetFirewallRule -DisplayName EiPet-bancada -Direction Inbound -Protocol TCP -LocalPort 8443 -RemoteAddress <IP-DA-PLACA> -Action Allow`. Remova-a ao terminar com `Remove-NetFirewallRule -DisplayName EiPet-bancada`.

Verificado em 28/12/2026, sem placa:

- Java 21.0.13, Node 24.19.0, Docker 29.8.0, FFmpeg 9.1 e eSpeak NG 1.52.0.
- Síntese real com acentos, texto de 280 caracteres e cancelamento.
- `physical-gateway.test.mjs` e `upload_guard.py`.
- Ensaio em loopback com PostgreSQL descartável, Spring simulado, gateway HTTPS com voz, PCM sintético e síntese real; a fala é entregue uma única vez.
- Cadeia TLS de bancada aceita com a CA e o nome corretos, recusada sem a CA ou com outro nome.
- `pio run -d firmware/device -e es3c28p_physical` com a CA de bancada e o perfil de áudio em `verified=false`: 947.760 bytes, SHA-256 `8dd66960072d66e134cc677da2476f44725b43faaedc842be34a490469062fff`. O primeiro build baixa o toolchain e o framework e levou cerca de 50 min nesta rede.

Se o `pnpm api` responder que `mvnw.cmd` não é reconhecido, verifique se o terminal define `NoDefaultCurrentDirectoryInExePath`; remova a variável nessa sessão.

Seguem pendentes: conferência física, regra de firewall, resolução do nome pela placa, porta COM, gravação autorizada, captura, reprodução, volume inicial, interrupção e medições.

## Gravação na COM5 e captura (28/12/2026)

`VoicePins` passou a ter `speakerVerified`, separado de `verified`. Com `false`, a reprodução é recusada, o GPIO1 só recebe nível alto e a placa não pede fala ao gateway. A serial imprime apenas duração e memória de cada captura.

Com autorização do proprietário, o commit `eb8e1a8` (961.056 bytes, SHA-256 `b9da0b3e980016a73a4ca8629987325c16d5aba8bfcdde5b41ac63d910518aa1`, perfil local com `verified=true` e `speakerVerified=false`) foi gravado na COM5 (`303A:1001`), com os hashes conferidos pelo esptool.

A unidade entrou no Wi-Fi e rodou cerca de 90 min sem reinício na serial, com 288.940 bytes de heap e 8.305.435 bytes de PSRAM livres em repouso. **O HTTPS não conectou** (`start_ssl_client: -1`, sem requisição no gateway), apesar da regra de firewall. A causa não foi determinada. **Nenhuma captura foi feita.**

### Primeiro ensaio de captura

- A resolução mDNS de `<nome>.local` falhou na unidade (`hostByName(): DNS Failed`). O host passou a ser o IPv4 do computador, com o certificado reemitido pela mesma CA contendo o IP também como entrada `DNS:`, porque o mbedTLS 2.28.7 do SDK não compara entradas `IP:`. A verificação TLS continua ativa.
- Três capturas chegaram por HTTPS (4,13 s, 11,30 s e 0,53 s), com resposta simulada, 200 em todas e a mesma conversa nos turnos 1 a 3.
- O sinal ficou inutilizável: pico de 2 a 4 em 32767, RMS de -94 a -96 dBFS e cerca de 50% de zeros. Os ganhos passaram aos da referência (`0x14=0x1A`, `0x17=0xC8`); **falta gravar e medir**.
- Em cada captura faltaram de 274 a 438 ms em relação ao relógio. A causa não foi investigada.
- PSRAM livre voltou a 8.305.571 bytes, heap a 289.848 bytes, pilha mínima REST de 11.880 bytes, sem reinício no ensaio.
- O aviso “Gateway de voz indisponivel” após a resposta era texto antigo não apagado; corrigido no código, ainda não gravado.
- O envio automático aos 30 s não foi ensaiado.

### Corte aos 30 s e conversa expirada

- Com os ganhos da referência (`ee59220`), o sinal saiu do silêncio digital, mas **o microfone continua sem captar voz**: numa gravação com fala alta e próxima, o nível ficou em -60/-61 dBFS quase o tempo todo (pico 395, sem saturação).
- O envio automático funcionou: 29.808 ms de áudio em 30.002 ms de relógio, 953.856 bytes recebidos, sem reinício.
- O POST respondeu 404 (`HANDLE`) porque o banco descartável foi recriado com a placa ligada. O firmware mantinha o cursor antigo e repetiria a falha; agora o descarta, avisa e não reenvia. **Ainda não gravado.**
- A próxima imagem também imprime os registradores do ES8311 ao iniciar a captura, para investigar o microfone.

### Registradores e resposta acústica

- `e9c1cac` (961.312 bytes, SHA-256 `abebbaa54ea376e9f05db87221f17a8cfad65552e853ea7946179c0d50006c0b`) gravado na COM5 com o amplificador bloqueado.
- Numa gravação de 19,55 s com fala e toques: pico 14.154 (-7,3 dBFS), sem saturação, -36 a -49 dBFS nos segundos ativos e -59 dBFS no percentil 10 das janelas de 100 ms. **O microfone responde.** Os níveis por segundo não separam fala de toques.
- Leitura: `00=80 01=3f 02=00 03=10 04=10 05=00 06=03 07=00 08=ff 09=0c 0a=0c 0b=00 0c=20 0d=01 0e=02 0f=00 10=13 11=7c 12=00 13=10 14=1a 15=00 16=04 17=c8 18=00 19=00 1a=00 1b=0c 1c=6a 44=00 45=00`.
- Os registradores que o [ESP-BSP](https://github.com/espressif/esp-bsp/blob/master/components/es8311/es8311.c) escreve para captura têm os valores esperados, e os divisores conferem com 4,096 MHz/16 kHz. `0x16=0x04` é o mesmo código de escala (24 dB) usado pelo `esp_codec_dev`.
- A configuração é a mesma da gravação de 30 s que ficou em -60 dBFS (a mudança só acrescentou a leitura). A diferença mais provável é a posição em relação ao orifício do microfone; **hipótese não confirmada**.
- Faltaram 437 ms em relação ao relógio. Fala isolada, comparada ao silêncio em posição conhecida, segue pendente.

### Silêncio seguido de fala

Gravação de 28,32 s (pretendidos 15 s), sem toques: cerca de -60 dBFS nos cinco primeiros segundos e -48 a -57 dBFS na maior parte do restante; pico 841 (-31,8 dBFS), percentil 10 das janelas de 100 ms em -60,9 dBFS e janela máxima em -43,9 dBFS, sem saturação. Faltaram 256 ms em relação ao relógio. Heap de 289.848 bytes, PSRAM recuperada (8.305.571 bytes) e pilha mínima REST de 11.876 bytes.

**Decisão: captura, limite de 30 s e transporte HTTPS verificados; qualidade de voz não homologada.** A fala ficou tipicamente só 7 a 12 dB acima do silêncio, e a inteligibilidade não foi avaliada (a transcrição é simulada e nenhum áudio foi ouvido ou salvo).

## Modo OpenAI no dispositivo

Desligado por padrão. A simulação continua exigindo `EIPET_TEST=true`; o modo pago exige `EIPET_PROVIDER=openai`, `EIPET_ALLOW_PAID=true`, `EIPET_DEVICE_PAID=true`, um identificador de piloto e **não** aceita `EIPET_TEST`. A chave existe somente no processo da API.

- Cada áudio válido reserva uma interação no banco antes da chamada paga (migração `V4`). Falha, cancelamento ou reinício não devolvem a interação. O padrão são três; um piloto registrado não muda de limite. Um novo piloto é outro `EIPET_DEVICE_PILOT_ID`, sem alterar o código.
- Cada transcrição concluída permite uma avaliação. Texto avulso é recusado. Não há repetição automática no firmware, no gateway nem no SDK.
- Orçamento acumulado de US$ 1,00, tetos por operação e reservas anteriores seguem as regras de [integração e piloto](../piloto.md). **Use o mesmo banco do livro de custos**; um banco descartável zeraria o saldo local.
- Até a imagem `16507ef`, o gateway cortava a transcrição em 280 caracteres; ver a correção abaixo. Os textos seguem a preferência de histórico. A voz normalizada vai para a OpenAI. A fala de resposta não é reproduzida com o amplificador bloqueado.
- O rodapé mostra `OpenAI PAGO`. O prazo do turno de voz passou a 55 s no gateway e 60 s na placa; cada chamada à OpenAI continua limitada a 25 s.
- O contrato do dispositivo v1 passou a aceitar `provider` igual a `openai` em `Hello` e `Reply`. Firmware anterior recusa esse valor.

Modelos e tarifas conferidos em 28/12/2026 nas páginas oficiais: [GPT-6.1 Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra) a US$ 1 por milhão de tokens de entrada e US$ 5 de saída; [GPT-Transcribe](https://developers.openai.com/api/docs/models/gpt-transcribe) a US$ 0,0045 por minuto. A página de preços cita ainda gravação de cache a US$ 1,25 por milhão, que o estimador local não separa, e adicional de 10% para processamento regional. Confira a fatura.

### Execução, somente após autorização

Feche o painel web. Terminal 1, privado, na raiz. A chave é digitada de forma oculta; não a cole em conversas nem em arquivos.

```powershell
pnpm.cmd db:up
. "$env:LOCALAPPDATA\EiPetDev\tls\tokens.ps1"
$env:EIPET_PROVIDER = 'openai'
$env:EIPET_ALLOW_PAID = 'true'
$env:EIPET_DEVICE_PAID = 'true'
$env:EIPET_DEVICE_PILOT_ID = 'fisico-2026-12-28'
$env:EIPET_DEVICE_PILOT_TURNS = '3'
$env:EIPET_TEXT_MODEL = 'gpt-6.1-terra'
$env:EIPET_AUDIO_MODEL = 'gpt-transcribe'
$env:EIPET_REASONING = 'low'
$env:EIPET_LIMIT_MICRO_USD = '1000000'
$env:EIPET_EVALUATION_CAP = '22000'
$env:EIPET_TRANSCRIPTION_CAP = '4500'
$env:EIPET_INPUT_TOKENS = '10000'
$env:EIPET_OUTPUT_TOKENS = '2400'
$env:EIPET_SIMPLE_OUTPUT_TOKENS = '1800'
$env:EIPET_INPUT_USD_M = '1'
$env:EIPET_OUTPUT_USD_M = '5'
$env:EIPET_MINUTE_MICRO_USD = '4500'
Remove-Item Env:EIPET_TEST -ErrorAction SilentlyContinue
$secret = Read-Host 'Chave privada do projeto' -AsSecureString
try {
  $env:OPENAI_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
  pnpm.cmd api
} finally {
  Remove-Item Env:OPENAI_API_KEY, Env:EIPET_ALLOW_PAID, Env:EIPET_DEVICE_PAID -ErrorAction SilentlyContinue
  $env:EIPET_PROVIDER = 'simulated'
  $secret.Dispose()
}
```

Terminal 2, sem chave, na raiz. Ajuste os endereços reservados da bancada.

```powershell
. "$env:LOCALAPPDATA\EiPetDev\tls\tokens.ps1"
$tls = "$env:LOCALAPPDATA\EiPetDev\tls"
$env:EIPET_PROVIDER = 'openai'; $env:EIPET_DEVICE_PAID = 'true'
$env:EIPET_PHYSICAL = 'true'; $env:EIPET_PHYSICAL_VOICE = 'true'
$env:EIPET_PHYSICAL_BIND = '192.168.3.7'; $env:EIPET_PHYSICAL_PEER = '192.168.3.40'
$env:EIPET_PHYSICAL_CERT = "$tls\server.pem"; $env:EIPET_PHYSICAL_KEY = "$tls\server.key"
Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue
node scripts/physical-gateway.mjs
```

## Homologação da normalização e piloto físico com OpenAI (28/12/2026)

Imagem `bec0953` (SHA-256 `e517575d78e58ff58c0341649d291a1e25965aa07c53937de519f90379923378`) gravada com autorização na COM5, amplificador bloqueado.

### Normalização

| Ensaio simulado          | RMS original | Ganho   | Margem sobre o ruído |
| ------------------------ | ------------ | ------- | -------------------- |
| Somente silêncio, 4,38 s | -60,6 dBFS   | 0,0 dB  | 1,9 dB               |
| Silêncio e fala, 14,16 s | -54,0 dBFS   | 32,1 dB | 12,3 dB              |

Normalização homologada nesses ensaios; a escuta anterior do proprietário considerou a fala clara. O ruído recebe o mesmo ganho quando há fala.

### Três interações reais

Antes da ativação houve backup do banco, com restauração conferida em container descartável. As migrações V3 e V4 foram aplicadas. Modelos `gpt-transcribe` e `gpt-6.1-terra`, raciocínio `low`.

| Turno | Áudio | Transcrição | Avaliação | Total no gateway | Tokens (entrada/saída) | Custo registrado |
| ----- | ----- | ----------- | --------- | ---------------- | ---------------------- | ---------------- |
| 1     | 6,3 s | 2.939 ms    | 6.011 ms  | 9.510 ms         | 527 / 330              | 6.677 µUSD       |
| 2     | 5,4 s | 1.519 ms    | 6.469 ms  | 8.320 ms         | 701 / 424              | 7.321 µUSD       |
| 3     | 6,4 s | 987 ms      | 6.557 ms  | 7.902 ms         | 825 / 506              | 7.855 µUSD       |

- Total registrado: 21.853 µUSD (US$ 0,021853), sendo 8.353 de avaliação e 13.500 de transcrição. A transcrição é lançada pelo teto de um minuto por chamada; pela duração, cerca de 1.360 µUSD. A fatura não foi conferida.
- Livro local: 167.762 µUSD comprometidos, 832.238 disponíveis. Reservas anteriores preservadas.
- Transcrições: as três corresponderam às frases sugeridas, com diferença apenas de pontuação. Exemplo neutro: "Voltando ao vaso, o que devo testar nesta semana?". É uma amostra pequena.
- Continuidade: a mesma ideia recebeu os turnos 1, 2 e 3; a terceira resposta retomou o teste proposto na segunda.
- Qualidade: respostas pertinentes ao contexto, avaliadas como corretas pelo proprietário.
- Estabilidade: sem reinicialização ou erro; heap de 289.848 bytes e PSRAM recuperada. Cada captura ficou cerca de 275 ms abaixo do tempo de relógio.
- Quarta interação: conferida depois, com áudio sintético, em uma cópia descartável do banco e chave fictícia. Resposta 429 `PILOT_LIMIT`; operações e custo não mudaram.

### Pendências

- Na imagem `bec0953`, a tela desenhava somente os primeiros 100 bytes de cada resposta e não exibia acentos; o gateway cortava em 280 caracteres apenas o texto enviado ao TTS. Corrigido depois do piloto (seção seguinte). Uma versão anterior deste registro atribuía ao gateway o corte na tela.
- Reprodução pelo alto-falante segue bloqueada até a conferência elétrica.

## Resposta completa na placa (28/12/2026)

- Tela principal: mascote no centro, até quatro linhas com o resumo da análise (`summary`) e a primeira ressalva (`risks`), sem chamada adicional de IA. Trechos que não cabem terminam em reticências. O controle **Ler resposta completa** fica ao lado do mascote.
- Leitura: a fala inteira seguida da ressalva, em fonte ampliada, com arrasto por toque e botões Subir e Descer.
- Acentos desenhados sobre a fonte do Adafruit GFX, inclusive `ã` e `õ`.
- O contrato v1 do dispositivo ganhou `summary` e `caution`, opcionais e aditivos. A placa reserva o texto em PSRAM e aceita até 900 caracteres de fala.
- TTS: o gateway envia a fala inteira ao eSpeak NG. O limite passou de 30 s para 120 s, somente na reprodução; acima disso a síntese falha em vez de cortar. A captura continua limitada a 30 s.
- O histórico já guardava a análise inteira; o teste agora confirma uma fala de 880 caracteres.
- A transcrição ainda era cortada em 280 caracteres nessa imagem; corrigido na seção seguinte.

Verificado no PC com provedor simulado: 65 testes Java, testes do gateway, testes C++ do texto com sanitizadores em container, renderização das linhas com a fonte real e síntese de 782 caracteres em 48 s de áudio, contra o corte anterior em 30 s. Rolagem por toque, memória em uso e layout na placa ainda não foram verificados. O amplificador permanece bloqueado, portanto não há reprodução no alto-falante.

## Homologação da resposta completa na placa (28/12/2026)

Imagem `16507ef` (SHA-256 `2c7957b81ada121c01f111f160bd27777e8a25767a3b4d1d9b2f25330d9343b9`) gravada com autorização na COM5. Provedor simulado, com respostas fixas em uma bancada HTTPS, e amplificador bloqueado.

O proprietário aprovou visualmente os 11 critérios: resumo na tela principal, leitura completa, rolagem por toque e botões, acentos, quebra de linhas, retorno ao mascote, navegação e animações.

Os logs confirmam, em cerca de cinco minutos:

| Medida                       | Antes       | Depois                       |
| ---------------------------- | ----------- | ---------------------------- |
| Heap livre                   | 273.480 B   | 273.396 B (mínimo 264.392 B) |
| PSRAM livre                  | 8.310.363 B | 8.292.007 B                  |
| Pilha REST livre mínima      | -           | 16.396 B                     |
| Quadro mais lento do mascote | 75,9 ms     | 78,1 ms                      |

- Sem reinicialização, perda da serial ou erro; Wi-Fi ativo em todas as amostras.
- A diferença de 18.356 B em PSRAM é compatível com a resposta mantida para leitura e o buffer de linha da rolagem, ambos alocados de propósito.
- **Limite da evidência:** a bancada registrou um único envio, com resposta longa de 733 caracteres (766 bytes). A alternância com resposta curta e os envios repetidos não aparecem nos logs, portanto a estabilidade em ciclos repetidos e a liberação de memória entre respostas não estão comprovadas por medição.
- Reprodução no alto-falante não testada.

## Transcrição inteira (28/12/2026)

- O gateway deixou de cortar a transcrição em 280 caracteres. Vale o limite já existente de 1.000 caracteres do contrato, do domínio e do banco.
- Acima disso, a API (OpenAI) ou o gateway recusam com `413 TRANSCRIPT_LIMIT`, sem cortar nem avaliar, e a placa mostra "Fala longa demais. Grave menor". No modo pago, a transcrição já terá sido cobrada: a reserva permanece e a interação do piloto conta. Não há repetição.
- Gravação de 30 s, orçamento, tetos e privacidade não mudaram. Falas curtas o bastante para 30 s ficam normalmente bem abaixo de 1.000 caracteres.

## Compatibilidade do alto-falante (28/12/2026)

**Decisão: não confirmada. O amplificador permanece bloqueado.** Consulta somente a documentos; nada foi medido.

| Fonte do fabricante                                                                                                                                                                                       | O que informa                                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [Especificação ES3C28P/ES3N28P V1.0](https://www.lcdwiki.com/res/ES3C28P/ES3C28P_ES2N28P_Specification_V1.0.pdf), §1.3, p. 4 (SHA-256 `bdab17fac27416011712a076349d5915d584e39d91e745a5d356a04a061c3f1e`) | Os acessórios são um cabo de terminais 4P e um cabo USB-C. **Não há alto-falante**                                                         |
| Mesma especificação e [página do produto](https://www.lcdwiki.com/2.8inch_ESP32-S3_Display_E32C28P/E32N28P)                                                                                               | Conector 1,25 mm de 2 pinos; alto-falante de no máximo 1,5 W em 8 Ω ou 2 W em 4 Ω                                                          |
| [Folha do FM8002E](https://www.lcdwiki.com/res/PublicFile/FM8002E.pdf), pp. 2–3 (SHA-256 `47f8d9bc8ff76c507ba9953dec1c5388a34e60e3935cda5728893cb2be6b9e9d`)                                              | A 5 V, típico: 1,1 W (1% THD) e 1,6 W (10%) em 8 Ω; 1,6 W e 2,4 W em 4 Ω. `SHUTDOWN` alto desliga. Ganho 2×Rf/Ri. Não declara carga mínima |

O alto-falante recebido veio com o anúncio do vendedor, sem identificação, e não é um item descrito pelo fabricante da placa. Logo, nenhuma fonte dele informa sua impedância ou potência. Para decidir, faltam:

1. impedância nominal entre 4 e 8 Ω, por inscrição ou ficha do vendedor; a resistência medida com multímetro, com o alto-falante desconectado, serve apenas de indício;
2. potência nominal. O amplificador pode entregar mais que um alto-falante pequeno suporta, e o multímetro não mede potência;
3. conector de 1,25 mm compatível, sem forçar e sem ligar nenhum terminal ao GND (saída em ponte);
4. marcação de U6 na placa (a especificação e a página indicam FM8002E, o esquema SC8002B);
5. depois disso, autorização específica para habilitar, começando no menor volume.

A redução digital de volume do firmware não foi medida e não substitui esses dados.

## Homologação complementar pendente (28/12/2026)

Imagem `8d174bc` (SHA-256 `f681f951d578f05d89c7117cd8889ae35381d4ecdccc4461e79281aef8d7de8b`) gravada com autorização na COM5, com hashes verificados e amplificador bloqueado.

A bancada simulada ficou ativa por cerca de seis minutos. A placa conectou por HTTPS e ficou ociosa: heap em 273.480 B e PSRAM em 8.310.363 B livres na última amostra, sem perda da serial. **Nenhum envio foi feito**, porque o proprietário adiou os testes físicos.

Pendentes na placa:

1. cinco envios simulados consecutivos, alternando respostas longas e curtas, com memória e estabilidade;
2. chegada íntegra de transcrições longas à avaliação;
3. sexto envio acima de 1.000 caracteres, com o aviso "Fala longa demais. Grave menor";
4. compatibilidade do alto-falante, conforme a seção anterior.

O tratamento da transcrição está verificado somente por testes automatizados no PC.

## Ensaio controlado do alto-falante (28/12/2026)

O proprietário autorizou preparar o ensaio com o alto-falante recebido, sem impedância nem potência confirmadas. **A imagem normal continua com o amplificador bloqueado.**

### Configuração pelos documentos

| Ponto                                                                                        | Documento                                                                                                                                                             |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Saída de fundo de escala do DAC: AVDD/3,3 = 1 Vrms                                           | [Folha do ES8311](https://www.lcdwiki.com/res/PublicFile/ES8311_DS.pdf), rev. 8.0, p. 12 (SHA-256 `ef8f40d13122edc2fd741aaff41fee7591664729fdc982b06e1b33881ebe0485`) |
| Volume `0x32`: 0,5 dB por passo, `0xBF` = 0 dB. `0x31` bits 6 e 5 silenciam                  | Mesma folha, p. 25                                                                                                                                                    |
| Entrada `OUTN` por 20 kΩ, realimentação de 20 kΩ: ganho 2 em ponte. `+IN` ligado ao `BYPASS` | Esquema de 11/06/2025                                                                                                                                                 |
| `SHUTDOWN` no GPIO1, com pull-up: desligado por padrão, liga em nível baixo                  | Esquema e folha do FM8002E                                                                                                                                            |

Na imagem normal, `0x32=0x40` equivale a -63,5 dB.

### Modo de ensaio

- Perfil separado `es3c28p_speaker`. O perfil `es3c28p_physical` não contém o código que liga o amplificador sem a verificação do alto-falante.
- Uma reprodução por comando serial `speaker-test`; nada é reproduzido na inicialização.
- Frase "Teste de som do EiPet." (1,6 s), gerada no PC pelo eSpeak NG e gravada na imagem. O arquivo gerado não é versionado.
- Dois limites fixos: codec em -20 dB (`0x97`, conferido por leitura antes de ligar) e amostras em um oitavo (-18 dBFS). Não há ajuste nem aumento automático.
- O amplificador desliga ao terminar ou em qualquer falha, e um temporizador de 5 s o desliga mesmo se a escrita travar. Reinicialização também desliga, pelo pull-up.

### Estimativa, não medição

No pior caso de leitura dos documentos (2 Vrms diferenciais na entrada e ganho 2), os dois limites dão cerca de 50 mVrms: 0,6 mW em 4 Ω ou 0,3 mW em 8 Ω, para um seno no teto; a fala fica abaixo. Se um dos limites falhar, o outro mantém menos de 65 mW em 4 Ω. A conta supõe placa igual ao esquema. O som pode ficar muito baixo ou inaudível; qualquer mudança de nível exige nova autorização.

Antes de gravar: conferir o conector sem forçar, sem ligar nenhum terminal ao GND, sem bateria. Depois do ensaio, voltar à imagem normal.

## Resultado do ensaio do alto-falante (28/12/2026)

Imagem de ensaio `es3c28p_speaker` do commit `f336a37` (SHA-256 `300e8fa793a01ec4d31655184404fc396cd40477ecdca8e424f1f8441e500cb9`), gravada com autorização na COM5. Um único `speaker-test`, após a confirmação de prontidão do proprietário.

| Item                     | Registro                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Resposta da placa        | `reproducao concluida; amplificador desligado`                                                               |
| Estabilidade             | Sem reinicialização nem perda da serial; heap 273.580 B antes e 273.504 B depois; PSRAM 8.310.363 B nas duas |
| Desligamento             | Confirmado por leitura do nível do GPIO1, não por medição elétrica                                           |
| Limites                  | Codec em -20 dB e amostras em um oitavo, sem alteração                                                       |
| Audibilidade e qualidade | **Aguardando o relato do proprietário**                                                                      |

Depois, a imagem normal `es3c28p_physical` (SHA-256 `5a93b0072b59ff86ade4186c633d4f25c727ce7cb8c4da755af3b3d491ccaccc`) foi restaurada com hashes verificados. Ela reiniciou, conectou ao Wi-Fi e a uma bancada simulada por HTTPS, e permaneceu estável por cerca de um minuto. Um `speaker-test` enviado a ela, como controle, não teve resposta, pois o comando não existe nessa imagem. Voz e tela não foram retestadas.

A compatibilidade elétrica do alto-falante continua não confirmada: este ensaio não mede impedância, potência nem tensão de saída. O amplificador permanece bloqueado na imagem normal.

## Investigação do silêncio e segundo ensaio (28/12/2026)

| Verificação           | Resultado                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DAC e saída analógica | Sequência, divisores para 4,096 MHz e 16 kHz, formato I²S de 16 bits e energização iguais aos do [`es8311.c` do esp-bsp](https://github.com/espressif/esp-bsp/blob/master/components/es8311/es8311.c). O [driver do esp-adf](https://github.com/espressif/esp-adf/blob/master/components/esp_codec_dev/device/es8311/es8311.c) escreve registradores de polarização adicionais e usa `dac_osr` 0x20; não os adotamos |
| Mute e volume         | `0x31=0x00` durante a reprodução; `0x32=0x97` conferido por leitura antes de ligar                                                                                                                                                                                                                                                                                                                                   |
| Transmissão I²S       | `espTx=8` é a rede `DSDIN`, como no esquema; escrita sem erro. O sinal no pino não foi medido                                                                                                                                                                                                                                                                                                                        |
| Amplificador          | O código leva o GPIO1 a nível baixo. O primeiro ensaio só leu o pino depois de desligar                                                                                                                                                                                                                                                                                                                              |
| Amostras              | A frase inteira (52.196 bytes) está na imagem gravada, com fala entre -37 e -17 dBFS                                                                                                                                                                                                                                                                                                                                 |
| Nível                 | Fala ativa na saída do DAC em cerca de -56 dBFS: da ordem de 1 µW em 8 Ω                                                                                                                                                                                                                                                                                                                                             |

**Causa mais provável: nível baixo demais, por escolha do ensaio** (dois limites somados ao nível da própria fala). O valor de 0,6 mW citado antes era o teto de um seno, não a potência da fala. Nenhuma falha de configuração foi encontrada nos documentos; fiação, alto-falante e sinais não foram medidos.

### Segundo ensaio

- Somente o volume do codec muda, de `0x97` para `0xAF` (**+12 dB**, quatro vezes a amplitude). As amostras continuam limitadas a um oitavo.
- Teto pela mesma conta de pior caso: cerca de 0,2 Vrms, 10 mW em 4 Ω ou 5 mW em 8 Ω para um seno, menos de 1% dos 1,5 a 2 W que a placa admite. A fala fica na casa de dezenas de µW, portanto ainda baixa.
- O silêncio inicial passou de 150 para 300 ms.
- A serial passa a registrar quadros e pico enviados, e registradores e GPIO1 lidos com o amplificador ligado.
- Se o estado lido estiver correto e ainda não houver som, o próximo passo é medir o alto-falante e a saída, não aumentar o volume.

## Resultado do segundo ensaio (28/12/2026)

Commit `6816a97`, gravado com autorização na COM5: `es3c28p_speaker`, SHA-256 `d9c712f34f28e021f99c28f31c471f2b8ff8baab03a65c7c327d2b18870eeaab`. Um único `speaker-test`, após a confirmação de prontidão.

| Item                              | Registro                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| DAC durante a reprodução          | `00=80 01=3f 09=0c 0d=01 12=00 13=10 31=00 32=af 37=08`: ligado, sem mute, -8 dB, entrada I²S de 16 bits     |
| Amplificador durante a reprodução | GPIO1 lido em nível baixo (ligado)                                                                           |
| Envio                             | 26.098 quadros de fala, pico 3.197 (-20 dBFS), sem erro de escrita                                           |
| Depois                            | `amplificador desligado` (GPIO1 em nível alto)                                                               |
| Estabilidade                      | Sem reinicialização nem perda da serial; heap 273.444 B antes e 273.368 B depois; PSRAM 8.310.363 B nas duas |
| Audibilidade                      | **Aguardando o relato do proprietário**                                                                      |

As leituras são do firmware; não houve medição no pino I²S, na saída do amplificador nem no alto-falante.

A imagem normal `es3c28p_physical` (SHA-256 `55b30221f71fafc4612820ae7d8261c29d5c79bb5d47bcb7201b4fc75b2a950e`) foi restaurada com hashes verificados. Antes da gravação, conferimos que o binário não contém o comando `speaker-test`, as mensagens do ensaio nem a frase, e que o perfil local marca o alto-falante como não verificado: o amplificador permanece bloqueado. Depois, ela reiniciou, conectou por HTTPS a uma bancada simulada e ficou estável por cerca de um minuto. Voz e tela não foram retestadas.
