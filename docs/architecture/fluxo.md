# Arquitetura da simulação

O navegador roda o painel Next.js e uma representação do dispositivo. O componente de tela recebe o estado e desenha o cenário SVG. O painel mantém os controles, a última resposta e até oito eventos em memória. Não há armazenamento de frases no servidor.

1. A inicialização passa de `booting` a `idle`. Uma sondagem independente consulta `GET /api/health` a cada 10 s. A prontidão da API é independente da simulação de rede e do banco.
2. Falar ou digitar leva a `listening`. O simulador envia o texto aparado por `POST /api/v1/interactions` e entra em `thinking`. O limite é de 280 pontos de código. Envios repetidos ficam bloqueados.
3. O Spring valida o JSON e seleciona uma das duas respostas locais. O cabeçalho `X-Request-Id` muda por requisição. O corpo é estável. O log do POST contém o ID e o status.
4. O cliente valida a resposta pelo [OpenAPI v1](../../packages/contracts/openapi.v1.json). Após pelo menos 650 ms de processamento visível, o estado `speaking` mostra a fala escrita e usa emoção e reação para mudar o SVG. Depois de 1,7 s o estado seguinte é `idle`. A última resposta continua visível.
5. Timeout de 5 s, falha HTTP ou formato incompatível levam a `error`. É possível corrigir a frase ou reenviar. O modo `offline` bloqueia envios e sondagens. Sair dele reinicializa o dispositivo. O reinício manual limpa a frase. Interrupções cancelam os efeitos ativos para que respostas tardias não mudem a tela.

O redutor puro em `apps/web/app/machine.ts` decide as transições. O hook `use-simulator.ts` coordena rede, relógio e cancelamento. O CORS no perfil local se limita ao painel na porta 3000. Web e API usam loopback. Não há autenticação nem exposição planejada à rede.

O PostgreSQL fica isolado no Compose. As propriedades de conexão do perfil local reservam a configuração de uma futura camada JDBC. A prontidão do banco é verificada no próprio container. Não há dependência JDBC, tabelas ou migrações.

O futuro firmware será outro consumidor do contrato. Poderá traduzir uma reação em recursos LVGL próprios. A lógica de apresentação web, os prazos visuais e o layout SVG não fazem parte do protocolo. Transporte seguro, reconexão e limites de memória na placa ainda exigem validação.
