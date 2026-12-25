# Estúdio de mascotes · Etapa 04.2

**Debug, Mouse, Code e Fox** são os quatro candidatos prioritários, com nomes provisórios. A direção visual passou a ser somente cartoon 2D. A [comparação da Etapa 04.1](../evidencias/04.1/abertura.png) fica como registro histórico. Os demais oito candidatos permanecem em **Ver todos (12)**.

## Como comparar

1. Abra [o estúdio](http://127.0.0.1:3000/mascotes) ou **Comparar protótipos** no painel. Se usar 3001, abra http://127.0.0.1:3001/mascotes. Não é preciso iniciar banco, API ou provedor.
2. Observe Debug e Code sem clicar por 15 segundos. O corpo sobe, a sombra encolhe, a silhueta respira, os olhos passeiam e piscam. Os braços de Debug e o raio de Code oscilam.
3. Selecione A e depois Mouse na grade. Selecione B e depois Fox. Observe o movimento das orelhas, da folha e da cauda. Em **Respondendo**, acompanhe a abertura e o fechamento da boca. A demonstração visual é silenciosa.
4. Mude de estado, cenário, expressão ou animação. Uma mudança de estado recupera o gesto automático. Ajuste a velocidade entre 0,5× e 2× e a intensidade de zero a alta. **Individual** isola o primeiro personagem. **Comparar mascotes** recupera a dupla. As duas cenas usam a mesma velocidade e intensidade, com ritmos próprios.
5. Pause, retome e reinicie. Após pausar, reiniciar volta ao primeiro quadro em pausa. A redução de movimento do sistema, a intensidade zero e a escolha **Parado** preservam uma pose estática. O coração salva favoritos locais. Para aplicar um personagem à conversa use **Personalizar** no painel.

## Defeito observado e evidência

O proprietário viu apenas poses no MacBook mesmo com movimento reduzido desligado. A versão anterior dependia de animações CSS aninhadas e o indicador refletia a intenção de reproduzir. A boca escura no visor de Debug também tinha pouco contraste. O congelamento específico do Mac não foi reproduzido no Chromium Linux, onde a versão antiga se movia em desenvolvimento e produção. A causa exata naquele computador continua aberta.

A nova versão usa o relógio do navegador para atualizar diretamente os atributos dos grupos SVG. O indicador é ativado após avanço do tempo. O CSS suaviza apenas a passagem entre posturas. Sem JavaScript, a página entrega a pose em SVG. Veja a [decisão técnica](../architecture/adr-005-mascotes.md).

[Estúdio em desktop](../evidencias/04.2/inicio.png) · [Celular em tema escuro](../evidencias/04.2/mobile.png)

![Debug e Code em espera](../evidencias/04.2/idle.gif)

![Mouse e Fox respondendo](../evidencias/04.2/talk.gif)

As capturas são do Chromium Linux em desenvolvimento. Os GIFs reúnem 92 e 71 quadros reais em sequência a 15 quadros/s. No primeiro, a posição vertical do topo dos grupos variou cerca de 26 e 33 pixels CSS. No segundo, a altura das bocas variou de aproximadamente 3 a 18 pixels. O teste em execução mede 15,4 s para cada dupla, divide a observação em cinco janelas e verifica geometria, respiração, piscadas e olhar. As capturas não validam o display físico. Nenhuma chamada paga foi feita.

## Perfis em destaque

| Nome  | Identificador persistido | Personalidade e expressão                              | Detalhe animado                                   |
| ----- | ------------------------ | ------------------------------------------------------ | ------------------------------------------------- |
| Debug | rebim                    | Robô direto e metódico, curiosidade na escuta          | Braços e indicador de antena, boca clara no visor |
| Mouse | tamu                     | Ratinho atento e gentil, comemora saltando             | Orelhas e folha                                   |
| Code  | ziper                    | Fantasma de terminal bem-humorado, piscadela em espera | Raio e luz nos fones                              |
| Fox   | fagulha                  | Raposa crítica, identifica riscos                      | Cauda, orelhas e circuitos                        |

Mouse substitui Tamu como nome inicial do painel. Para perfis existentes, o cliente lê o valor antigo `pixel`, exibe cartoon e substitui os quatro nomes padrão anteriores quando coincidem exatamente. Apelidos diferentes continuam intactos. Só salvar explicitamente atualiza o perfil no banco. Nomes personalizados iguais ao antigo padrão são indistinguíveis do original e podem ser editados novamente. Não há alteração do vínculo ou da chave de favoritos.

## Preferências e privacidade

No painel, abra **Personalizar**. Trocar de personagem carrega os traços e o nome do novo personagem, preservando a preferência de fala. Há um perfil ativo por instalação. O nome pode ter de 1 a 20 caracteres, começar com letra ou número e incluir letras latinas acentuadas do português, espaços, números, hífen e sublinhado. Use **Salvar preferências** para manter a escolha. A prévia funciona sem backend e se perde ao recarregar. **Restaurar padrões** propõe os padrões do personagem atual. **Excluir personalização** apaga a escolha salva.

O esquema v1 agrupa oito níveis inteiros de 0 a 3, o estilo de comemoração e a preferência de fala. O ritmo visual varia com a energia. A curiosidade muda o olhar de escuta, o humor afeta piscadelas, a objetividade orienta o olhar durante a análise, o acolhimento muda a saudação ao retomar e a ousadia permite saltos ou brilho sugeridos pela análise. A intensidade controla o deslocamento e a inclinação. Zero mantém a pose estática. A comemoração pode usar aceno, salto ou brilho. A preferência de fala aceita voz do navegador ou somente texto. Mudo tem prioridade. O tom descreve a atuação local. O texto gerado e a voz disponível no sistema continuam os da conversa.

No painel, a frequência permite desligar os gestos espontâneos e a animação em espera ou espaçar os gestos em 60, 30 ou 15 segundos. Após três minutos em espera o mascote pode descansar. Retomar a interação o acorda imediatamente. Em movimento reduzido as indicações de estado continuam visíveis. Nenhuma dessas ações produz sons, mensagens no histórico, tokens ou compras.

Cada troca efetivamente salva soma um ponto ao vínculo compartilhado. A partir de zero, dez, quarenta e cem pontos as fases são **Primeiro encontro**, **Companhia**, **Parceria** e **Dupla criativa**. Não há tarefas obrigatórias, penalidade por ausência, recompensas pagas ou funcionalidades bloqueadas. Com histórico desligado a contagem pausa. Para começar de novo, use **Zerar vínculo** e confirme. [Dados guardados e exclusão](../privacidade.md) · [Implementação e contrato](../architecture/adr-005-mascotes.md).

## Como testar no Mac e no Windows

Para um clone existente, confira `git status -sb` e preserve edições locais antes da troca de branch. Na raiz limpa, com Git, Node 24 e Corepack conforme o [README](../../README.md), execute em ambos os sistemas

```sh
git fetch origin
git switch feat/es3c28p-bringup-animation
git pull --ff-only origin feat/es3c28p-bringup-animation
```

No Mac com nvm, use no Terminal

```sh
nvm use 24.22.3
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

No PowerShell com o Node compatível e os lançadores do projeto no PATH, use

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd dev
```

A comparação funciona com o servidor web sozinho. Para testar persistência, prepare Java 21, Docker Desktop, FFmpeg e o .env local conforme o README. Em outro terminal na raiz, execute `export EIPET_PROVIDER=simulated`, `pnpm db:up` e `pnpm api` no Mac. No PowerShell execute `$env:EIPET_PROVIDER='simulated'`, `pnpm.cmd db:up` e `pnpm.cmd api`. Em banco existente, preserve senha e volume. A API aplica a migração V3 na inicialização. Salve uma escolha e recarregue para conferi-la.

Para executar as suítes isoladas, encerre primeiro os servidores do projeto e siga o [guia de firmware](../../firmware/device/README.md) para preparar compilador, PlatformIO e Chromium. Rode `pnpm firmware`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:api` e `pnpm e2e`. O E2E inclui contratos e integração com o emulador. A validação desta entrega ocorreu em Linux. Os roteiros para macOS e Windows aguardam execução nesses sistemas.

## Arte, licença e decisão futura

As silhuetas, expressões e cenários são SVGs autorais em [characters.tsx](../../apps/web/app/characters.tsx), [newcomers.tsx](../../apps/web/app/newcomers.tsx) e [scene.tsx](../../apps/web/app/scene.tsx). O vale reaproveita a arte do próprio projeto. Nenhuma imagem de terceiros, pacote de personagens, imagem de IA ou arquivo de som foi incorporado. Mantivemos os ícones Lucide e a fonte Manrope já usados no painel, sujeitos às respectivas licenças. A arte nova segue a política de distribuição do repositório, sem concessão de licença adicional.

A arte da web não entra no binário. O firmware traz as quatro identidades e detalhes compactos para um futuro renderizador. Cor, legibilidade, desempenho, buffers e capacidade de animação física continuam sem homologação.

Para repetir os testes de movimento em dois motores no Mac, instale também `pnpm --filter web exec playwright install webkit` e rode `EIPET_WEBKIT=1 pnpm e2e` na raiz preparada. No PowerShell use `$env:EIPET_WEBKIT='1'` antes do comando. WebKit automatizado não equivale à homologação no Safari do proprietário.
