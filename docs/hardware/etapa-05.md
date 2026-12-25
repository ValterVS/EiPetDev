# Etapa 05 — Bancada física da ES3C28P

| Componente   | Configuração                                                                 |
| ------------ | ---------------------------------------------------------------------------- |
| Placa e tela | LCDWIKI ES3C28P, ILI9341V 320 × 240 em paisagem, FT6336G                     |
| Firmware     | `es3c28p_physical`; diagnóstico anterior em `es3c28p_lab`                    |
| Backend      | Java 21, Spring em 127.0.0.1:8090, PostgreSQL descartável, provedor simulado |
| Gateway      | Node.js 24 em IPv4 privado, HTTPS 8443, somente o IP reservado da unidade    |

[Decisão técnica e limites](../architecture/adr-006-dispositivo-fisico.md) · [Registros físicos anteriores](bring-up.md)

## Compilar e autorizar

Na raiz, rode `pnpm firmware`, `python3 -B firmware/device/test/upload_guard.py` (`py -3` no Windows), `node --test scripts/physical-gateway.test.mjs` e `pio run -d firmware/device -e es3c28p_physical`. Use o [guia de dependências](../../firmware/device/README.md). A cópia de CI compila sem CA local e fica offline quanto ao REST.

Antes de gravar, confirme a porta com `pio device list`, o VID/PID Espressif e a unidade física. Mostre ao proprietário resultado do build, alvo e porta e obtenha autorização específica. Defina `EIPET_PHYSICAL_UPLOAD_PORT` na sessão com a porta confirmada e execute `pio run -d firmware/device -e es3c28p_physical -t upload --upload-port PORTA_CONFIRMADA`. Use `export` no macOS ou `$env:EIPET_PHYSICAL_UPLOAD_PORT = ...` no PowerShell. O valor deve coincidir com o argumento da CLI. A proteção do alvo genérico e os bloqueios de apagamento permanecem ativos.

## Preparar a rede local

1. Use uma LAN privada, com endereços reservados para o MacBook ou Windows e a unidade. Configure um nome DNS local resolvível pelo ESP32. Autorize TCP 8443 no firewall do computador somente para o IPv4 da unidade, deixando 8090 e PostgreSQL em loopback. Mantenha o gateway desligado fora do ensaio.
2. Em uma pasta privada fora do repositório, use uma CA dedicada e um certificado de servidor com SAN DNS igual ao nome local. Use o emissor local da equipe ou OpenSSL. O gateway recebe o PEM do servidor e sua chave; só o PEM **público da CA** vai para `node scripts/physical-ca.mjs CAMINHO_CA_PEM` antes de compilar. Nunca copie a chave da CA ou do servidor para a placa. Renove e recompile quando trocar a CA. O arquivo local de confiança é ignorado pelo Git.
3. Configure no terminal privado `EIPET_PROVIDER=simulated`, `EIPET_TEST=true` e `EIPET_DEVICE_TOKEN` com uma credencial aleatória de 32 a 96 caracteres URL-safe. Remova `OPENAI_API_KEY` da sessão. Inicie o banco com `docker compose -p eipet-physical -f compose.test.yaml up -d --wait`, usando um `POSTGRES_PASSWORD` exclusivo na sessão. Use `docker compose -p eipet-physical -f compose.test.yaml port db 5432` para obter a porta dinâmica, defina `POSTGRES_PORT` com ela e rode `pnpm api`. No Windows, use `pnpm.cmd api` e `$env:NOME = 'valor'`; no macOS, use `export NOME=...`. O modo de teste evita carregar o arquivo .env habitual.
4. Em outro terminal privado, mantenha o mesmo `EIPET_DEVICE_TOKEN` e `EIPET_PROVIDER=simulated`. Configure `EIPET_PHYSICAL=true`, `EIPET_PHYSICAL_BIND` (IPv4 LAN do computador), `EIPET_PHYSICAL_PEER` (IPv4 da unidade), `EIPET_PHYSICAL_TOKEN` (credencial individual aleatória, diferente da de loopback), `EIPET_PHYSICAL_CERT` e `EIPET_PHYSICAL_KEY` (arquivos PEM do servidor). Rode `node scripts/physical-gateway.mjs`. O gateway é desligado com Ctrl+C. Encerre apenas o projeto descartável `eipet-physical` com o mesmo arquivo Compose e `down`.
5. Na placa, abra Ajustes e busque a rede, escolha o SSID e digite a senha na tela. Depois informe o host DNS sem esquema ou porta e digite a credencial individual. Abra a serial USB a 115200 e envie `clock SEGUNDOS_UTC`. Obtenha o valor com `date +%s` no macOS ou `[DateTimeOffset]::UtcNow.ToUnixTimeSeconds()` no PowerShell. Repita após uma inicialização sem horário válido. O relógio é usado para validar o certificado, sem contornar TLS.

## Ensaiar e registrar

- Sem Wi-Fi, troque os quatro mascotes e observe respiração, olhos, piscadas e acessórios. Confira o layout, cores e áreas touch. Só capture vídeo real da unidade quando autorizado. Oculte o SSID e a tela de credenciais.
- Teste senha incorreta, rede indisponível, reconexão, esquecimento e reboot. Faça um teste HTTPS com CA incorreta antes de restaurar a confiança. Nenhum texto ou token deve aparecer na serial.
- No mascote, toque em Teste e confirme em Enviar. A entrada é uma mensagem fixa identificada como teste. Faça dois envios para verificar continuidade. Interrompa um envio e desligue o gateway durante outro. Cada confirmação touch produz no máximo um POST; recuperação de rede não reenvia.
- Compare um ajuste do painel da mesma instância descartável e o comportamento offline. Os quatro perfis físicos não substituem os demais do catálogo web.
- Envie `metrics` a 115200 antes das animações, offline, durante as requisições e após uso prolongado. O contador acumulado de quadros permite calcular FPS em duas amostras. Registre heap, PSRAM, pior tempo do quadro e da rotina touch, heap mínimo observado durante trabalho de rede e duração do ensaio. O máximo da rotina touch é tempo de software, não latência ponta a ponta; para esta, filme o toque e a resposta em uma mesma sequência.

Até a homologação desta etapa na unidade, os resultados de compilação e dos testes de host não atestam cores, FPS, latência, consumo durante TLS ou estabilidade física. Microfone, áudio, bateria, MicroSD e TTS embarcado permanecem fora do escopo.

## Primeiras medições físicas da Etapa 05

- O binário de 744.928 bytes de `1a19bbc` foi gravado em `/dev/cu.usbmodem11301` com verificação dos segmentos. A serial a 115200 baud identificou o perfil físico, `FT6336G=1` e `CA=0`. O proprietário confirmou Debug no boot e os quatro mascotes em movimento após a troca por toque.
- Na tela principal offline, a serial contabilizou 124 quadros aos 11.116 ms e 262 aos 22.570 ms: 138 quadros em 11.454 ms, ou **12,05 FPS** nesse intervalo. Heap livre de 331.616 bytes, PSRAM livre de 8.320.807 bytes, buffer gráfico de 60.736 bytes. O maior tempo de um quadro nessa amostra foi 71.037 μs.
- Em uma amostra durante os ajustes de rede, o heap livre foi de 292.952 bytes e a PSRAM livre de 8.306.715 bytes. São leituras instantâneas, sem atribuição a uma fase específica de associação ou a uma sessão TLS. O máximo observado na rotina touch chegou a 60.982 μs durante o ensaio. Esse contador inclui processamento do toque e não mede latência até a atualização visual.
- A busca e a seleção de rede funcionaram. O proprietário percorreu o teclado e iniciou uma tentativa, que terminou na tela com «Tempo de Wi-Fi esgotado». A primeira imagem não identificava o motivo da desconexão. Persistência e reconexão não podem ser confirmadas até uma associação bem-sucedida.
- No primeiro boot, a biblioteca Preferences emitiu avisos de chaves `wifi`, `backend` e `profile` ausentes. A correção trata a ausência como estado inicial, diferencia a situação da conexão Wi-Fi e acrescenta às métricas estado Wi-Fi e heap mínimo durante busca e associação. Os diagnósticos de rede registram apenas estado e motivo numérico, sem nome de rede ou senha. O transporte REST continuou bloqueado durante esta sessão.

- Na repetição com `afa79b7` (binário de 746.832 bytes, mesma porta), a serial confirmou conexão e obtenção de IP. Após desligar e religar o USB, a serial reportou `wifi=1` aos 7,513 s, sem redigitação da senha. O timeout anterior não se repetiu. Queda do ponto de acesso com a placa ligada ficou sem ensaio. REST permaneceu bloqueado (`CA=0`).

### Ensaio REST com CA pública

- Na mesma porta, o binário de 941.584 bytes foi gravado com a CA pública de bancada. O boot confirmou `CA=1`, Wi-Fi e configuração UTC. Após a configuração da credencial, a serial reportou estouro da pilha da tarefa `device-rest` no primeiro handshake, com reinícios. Nenhuma resposta REST da unidade foi confirmada nessa imagem.
- O commit `7fa9598` elevou a pilha da tarefa TLS de 12 para 24 KiB. A compilação e a proteção de upload passaram. O certificado continua obrigatório. A correção precisa ser gravada e validada na unidade para concluir o ensaio físico.

- Na revalidação, a imagem `0dab0c10` completou HTTPS autenticado (`hello` 200) e três turnos simulados (HTTP 200). Nos turnos 2 e 3, o gateway confirmou o mesmo identificador de conversa. O proprietário observou animação de reação e a resposta textual. Após desligar o listener HTTPS, a placa exibiu indisponibilidade; após reabrir, voltou a receber resposta no turno 3, sem reenvio automático. A serial reportou 237.976 ms de atividade sem reinicialização ou estouro observado. O heap mínimo amostrado durante a rede foi 216.052 bytes e não mede a margem da pilha. A instrumentação separada de high-water mark compilou e aguarda gravação autorizada.

### Encerramento da homologação física da Etapa 05

- A imagem instrumentada `fe53f254` (941.824 bytes) foi gravada em `/dev/cu.usbmodem11301`. O gateway registrou os 10 turnos consecutivos pedidos e um adicional, todos com HTTP 200, provedor simulado e o mesmo identificador de conversa. A serial registrou 11 tarefas de turno concluídas e 22 operações REST no total.
- A margem mínima de pilha de `device-rest` foi de **11.892 bytes** dos 24.576 alocados, tanto nos turnos quanto no conjunto das operações. O heap livre foi de 290.428 bytes em repouso antes e depois da série. O mínimo amostrado durante a rede foi de 215.760 bytes.
- Até a amostra final em 89.813 ms de uptime, não foram observados reinícios, estouros de pilha ou falhas de alocação. Esse resultado encerra o ensaio previsto para a Etapa 05 na unidade testada. A recuperação do gateway, a continuidade e as reações já haviam sido validadas na sessão anterior. O ensaio não incluiu áudio, bateria, IA paga ou permanência prolongada.
