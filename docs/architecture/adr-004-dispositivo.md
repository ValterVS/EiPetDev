# ADR 004 — Núcleo portátil e laboratório de dispositivo

Aceita para a Etapa 03. A placa continua PENDING_HARDWARE.

## Alvos e evidências

Usamos C++17, PlatformIO Core 6.1.18, [native 1.2.1](https://github.com/platformio/platform-native/tree/v1.2.1), [espressif32 6.12.0](https://github.com/platformio/platform-espressif32/tree/v6.12.0), Arduino e [ArduinoJson 6.21.5](https://github.com/bblanchon/ArduinoJson/tree/v6.21.5). Arduino oferece laço, serial e estação Wi-Fi com bibliotecas maduras, sem comprometer a escolha de drivers. Foram consultados o [manifesto do alvo](https://github.com/platformio/platform-espressif32/blob/v6.12.0/boards/esp32-s3-devkitc-1.json) e a [interface de estação da Espressif](https://github.com/espressif/arduino-esp32/blob/2.0.17/libraries/WiFi/src/WiFiSTA.h). As capacidades do manifesto pertencem ao alvo de compilação.

Os perfis Simulated, CompileOnlyS3 e Unidentified são distintos. O último não tem alvo gravável. O S3 compila o núcleo e adaptadores seguros, imprime estados na serial e permanece em configuração sem credenciais. Não há drivers físicos de tela ou áudio nem cliente de rede para operação física. O processo nativo executa as mesmas transições e serialização. A ponte Node usa pipes privados para transportar pedidos do núcleo e respostas HTTP. Os limites de tempo usam diferenças sem sinal em milissegundos. O transporte enfileira trabalho e a conclusão é entregue à tarefa de interface. A ponte de testes avança o relógio manualmente. Não há emulação de CPU ou validação temporal do barramento.

## Estados e tela

| Núcleo          | Painel                                          | Backend                                |
| --------------- | ----------------------------------------------- | -------------------------------------- |
| Boot / Setup    | booting, sem configuração de rádio no navegador | nenhum                                 |
| Connecting      | verificação de conexão                          | hello, acesso ao banco                 |
| Idle            | idle                                            | pronto                                 |
| Listening       | requesting e recording                          | nenhum                                 |
| Transcribing    | transcribing                                    | transcrição                            |
| Thinking        | thinking                                        | avaliação                              |
| Speaking        | preparing e speaking                            | áudio só se houver fonte de reprodução |
| Offline / Error | offline e error                                 | cancelamento ou erro sanitizado        |

No painel listening também identifica edição de texto. A revisão de voz permanece no painel. Só o laboratório com transcrição simulada passa automaticamente ao turno. Falha HTTP gera erro recuperável. Timeout de conexão de 10 s, operações de 42 s, reprodução de 150 s. Reconexão em 1, 2, 4, 8, 16 e até 30 s. A operação anterior nunca é reenviada na reconexão. Cancelamento e reinício descartam respostas atrasadas. O usuário precisa iniciar outro envio. A opção mudo interrompe a reprodução.

Frame representa o dispositivo em 320 × 240. A faixa inferior usa botões de 104, 80, 48 e 48 pixels de largura por 48 de altura. A [captura do teste](../evidencias/03/device.png) usa o cenário SVG do painel, o estado e os rótulos do executável nativo. O hardware não foi renderizado. Investigamos [LVGL 9.2.2 e flush parcial](https://github.com/lvgl/lvgl/blob/v9.2.2/docs/porting/display.rst). Um framebuffer RGB565 completo exigiria 153.600 bytes. Uma faixa de 20 linhas exige 12.800 bytes e duas exigem 25.600. São cálculos de projeto. Decidir buffers DMA e integrar LVGL apenas após confirmar controlador, barramento e memória.

## Contrato local

O [OpenAPI do laboratório](../../packages/contracts/openapi.device.v1.json) separa o acesso de dispositivo das rotas v1/v2/v3 existentes. A API responde somente no ambiente de teste, com provedor simulado, credencial Bearer aleatória específica do processo e endereço de origem loopback. Rejeita Origin no dispositivo e o uso do token nas demais rotas. O processo de teste autorizado consulta preferências separadamente para testar privacidade. O token não é fornecido ao executável ou ao servidor web. A API do painel continua confiando nos processos locais sem autenticação. Não execute em um computador compartilhado não confiável.

| Rota sob /api/device/v1 | Semântica                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| GET /hello              | Identidade lógica native-s3, versão, disponibilidade, áudio e provedor                        |
| POST /turns             | Texto, origem e handle opcional. Devolve fala, emoção, reação, contagem e identificador opaco |
| POST /audio             | PCM bruto application/octet-stream. Devolve texto                                             |
| DELETE /operations/{id} | Interrompe apenas a operação correspondente no espaço de IDs do dispositivo                   |

A ponte cria um UUID por operação. As repetições de um POST devem manter a mesma Idempotency-Key. O backend deriva a identidade interna e reutiliza Operations, Ideas, Ledger, perfil de privacidade e o mesmo provedor. Repetição registrada retorna 409. A interrupção não desfaz uma conclusão já confirmada. Não há seleção por UUID de ideias do painel. Somente handles emitidos pelo próprio laboratório podem retomar conversas. Nova ideia omite o handle. O processo mantém no máximo 16 cursores em RAM. Sem histórico, usa contexto temporário em memória até expulsão ou término do laboratório. Reinício do núcleo perde a seleção. Não há mudanças nas tarifas, limites, tabelas ou migrações.

O PCM é mono, 16 kHz, 16 bits little endian. O servidor verifica tamanho par entre 3.200 e 960.000 bytes e encapsula em WAV antes do adaptador. A mídia web continua WebM/MP4 com validação FFmpeg. Blocos de 640 bytes representam 20 ms. O emulador usa cinco blocos sintéticos. Um máximo de 30 s ocuparia 960.000 bytes sem cabeçalho, inviável de presumir em RAM interna. O driver futuro deverá transmitir em blocos com pressão de retorno ou limitar a captura à memória confirmada. Não gravar áudio em flash. O núcleo limita o JSON recebido a 16 KiB e o documento a 8 KiB. A simulação de reprodução consome uma amostra PCM de teste. Não há TTS físico.

## Transporte futuro

Não há modo LAN nesta etapa. Localhost no ESP32 seria a própria placa. Para um laboratório físico futuro, usar gateway TLS separado com firewall restrito à interface privada e aos dispositivos autorizados, lista de rotas de dispositivo, autenticação revogável por unidade e bloqueio das rotas do painel. Manter o backend em loopback e o provedor simulado durante a validação. Não abrir 8090 na rede. Em hospedagem futura, validar cadeia de confiança, nome do host e validade do certificado, sincronizar relógio, planejar renovação e rotação de credenciais. Falhar fechado sem fallback para HTTP. Restringir autorização por conversa e consumo no servidor. Avaliar NVS criptografado e proteção de chaves após identificar o hardware. Nenhuma chave de IA pertence ao firmware.

## Atualização 03.1 · Laboratório isolado para ES3C28P

**Decisão aceita para compilação.** A unidade chegou e o proprietário identificou o modelo visualmente. A revisão da PCB permanece desconhecida. A documentação do fabricante confirma sinais e controladores para o modelo. As evidências, as hipóteses de rotação e a divergência do amplificador estão no [registro de hardware](../hardware/hipoteses.md).

Para impedir que um boot do assistente acione inadvertidamente periféricos, `es3c28p_lab` compila um ponto de entrada independente. Usa o manifesto S3 como base de toolchain e define flash de 16 MB, PSRAM OPI, partição de ensaio e console USB. Ambos os alvos S3 passam pela mesma proteção do PlatformIO. A exceção é o upload serial de `es3c28p_lab` pelo perfil e pela porta explícita do [roteiro físico](../hardware/bring-up.md). Os pré-requisitos da unidade física são verificados em bancada.

A inicialização do laboratório limita-se ao diagnóstico serial. As informações de perfil e o sinalizador de ausência de validação são serializados separadamente das leituras do chip. O comando de tela usa o driver de referência ILI9341 sobre SPI com pinos explícitos, PWM e reset compartilhado sem GPIO dedicado. O teste de touch usa apenas leituras endereçadas ao FT6336G, sem reset, sem alterar o codec nem calibrar em flash. Para rotação 1, a conversão é (y, 239 − x). Para rotação 3 é (319 − y, x). Rejeitamos dados incompletos, fora do painel nativo e contagens superiores a dois. A verificação por alvos é reversível.

A varredura Wi-Fi é passiva e não revela nomes ou endereços. Não há associação, provisionamento, credenciais de dispositivo nem acesso a endpoints no alvo físico. Os testes nativos e a ponte REST continuam cobrindo autenticação e comunicação simulada no loopback. Nenhum comando de laboratório inicia conversa, executa IA ou gera reservas. Microfone, amplificação, bateria, cartão e operação integrada dependem das liberações do [roteiro](../hardware/bring-up.md).
