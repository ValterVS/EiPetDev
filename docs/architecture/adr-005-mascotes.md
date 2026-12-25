# ADR 005 — Personalidade local e vínculo no perfil

Aceita para a Etapa 04. A escolha artística segue aberta.

## Separar reação, conversa e armazenamento

O cliente deriva uma pose a partir do estado da conversa e das preferências. A decisão visual nunca cria mensagens. O catálogo em `apps/web/app/pet.ts` limita expressões, cenas, estilos e movimentos. O único som local catalogado é silêncio. A voz sintetizada continua exclusiva do fluxo de resposta. Nome, traços e vínculo ficam fora dos prompts e da contabilidade. Não há nova chamada de classificação. Uma falha na resposta HTTP mantém o tratamento de erro dos contratos anteriores. Na camada de apresentação, uma sugestão desconhecida de emoção cai em expressão tranquila e uma reação desconhecida vira aceno. Não se interpretam URLs, código ou marcação da IA.

| Evento do painel                        | Decisão visual                                                     |
| --------------------------------------- | ------------------------------------------------------------------ |
| Inicialização, conexão ou retomada      | Olhos fechados, espera e aceno breve ao reabrir conversa           |
| Edição, permissão, gravação ou revisão  | Escuta e ondas laterais                                            |
| Fim da gravação, transcrição ou análise | Concentração e reticências                                         |
| Preparação ou reprodução                | Boca e reação permitida, com texto preservado                      |
| Volta da resposta à espera              | Comemoração por até 1,4 s se habilitada e fora do intervalo mínimo |
| Cancelar entrada ou processamento       | Interrompe a reação ativa e volta à espera                         |
| Erro ou perda de rede                   | Expressão própria de erro ou cena dessaturada                      |
| Inatividade                             | Gesto de até 900 ms por intervalo, repouso aos 180 s               |

Os temporizadores do navegador são liberados ao trocar de fase. A redução de movimento do sistema ou do painel desativa animações e gestos ociosos. Não há eventos espontâneos durante captura, análise ou voz. O servidor continua com suas verificações normais de prontidão, independentes do relógio visual. O estúdio é uma rota estática interativa, sem leitura de perfil.

## Dados e transações

A migração incremental V3 acrescenta `pet` (JSONB anulável, no máximo 1.024 bytes na representação textual do PostgreSQL) e `bond` à linha única de local_profile. Não se usa o ledger para inferir hábitos. O registro prévio de preferências tinha apenas a flag de histórico e revisão. Preservamos a forma dessas rotas. A v3 acrescenta [operações próprias](fluxo.md#perfil-na-v3). O perfil inclui uma versão inteira para futuras migrações. O servidor aceita somente o objeto completo com as chaves conhecidas. O cliente verifica o OpenAPI via Ajv. Em caso de edição simultânea por duas abas, prevalece a última gravação explícita. Não há sincronização contínua entre abas.

O contador parte de zero e satura em um milhão. É incrementado em Ideas.finish somente no ramo de persistência, sob o lock e a transação da interação. Uma falha reverte ambos. A idempotência existente impede uma segunda contagem. A troca temporária continua sem gravação de vínculo. A atualização manual de preferências não grava o contador, não muda a revisão de privacidade e não cria operações. O reinício explícito do vínculo zera o agregado. Uma nova interação que concluir depois dele pode somar um ponto.

## Núcleo embarcado

O firmware recebe de Storage uma cópia compacta dos traços e uma contagem confirmada, hoje simuladas. Não há acesso do dispositivo ao perfil administrativo, gravação em flash ou transmissão de nomes. O dispositivo calcula a fase com os mesmos marcos do painel. Não aumenta o total por conta própria, pois o backend decide se uma troca é persistente. Os catálogos TypeScript e C++ têm representações distintas. Ao ampliar as opções, atualize os dois, o contrato e o validador Java. O E2E compara ID, expressão e movimento em escuta entre o executável e o navegador.

Personality tem limite de 16 bytes conferido na compilação. Frame entrega ao Display uma expressão e um movimento permitidos. No repouso, o laço só pede redesenho quando a pose muda. A HAL usa o relógio existente, com diferenças em milissegundos sem sinal. Valores inválidos voltam ao Tamu. A sinalização de erro persiste se o contrato REST for recusado. Nenhum SVG ou fonte do navegador entra no binário. Para a bancada, medir sprites indexados e desenho parcial antes de escolher o formato. A alternativa estática usa o mesmo rosto sem movimento. Capacidade real de memória, tela e taxa de atualização aguardam a [identificação física](../hardware/bring-up.md).

## Extensão aceita na Etapa 04.1

A espera do painel é econômica e obedece ao intervalo de gestos. Herdar essa pose imóvel na demonstração escondia a animação. No estúdio a cena automática interpreta espera como respiração contínua, erro como tremor breve recorrente, offline como atenuação e repouso como balanço lento. São variantes de apresentação. A máquina de estados, os eventos de conversa, o vínculo, os contratos de interação e a HAL permanecem iguais.

O relógio é o das animações CSS do navegador. As partes do SVG animam transformações e opacidade, sem temporizador de rede nem renderização React por quadro. Pausar mantém a posição com `animation-play-state`. Reiniciar recria apenas a dupla. A preferência de movimento reduzido, a intensidade zero ou a escolha Parado suprimem o movimento. Em ausência de suporte o SVG já representa a pose. Favoritos locais são independentes das preferências persistidas.

Os oito IDs foram acrescentados ao final do catálogo C++, mantendo os ordinais dos quatro primeiros. Há limites de compilação de 16 bytes por perfil e 192 bytes para o conjunto. Os SVGs e os controles da prévia ficam na web. As sugestões de camadas e sprites das fichas são hipóteses para medições futuras. Nenhum driver físico foi adicionado.

## Revisão 04.2 · Relógio de animação independente do CSS

A direção visual passou a ser cartoon 2D. O painel e o estúdio compartilham `Scene` e `useMotion`. Os nomes provisórios Debug, Mouse, Code e Fox correspondem aos IDs originais rebim, tamu, ziper e fagulha. O contrato de preferências v1 continua lendo os dois valores históricos de estilo. A adaptação é local e só persiste em gravação explícita.

O relato de imagem estática no Mac motivou substituir os ciclos de keyframes CSS por transformações SVG diretas. A cada `requestAnimationFrame`, o relógio virtual avança com o delta limitado a 100 ms e multiplicado pela velocidade. A função pura `sample` calcula deslocamento do corpo, respiração, piscada, olhar, boca, detalhes e sinais. O renderizador mantém referências aos grupos da cena, sem rede ou renderização React por quadro. O CSS apenas suaviza mudanças de postura. A indicação de reprodução requer avanço efetivo do relógio.

Pausar e ocultar a página interrompem o relógio. Retomar preserva a fase. Reiniciar recria os quadros. Movimento reduzido e intensidade zero removem transformações dinâmicas. O modo Parado também mantém a cena estática. Sem JavaScript, o HTML já contém o SVG. No painel, frequência zero desliga o movimento ocioso e os gestos espontâneos. O retorno de uma conversa, os estados operacionais e a fala continuam sob controle do fluxo existente.

A regressão de abertura exige mudança de geometria durante cinco janelas em 15,4 segundos e comparação entre imagens. O teste de fala mede a altura da boca dos quatro personagens. A CI inclui Chromium e WebKit no Linux. A causa exata no equipamento do proprietário e a homologação no Safari/macOS continuam abertas.
