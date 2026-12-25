# ADR 006 — Aplicação física e interface HTTPS de bancada

Decisão para a Etapa 05. A homologação do firmware desta etapa ocorre separadamente do bring-up USB da [Etapa 03.1](../hardware/bring-up.md).

## Interface e gráfico

`es3c28p_physical` herda o perfil da unidade LCDWIKI ES3C28P. Conserva ILI9341V, SPI a 8 MHz, inversão INVON, backlight e FT6336G com a conversão de paisagem já exercitada. O laboratório de diagnóstico e o emulador continuam com seus próprios alvos.

Foi escolhido Adafruit GFX sobre o driver instalado. LVGL 9.2 oferece invalidação, teclado, widgets, animação e flush parcial, mas exigiria outra camada de entrada, renderização e temporização para esta tela. Sua documentação recomenda, no modo parcial, ao menos um décimo da área de tela por buffer. Em 320 × 240 RGB565, isso equivale a 15.360 bytes por buffer; um framebuffer inteiro consome 153.600 bytes. Não compilamos LVGL para comparar tamanho ou FPS. [Interface de display do LVGL](https://lvgl.io/docs/open/9.2/porting/display)

O renderizador adotado mantém um buffer de 208 × 146 RGB565 em PSRAM (60.736 bytes), alocado uma vez. O painel transmite essa região em uma operação SPI por quadro e redesenha os controles quando o estado muda. A cadência solicitada é 78 ms. A transferência ideal de 60.736 bytes a 8 MHz ocupa cerca de 61 ms, antes da rasterização e da sobrecarga; nenhum desses números é um FPS medido. A ausência de PSRAM mantém os controles acessíveis e sinaliza a falha do desenho.

Debug mantém visor, antena e LEDs. Mouse mantém orelhas arredondadas, cauda, bigodes e folha. Code mantém a silhueta de fantasma, fones e cursor. Fox mantém orelhas triangulares, pelagem laranja, focinho claro e cauda. As formas vetoriais simplificam os contornos e cenários do cartoon aprovado. A pose contínua é calculada localmente pelo relógio, com respiração, piscada, olhar, deslocamento e acessórios. Escuta é a confirmação de envio de texto de teste. O estado da rede e os resultados HTTPS movem a interface entre offline, processamento, resposta, comemoração e erro.

## Rede e privacidade

Um processo HTTPS opt-in escuta em um IPv4 privado na porta 8443 e só admite o IPv4 reservado para a placa. Ele autentica uma credencial individual e encaminha somente GET hello/profile, POST turns e DELETE operations com UUID. Spring e PostgreSQL conservam loopback. O gateway usa outro token no trecho de loopback e o Spring continua exigindo o provedor simulado. A rota de perfil é uma extensão aditiva do contrato de dispositivo v1 e lê a mesma projeção validada do painel. O áudio e as rotas administrativas ficam fora do gateway.

O dispositivo usa CA dedicada e verifica a cadeia, o nome e a validade pelo cliente TLS. O provisionamento inicial do relógio UTC é por USB, sem depender de NTP público. Ausência de CA ou de horário plausível bloqueia HTTPS. Certificado desconhecido, divergência de nome e falha TLS são erros de conexão. O gateway não segue redirecionamentos. O cliente só envia uma vez por ação touch, com UUID e cursor opaco. Cancelar descarta resposta tardia e solicita DELETE em uma segunda conexão, sujeito à corrida com a conclusão já efetivada. A resposta tem limite de bytes e validação de tipos. Gateway, placa e painel nunca recebem chaves do provedor de IA como parte do protocolo físico.

## Preferências e limites

O painel e o perfil Spring são a fonte de verdade do nome, cenário, intensidade, frequência e vínculo. O dispositivo consulta o perfil ao conectar e em intervalos, conserva um cache local e oferece seleção local dos quatro personagens; “Usar mascote do painel” remove o override. Outros mascotes do painel não substituem o selecionado fisicamente. A placa opera exclusivamente em texto. A preferência de fala pode ser transportada no perfil, mas não ativa TTS. A configuração de Wi-Fi e o mudo são locais. A projeção visual embarcada ainda não reproduz integralmente os traços de personalidade do estúdio.

SSID, senha, host, token e cache de perfil ficam em NVS. A flash desta etapa não tem proteção de confidencialidade comprovada. Esquecer a rede remove a chave lógica e interrompe a associação; isso não garante sanitização forense. Troque a credencial do gateway quando necessário. Não altere eFuses para o bring-up. O handle e a resposta do turno ficam em RAM.
