# LCDWIKI ES3C28P · Registro de evidências

**Primeiro upload USB concluído.** O proprietário identificou visualmente a inscrição LCDWIKI ES3C28P, ESP32-S3, 2,8", 240 × 320 e touch capacitivo. O [anúncio](https://pt.aliexpress.com/item/1005012626170822.html) descrevia a variante With Speaker. O [registro de bancada](bring-up.md#evidências-da-primeira-sessão-usb-em-24122026) traz os dados observados de boot e memória. A revisão da PCB, a inspeção dos CIs e o ensaio elétrico seguem pendentes.

## Fontes do fabricante

A [página fornecida](https://www.lcdwiki.com/2.8inch_ESP32-S3_Display_E32C28P/E32N28P) devolveu HTTP 403 no ambiente Cloud. Em 24/12/2026 consultamos os **documentos da LCDWIKI** por cópias no GitHub, identificados pelo título, códigos, diagramas e tabelas internos. Os links abaixo fixam o conteúdo consultado. A comparação entre espelhos não atesta a revisão mais recente no site nem a procedência da unidade. Não usamos a configuração de outro projeto para atribuir GPIOs.

| Referência                                                                                                                                                                                                                                                     | Conteúdo consultado                                                                                                                                           | SHA-256 do PDF                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| [E · ES3C28P & ES3N28P Specification V1.0, CR2025-MI6872](https://raw.githubusercontent.com/fortuna/ESPHomeCollection/d0741a20e91ff3be7cf9431c3285465d426b6736/boards/hosyond-es3c28p/docs/ES3C28P_ES2N28P_Specification_V1.0.pdf)                             | pp. 5–9, características e conectores. §4.2, pp. 10–12, alocação de pinos. O arquivo traz ES2N28P no nome, mas a capa e o texto identificam ES3C28P e ES3N28P | `722ef738dc93662653f61dd54e307f7360e64162fc85bf3fe3eb9237e939c586` |
| [M · 2.8inch IPS ESP32-S3 ES3C28P & ES3N28P User Manual, CR2025-MI6875](https://raw.githubusercontent.com/fortuna/ESPHomeCollection/d0741a20e91ff3be7cf9431c3285465d426b6736/boards/hosyond-es3c28p/docs/2.8inch_IPS_ESP32-S3_ES3C28P_ES3N28P_User_Manual.pdf) | pp. 5–9, 12–14, 20 e 22. LCD, memória, touch, áudio e backlight                                                                                               | `aff14586017ee85e581db89ea50812ace642f9effe3d31d3af11d12c12d9ef7b` |
| [S · 2.8inch ESP32-S3 Display Schematic, 11/06/2025](https://raw.githubusercontent.com/fortuna/ESPHomeCollection/d0741a20e91ff3be7cf9431c3285465d426b6736/boards/hosyond-es3c28p/docs/2.8inch_ESP32-S3_Display_Schematic.pdf)                                  | Diagrama de alimentação, USB, MCU, LCD, touch, cartão e áudio                                                                                                 | `f82f969a519085ef2aa15d90af6bf067467cd0f1985f635606dccf8724d304a1` |

E e S coincidiram byte a byte com o [segundo espelho](https://github.com/celer/esphome_esp32-s3-2.8-display/tree/80f6eac7cf93b595b5f5a7ddff507c5e00d3ae49/docs). Caminhos de origem para conferência posterior no domínio do fabricante — [manual](https://www.lcdwiki.com/res/ES3C28P/2.8inch_IPS_ESP32-S3_ES3C28P_ES3N28P_User_Manual.pdf) e [esquema](https://www.lcdwiki.com/res/ES3C28P/2.8inch_ESP32-S3_Display_Schematic.pdf).

## Confirmado na documentação do modelo

- ESP32-S3R8 no esquema, Wi-Fi 2,4 GHz, flash externa de 16 MB e PSRAM OPI de 8 MB segundo E, M e S. A compilação assume QIO/OPI. Confirmar componente e modo antes de pensar em gravar.
- E §3.2 e M pp. 5–7 descrevem IPS TFT ILI9341V 240 × 320, SPI de quatro linhas, área ativa de 43,20 × 57,60 mm em retrato. O projeto usa RGB565 e área lógica completa 320 × 240 em paisagem.
- E §3.3 e M p. 12 descrevem FT6336G capacitivo na variante C, I²C 0x38. A variante N não tem touch. O barramento é compartilhado com o codec ES8311 (0x18, M p. 22) e conector I²C.
- M pp. 9 e 22 descrevem microfone MEMS de entrada inferior, codec ES8311 com áudio I²S e conector de alto-falante. **Há divergência sobre U6.** M pp. 9 e 13 cita FM8002E. S indica SC8002B. Confirmar marcação, carga, ganho e habilitação antes de projetar qualquer teste de áudio.
- USB-C com USB nativo, MicroSD, conectores de bateria BAT, UART, I²C, expansão e alto-falante. Não conectar acessórios nesta fase.

## Pinagem documental

Números são GPIOs do ESP32-S3 conforme E §4.2, cotejados com os sinais em S. A tabela não autoriza uso como pinos livres. O laboratório só inicializa os barramentos sob comando.

| Recurso              | Sinais                                                                            | Uso no laboratório                                                                       |
| -------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| LCD SPI              | CS 10 ativo baixo, RS/DC 46, SCK 12, MOSI 11, MISO 13                             | Apenas após comando LCD. Dados com DC alto                                               |
| Reset do LCD         | CHIP_PU compartilhado com reset do S3                                             | Sem GPIO de reset no driver                                                              |
| Backlight            | 45, ativo alto, PWM permitido (M p. 20)                                           | Teste manual com intensidade limitada                                                    |
| Touch                | SDA 16, SCL 15, RST 18 ativo baixo, INT 17 ativo baixo                            | Leitura endereçada por polling. Não dirigir RST/INT                                      |
| USB-C                | D− 19, D+ 20                                                                      | CDC nativo, sem adaptador externo                                                        |
| UART0                | TX0 43, RX0 44                                                                    | Sem fios. A descrição textual de E repete recepção, usar os rótulos TX0/RX0 e conferir S |
| MicroSD SDIO         | CLK 38, CMD 40, D0 39, D1 41, D2 48, D3 47                                        | Inativo                                                                                  |
| Codec e amplificador | MCLK 4, BCLK 5, LRCLK 7, GPIO6 ← ASDOUT do codec, GPIO8 → DSDIN do codec ([análise](etapa-06.md#análise-documental-do-áudio-28122026)), SDA 16, SCL 15, habilitação 1 ativa baixa | Inativos                                                                                 |
| Outros               | BOOT 0, RGB 42, ADC da bateria 9, expansão 2, 3, 14 e 21                          | Sem utilização                                                                           |

## Decisões de software e pendências

O [driver de referência ILI9341 1.6.2](https://github.com/adafruit/Adafruit_ILI9341/blob/1.6.2/Adafruit_ILI9341.cpp) seleciona paisagem nas rotações 1 e 3 por MADCTL. O laboratório usa a rotação 1 e permite 3 para conferir a orientação oposta. A correspondência com a borda do USB, cores, alinhamento físico e o sentido dos eixos do sensor precisam ser medidos. A rotação de software não prova a orientação mecânica. Frequências de ensaio de 8 MHz para SPI, 100 kHz para I²C e PWM de 5 kHz em 8 bits são escolhas conservadoras de software.

O decodificador usa leitura de TD_STATUS em 0x02 e registros com passo de seis bytes conforme a [referência de protocolo da família FocalTech no ESP-BSP](https://github.com/espressif/esp-bsp/blob/850ee485e9b03c32bc2a2bbc433dbfe98c132a6d/components/lcd_touch/esp_lcd_touch_ft5x06/esp_lcd_touch_ft5x06.c). Aceita até dois contatos se reportados. O protocolo específico da revisão, o multitoque e a calibração ainda dependem de verificação. Não se usa ACK como identificação conclusiva do CI.

**Pré-requisitos para gravar.** Confirmar revisão, alimentação, memória, compatibilidade de inicialização e recuperação da demonstração na unidade. Siga o [roteiro de bancada](bring-up.md).
