# Estúdio de mascotes · Etapa 04

Os quatro companheiros e os dois estilos são provisórios. O primeiro perfil usa **Tamu em pixel art** para manter o vale florido da versão anterior. A escolha definitiva continua aberta.

## Compare em 320 × 240

1. Abra [o estúdio](http://127.0.0.1:3000/mascotes) ou **Comparar protótipos** abaixo do simulador. Se usar a porta 3001, abra http://127.0.0.1:3001/mascotes. A comparação abre em outra aba para preservar a conversa.
2. Escolha um personagem e um estado. Os dois quadros usam a mesma pose e o mesmo fundo. Em telas estreitas eles se empilham e podem encolher. Em monitor largo cada quadro mede 320 × 240 pixels CSS. Use Tab, Enter e setas para navegar.
3. Varie cenário, expressão, movimento e intensidade. Mudar o estado recupera a expressão e a animação automáticas. Trocar o personagem seleciona seu cenário de origem. A intensidade é mantida para a comparação.
4. Pause o movimento e veja se ainda consegue distinguir escuta, processamento, resposta, erro e repouso. O estúdio não altera o perfil. Volte ao painel para aplicar a escolha.

## Os quatro protótipos

| Personagem e tom                                                                          | Silhueta e cores principais                                                       | Escuta, dúvida e análise                                                                                  | Resposta, festa e erro                                                       |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [Rebim](../evidencias/04/rebim.png), robô da oficina, direto e preciso                    | Visor escuro, antena e braços modulares. Gelo #E8F6FF, aço #89ADD9, coral #FF8659 | Antena verde, sobrancelha elevada na dúvida, LEDs estreitos na análise                                    | Aceno contido, comemora com inclinação, antena vermelha e olhos em X no erro |
| [Tamu](../evidencias/04/tamu.png), ratinho do vale, curioso e gentil                      | Orelhas redondas, folha e lenço. Mel #FFB057, terracota #CB6040, menta #42CA93    | Olhar curioso, inclinação no cartoon, olha de lado na análise                                             | Acena ao falar, salta ao comemorar, aperta os olhos se algo falha            |
| [Lúmia](../evidencias/04/lumia.png), dragão da lagoa, imaginativo e confiante             | Chifres, estrela e asas. Lavanda #C3A0FF, violeta #8660D3, ouro #FFCC62           | Estrela acesa na dúvida e na escuta, olhar lateral ao pensar                                              | Aceita movimentos expressivos, comemora com brilho, olhos em V no erro       |
| [Zíper](../evidencias/04/ziper.png), fantasma de terminal em órbita, breve e bem-humorado | Fones, raio, base ondulada e cursor. Lima #B0ED70, jade #47BD8F, lilás #9A87FF    | Pisca em espera, escuta com olhar atento, levanta uma sobrancelha na dúvida, concentra o olhar na análise | Ritmo rápido, salto ao comemorar, olhos em Z no erro                         |

![Comparação de Tamu em escuta](../evidencias/04/tamu.png)

[Versão móvel](../evidencias/04/mobile.png) · [Personalização no painel](../evidencias/04/personalizar.png) · [Quadro do laboratório em gravação](../evidencias/04/device.png). Capturas do Chromium em Linux, com dados de teste. O quadro do laboratório combina a cena do estúdio com estado e comandos do núcleo nativo.

## Preferências e privacidade

No painel, abra **Personalizar**. Trocar de personagem carrega os traços e o nome do novo personagem, preservando estilo e preferência de fala. Há um perfil ativo por instalação. O nome pode ter de 1 a 20 caracteres, começar com letra ou número e incluir letras latinas acentuadas do português, espaços, números, hífen e sublinhado. Use **Salvar preferências** para manter a escolha. A prévia funciona sem backend e se perde ao recarregar. **Restaurar padrões** propõe os padrões do personagem atual. **Excluir personalização** apaga a escolha salva.

O esquema v1 agrupa oito níveis inteiros de 0 a 3, o estilo de comemoração e a preferência de fala. O ritmo visual varia com a energia. A curiosidade muda o olhar de escuta, o humor afeta piscadelas, a objetividade orienta o olhar durante a análise, o acolhimento muda a saudação ao retomar e a ousadia permite saltos ou brilho sugeridos pela análise. A intensidade controla o deslocamento e a inclinação. Zero mantém a pose estática. A comemoração pode usar aceno, salto ou brilho. A preferência de fala aceita voz do navegador ou somente texto. Mudo tem prioridade. O tom descreve a atuação local. O texto gerado e a voz disponível no sistema continuam os da conversa.

A frequência permite desligar os gestos espontâneos ou espaçá-los em 60, 30 ou 15 segundos. Após três minutos em espera o mascote pode descansar. Retomar a interação o acorda imediatamente. Em movimento reduzido as indicações de estado continuam visíveis. Nenhuma dessas ações produz sons, mensagens no histórico, tokens ou compras.

Cada troca efetivamente salva soma um ponto ao vínculo compartilhado. A partir de zero, dez, quarenta e cem pontos as fases são **Primeiro encontro**, **Companhia**, **Parceria** e **Dupla criativa**. Não há tarefas obrigatórias, penalidade por ausência, recompensas pagas ou funcionalidades bloqueadas. Com histórico desligado a contagem pausa. Para começar de novo, use **Zerar vínculo** e confirme. [Dados guardados e exclusão](../privacidade.md) · [Implementação e contrato](../architecture/adr-005-mascotes.md).

## Como testar no Mac e no Windows

Para um clone existente, confira `git status -sb` e preserve edições locais antes da troca de branch. Na raiz limpa, com Git, Node 24 e Corepack conforme o [README](../../README.md), execute em ambos os sistemas

```sh
git fetch origin
git switch feat/pet-personalities
git pull --ff-only origin feat/pet-personalities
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

As silhuetas, expressões e cenários são SVGs autorais em [characters.tsx](../../apps/web/app/characters.tsx) e [scene.tsx](../../apps/web/app/scene.tsx). O vale reaproveita a arte do próprio projeto. Nenhuma imagem de terceiros, pacote de personagens, imagem de IA ou arquivo de som foi incorporado. Mantivemos os ícones Lucide e a fonte Manrope já usados no painel, sujeitos às respectivas licenças. A arte nova segue a política de distribuição do repositório, sem concessão de licença adicional.

A pixel art usa contornos em degraus, bordas nítidas e animação em passos. O cartoon usa curvas, rotação e boca articulada. Ambos são SVG no navegador. Para a primeira prova de tela, recomendamos começar pelo pixel art com sprites indexados. Um sprite hipotético de 56 × 56 em 4 bits por pixel exigiria 1.568 bytes por quadro, antes de paleta e metadados. O custo efetivo de memória, o tempo de desenho e a legibilidade na tela física permanecem desconhecidos. Compare os dois estilos à distância de uso e registre acertos de identificação de estado, contraste e custo por quadro antes de definir o estilo. A placa segue PENDING_HARDWARE.
