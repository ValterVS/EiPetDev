# Primeiro laboratório LCDWIKI ES3C28P

**PENDING_HARDWARE · placa recebida, homologação física pendente.** A inspeção inicial preserva o firmware de fábrica. Use apenas a conexão USB. O primeiro upload segue os pré-requisitos de bancada abaixo.

## Inspeção inicial, quando autorizada

Antes de energizar, fotografe os dois lados, serigrafia, revisão, marcação de componentes e conectores. Compare com o [registro da LCDWIKI](hipoteses.md). Pare se houver danos, dúvida de identificação, cheiro, aquecimento, consumo anormal ou reinícios. Desconecte o USB antes de manipular a placa.

1. **USB-C.** Deixe a placa sobre superfície seca e não condutiva. Use apenas um cabo USB-C de dados conectado ao computador. Sem bateria, fios, cartão, alto-falante adicional, hub alimentado ou segunda fonte. Faça a primeira leitura de portas abaixo antes de conectar e repita depois.
2. **Enumeração.** No Terminal do MacBook Apple Silicon, com o ambiente [PlatformIO](../../firmware/device/README.md) ativado, compare os resultados das três consultas.

   ```sh
   system_profiler SPUSBDataType
   find /dev -name 'cu.*' -print
   pio device list
   ```

3. **Identificação no macOS.** Anote somente modelo, porta nova e VID/PID. Um nome como `/dev/cu.usbmodem…` é uma possibilidade. Confirme desconectando e reconectando. Se não houver diferença, teste outro cabo de dados ou porta e verifique permissões USB do Mac. Não instale drivers aleatórios, não pressione BOOT e não tente forçar o modo de download. No Windows, compare `Get-PnpDevice -PresentOnly -Class Ports` e `pio device list`.
4. **Monitor serial.** Confira a taxa documentada do firmware instalado. A velocidade 115200 é a deste laboratório, sem garantia para o software de fábrica. Feche outros monitores e use a porta efetivamente identificada. Execute uma linha por vez no Mac. Informe a porta e a taxa ao executar cada `read`. Se `lsof` indicar a porta em uso, pare antes de abrir o monitor. A abertura pode causar reenumeração ou reset. Não envie comandos à demonstração.

   ```sh
   read -r PORTA
   read -r TAXA
   lsof "$PORTA"
   pio device monitor --port "$PORTA" --baud "$TAXA" --dtr 0 --rts 0
   ```

   Saia com Ctrl+C. No PowerShell use `$porta = Read-Host 'Porta COM'` e `$taxa = Read-Host 'Taxa'`, depois `pio device monitor --port $porta --baud $taxa --dtr 0 --rts 0`.
5. **Boot de fábrica.** Observe a demonstração e eventuais mensagens de reset, brownout ou falha de memória. Silêncio na serial não prova defeito. Não publique identificadores, redes, logs brutos ou credenciais.
6. **Diagnóstico passivo.** Registre apenas os dados já expostos pelo boot. Não modifique eFuses, partições, segurança, periféricos ou armazenamento. Desligue pelo USB e encerre aqui a primeira inspeção.

## Barreira antes de qualquer gravação

Antes de gravar, confirme a revisão e os sinais na unidade, a memória, o modo de boot e o plano de partições. Revise a segurança da unidade, confirme um método confiável de backup e recuperação do firmware de fábrica e obtenha autorização específica do proprietário. O upload do laboratório sobrescreve o bootloader, a tabela de partições, os dados de seleção de boot e a aplicação nas regiões correspondentes.

Para a bancada autorizada neste Mac, o script aceita exclusivamente o alvo `upload` de `es3c28p_lab`, com o perfil de 16 MB e QIO/OPI e a porta `/dev/cu.usbmodem101` explícita na linha de comando. O VID/PID `303A:1001` identifica a interface Espressif. A identificação da revisão da LCDWIKI é feita na unidade. `s3_compile`, apagamento, upload de filesystem, depuração e comandos ou opções de uploader personalizados ficam bloqueados pela proteção dos alvos S3.

```sh
pio run -d firmware/device -e es3c28p_lab -t upload --upload-port /dev/cu.usbmodem101
```

A enumeração USB e a simulação de upload do SCons confirmaram a porta e o comando de bancada. A simulação mostrou gravação nos offsets `0x0000`, `0x8000`, `0xe000` e `0x10000`, sem opção de apagamento integral. A revisão da placa, a memória física e a recuperação da imagem de fábrica seguem sem confirmação. Display e toque aguardam ensaio na unidade.

## Laboratório após instalação autorizada

O alvo `es3c28p_lab` tem comandos ASCII por linha na serial USB a 115200. Inicializa apenas o console e imprime diagnóstico. Não há toque, tela, rádio, áudio ou conexão automática com servidores no boot. Não enviar esses comandos ao software de fábrica.

- `info` reapresenta as capacidades documentais e as leituras do S3, incluindo revisão do silício, núcleos, flash, PSRAM disponível e heap. A revisão do silício difere da revisão da PCB. Comparar com os documentos antes de prosseguir. Parar caso a memória ou o chip não coincidam.
- `back` encerra o teste e volta ao diagnóstico. `off` desliga o backlight e encerra a leitura e o rádio. Após 60 s de teste o laboratório volta à espera. A tela pode continuar inicializada. Para retornar ao estado elétrico inicial, desconectar o USB. Nenhum parâmetro de teste é salvo.
- Erros detectados encerram o teste e aparecem na serial. Se o LCD estiver ativo, uma tela de erro indica o retorno. Um painel sem resposta exige inspeção visual. Uma chamada de desenho bem-sucedida não comprova imagem física.

7. **Display.** Após `info`, envie `lcd`. Confira borda branca contínua, seta de topo, cantos 1 a 4 no sentido horário, 320 × 240 em paisagem. `rotate` alterna as duas orientações paisagem. `rgb` mostra barras vermelha, verde, azul, branca e preta com moldura amarela. Verifique inversão, cores, corte e cintilação. `dim` e `bright` usam 32/255 e 160/255, com 96/255 ao abrir. Use `back` e `off` ao encerrar.
8. **Touch.** `touch` pode ser usado só com a serial ou após `lcd`. Compare coordenadas brutas e lógicas. Toque e solte os quatro alvos em sequência. O teste de calibração exige acerto a até 16 pixels por eixo nos centros (22,22), (297,22), (297,217), (22,217). Verifique a indicação 4/4. Teste dois contatos apenas se disponíveis. VOLTAR aceita um toque único em x de 104 a 215 e y de 178 a 225. Use `back` se o sensor falhar. Repita após `rotate`. Não há correção automática nem persistência dos desvios.
9. **Wi-Fi.** Após `off`, use `wifi` em ambiente permitido. A varredura passiva assíncrona imprime só a quantidade de redes. Zero é um resultado possível. Não solicita senha, não faz associação nem chama a API. O teste desliga o rádio ao terminar, em erro, por `back` ou após 12 s. Associação e alcance continuam pendentes.

## Etapas posteriores sem implementação neste laboratório

10. **Microfone.** Confirmar encapsulamento, alimentação, ES8311, compartilhamento de I²C, relógios I²S e ganho antes de um ensaio consentido em RAM. Descartar o sinal.
11. **Alto-falante.** Resolver a divergência de U6, confirmar o circuito, impedância e potência. Somente com instruções e autorização separadas, iniciar com saída silenciada e sinal conhecido em nível mínimo.
12. **MicroSD.** Confirmar interface, tensão e linhas de boot. Em ensaio futuro, usar cartão de teste e somente leitura, sem formatação.
13. **Backend simulado.** Primeiro validar `pnpm device` no computador. Só após transporte TLS autenticado e escopo restrito haverá ligação de bancada. Não expor a API atual à LAN. Conferir reconexão, cancelamento, idempotência, privacidade e ausência de custos.

Para cada item anote data, revisão, fonte, versão do binário, resultado esperado, observação, evidência sanitizada e decisão de prosseguir ou parar.
