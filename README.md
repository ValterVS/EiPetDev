# EiPetDev

**Etapa 06 — Voz física em bancada.** A extensão de voz usa HTTPS, transcrição simulada no primeiro ensaio e síntese local. O microfone já foi ensaiado; o amplificador permanece bloqueado até a conferência elétrica da unidade. Há um modo OpenAI opcional, desligado por padrão e limitado por piloto. [Registro e procedimento](docs/hardware/etapa-06.md).

**Etapa 05 — Interface física e conectividade.** O perfil `es3c28p_physical` acrescenta cartoon 2D animado, configuração de Wi-Fi por toque e laboratório REST por gateway HTTPS opt-in. A unidade de bancada concluiu o ensaio físico com o backend simulado. Veja a [arquitetura](docs/architecture/adr-006-dispositivo-fisico.md) e o [registro de bancada](docs/hardware/etapa-05.md).

**Etapa 04.2 — Animação dos mascotes.** Com `pnpm dev`, abra [o estúdio](http://127.0.0.1:3000/mascotes) sem API. Compare Debug, Mouse, Code e Fox em cartoon 2D. Os nomes são provisórios. Os demais candidatos ficam em **Ver todos**. [Guia](docs/product/mascotes.md) · [Espera em movimento](docs/evidencias/04.2/idle.gif) · [Fala](docs/evidencias/04.2/talk.gif) · [ADR 005](docs/architecture/adr-005-mascotes.md).

**Etapa 03.1 — LCDWIKI ES3C28P.** A validação USB inicial confirmou upload, memória, display e toque. Áudio, microfone, bateria, Wi-Fi e REST seguem pendentes na placa. O upload de bancada exige o alvo `es3c28p_lab`, a porta USB explícita e os pré-requisitos do [roteiro USB](docs/hardware/bring-up.md). Consulte o [registro de pinagem e divergências](docs/hardware/hipoteses.md).

**Etapa 03 — Firmware e integração ESP32-S3.** Comece pelo [guia de macOS Apple Silicon e Windows](firmware/device/README.md). Execute `pnpm firmware` para o núcleo C++ e `pnpm device` para a integração isolada. O perfil genérico é exclusivo de compilação, com homologação física pendente. [Decisões e protocolo](docs/architecture/adr-004-dispositivo.md) · [Checklist da placa](docs/hardware/bring-up.md).

**Conversas por ideia.** Apresente uma proposta, responda à pergunta do EiPet e explore alternativas na mesma conversa. A biblioteca permite buscar, renomear, arquivar e retomar ideias. Cada troca separa a fala adaptável da análise. O mascote é provisório. A escala 1:1 mostra 320 × 240 pixels CSS quando há espaço.

**Já tem o clone Windows do piloto?** Siga primeiro o [roteiro para preservar a alteração de CORS, o banco e as reservas](docs/atualizacao.md).

O padrão é **simulado**, sem credenciais nem acesso a serviços de IA. A análise segue regras locais e a transcrição simulada retorna sempre uma frase de exemplo editável. O aplicativo local de usuário único salva texto e análises por padrão em PostgreSQL. O painel permanece local sem login. O laboratório usa uma credencial efêmera própria.

## Custos e atualização do piloto no Windows

O painel mostra **Consumo local** em Ideias salvas, com alertas de 50%, 80% e 100%. O teto acumulado autorizado é US$ 1,00 incluindo operações anteriores. O modo real requer configuração explícita em um terminal privado da API. Veja o [bloco PowerShell de homologação](docs/piloto.md#roteiro-somente-após-autorização).

Com os servidores desligados, clone limpo na branch do PR e o ambiente Java 21 e pnpm 10.32.1 selecionado conforme abaixo, atualize na raiz. Se houver alterações locais siga primeiro o [roteiro de preservação](docs/atualizacao.md).

```powershell
git status -sb
git fetch origin
git switch feat/es3c28p-bringup-animation
git pull --ff-only origin feat/es3c28p-bringup-animation
pnpm.cmd install --frozen-lockfile
pnpm.cmd db:up
$env:EIPET_PROVIDER = 'simulated'
pnpm.cmd api
```

Em outro terminal sem credenciais, use `pnpm.cmd --filter web dev --port 3001` com as origens configuradas abaixo. Para a homologação real, pare a API simulada e execute o bloco do piloto mantendo o mesmo banco. Jamais informe a chave no frontend.

## Pré-requisitos

- Git, Docker Desktop com Compose v2 e containers Linux, navegador moderno e FFmpeg no PATH (com decodificação de Opus e AAC, e libopus para testes).
- Node.js 24.22.3 de referência, Corepack 0.36.0, pnpm 10.32.1, JDK 21. O Node 24.19.0 também atende ao intervalo do projeto. Use o Wrapper Maven 3.9.11 incluído. Não é necessário substituir npm, pnpm 11 ou JDK 25 de outros projetos.
- PostgreSQL 17.9 Alpine pelo Compose. O fluxo v2/v3 requer banco. Com dependências e imagem já baixadas, o modo simulado funciona sem internet. A voz nativa pode depender do sistema e de rede. Se quiser operação estritamente local, marque Mudo.

## Windows e PowerShell

Com Git e Docker Desktop instalados, abra o Docker Desktop e instale o JDK e FFmpeg se necessário.

```powershell
winget install -e --id EclipseAdoptium.Temurin.21.JDK
winget install -e --id Gyan.FFmpeg
```

Em um novo PowerShell, clone a branch de revisão. Após integração, use a branch principal.

```powershell
git clone --branch feat/es3c28p-bringup-animation https://github.com/ValterVS/EiPetDev.git
Set-Location EiPetDev
```

Para selecionar o JDK apenas no terminal atual, use o diretório de instalação do Temurin 21. Se quiser a versão exata do Node, extraia o ZIP oficial 24.22.3 da arquitetura do PC, confira o SHA-256 publicado e prefixe o PATH com a pasta do node.exe. Com fnm já instalado, use `fnm env --shell powershell | Out-String | Invoke-Expression`, `fnm install 24.22.3` e `fnm use 24.22.3`. O Node 24.19.0 existente dispensa essa troca.

```powershell
$env:JAVA_HOME = (Get-ChildItem "$env:ProgramFiles\Eclipse Adoptium\jdk-21*" -Directory | Select-Object -First 1).FullName
$tools = Join-Path $env:LOCALAPPDATA 'EiPetDev\corepack'
New-Item -ItemType Directory -Force -Path $tools | Out-Null
corepack.cmd enable --install-directory $tools pnpm
$env:Path = "$tools;$env:JAVA_HOME\bin;$env:Path"
node -v
javac -version
pnpm.cmd -v
ffmpeg -version
docker compose version
pnpm.cmd install --frozen-lockfile
```

Se faltar Corepack, instale-o no diretório de ferramentas do usuário com `npm.cmd install --prefix $tools corepack@0.36.0` e use `& "$tools\node_modules\.bin\corepack.cmd" enable --install-directory $tools pnpm`. Os lançadores .cmd evitam depender de permissões para .ps1.

Na raiz, crie a configuração uma vez. O comando gera uma senha aleatória para um **banco novo** e não sobrescreve arquivos. Se já usa um volume da Etapa 01, preserve a senha e a porta dele.

```powershell
if (!(Test-Path .env)) { node -e "const fs=require('node:fs');fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace('POSTGRES_PASSWORD=','POSTGRES_PASSWORD='+require('node:crypto').randomBytes(24).toString('hex')),{flag:'wx',mode:384})" }
pnpm.cmd db:up
pnpm.cmd api
```

No segundo PowerShell, entre na mesma pasta, selecione o mesmo Node e rode:

```powershell
$env:Path = "$env:LOCALAPPDATA\EiPetDev\corepack;$env:Path"
pnpm.cmd dev
```

## macOS Apple Silicon

Instale Docker Desktop para Apple Silicon. Com Homebrew e nvm disponíveis, use um JDK arm64 e a versão indicada em .node-version. O JDK 21 pode coexistir com outros JDKs.

```sh
brew install --cask temurin@21
brew install ffmpeg
git clone --branch feat/es3c28p-bringup-animation https://github.com/ValterVS/EiPetDev.git
cd EiPetDev
nvm install 24.22.3
nvm use 24.22.3
export JAVA_HOME=$(/usr/libexec/java_home -v 21)
export PATH="$JAVA_HOME/bin:$PATH"
corepack enable
pnpm install --frozen-lockfile
test -f .env || node -e "const fs=require('node:fs');fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace('POSTGRES_PASSWORD=','POSTGRES_PASSWORD='+require('node:crypto').randomBytes(24).toString('hex')),{flag:'wx',mode:384})"
pnpm db:up
pnpm api
```

No segundo terminal, na raiz, use `nvm use 24.22.3` e `pnpm dev`.

## Experimente

Abra [o painel local](http://127.0.0.1:3000). Confirme **API conectada** e **Simulado**. Digite “Um lembrete para regar minhas plantas” e pressione Enter ou Avaliar. Shift+Enter insere nova linha. Para testar voz, use Gravar, autorize o microfone, fale e pressione Parar. Revise o texto antes de avaliar. A leitura sintetizada pode ser interrompida.

Responda no mesmo campo para desenvolver a ideia. Use **Nova ideia** para trocar de assunto e **Ideias salvas** para retomar uma conversa. Em **Ver conversa e análise**, abra o resumo evolutivo ou a análise de qualquer interação. Recarregue para conferir as ideias salvas. Desmarque a opção de histórico para impedir novas gravações textuais. A exclusão total exige confirmação. Histórico de eventos é um registro temporário de estados na aba. Para encerrar, use Ctrl+C nos terminais e `pnpm db:down` sem remover volumes.

## Arquitetura e API

| Caminho            | Responsabilidade                                                                                                                                                  |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| apps/web           | Next.js 16.5.3, React 19.3.1, TypeScript 5.9.3 estrito, MediaRecorder e síntese nativa                                                                            |
| services/api       | Spring Boot 3.5.16, JDBC, Flyway, SDK oficial OpenAI Java 5.10.0 e simulação determinística                                                                       |
| packages/contracts | [OpenAPI v1](packages/contracts/openapi.v1.json) preservado e [OpenAPI v2](packages/contracts/openapi.v2.json) e [OpenAPI v3](packages/contracts/openapi.v3.json) |
| firmware/device    | [Firmware e emulador nativo](firmware/device/README.md)                                                                                                           |

A API escuta em 127.0.0.1:8090. Use `GET /api/health` para saúde e `GET /api/v2/ready` para a conexão com o banco. A rota antiga `POST /api/v1/interactions` aceita até 280 caracteres e continua simulada, sem histórico. O painel usa as [rotas v2 e v3](docs/architecture/fluxo.md). O Compose e o lançador da API leem .env da raiz. Variáveis do processo têm precedência. Nunca coloque credenciais no painel.

## Testes na raiz

| Comando                            | Verificação                                                       |
| ---------------------------------- | ----------------------------------------------------------------- |
| `pnpm lint` / `pnpm format`        | Biome 2.6.11, checagem ou correções                               |
| `pnpm typecheck` / `pnpm test`     | TypeScript e Vitest 5.1.2 sem banco                               |
| `pnpm build`                       | Build do painel                                                   |
| `pnpm test:api` / `pnpm build:api` | JUnit e Spring com PostgreSQL real, ou Maven verify incluindo JAR |
| `pnpm contract`                    | Contratos e respostas dos serviços reais em loopback              |
| `pnpm e2e`                         | Contratos e cenários Playwright 1.66.1 com sinal sintético        |

Antes do E2E, prepare também o [ambiente nativo de firmware](firmware/device/README.md). Depois, execute `pnpm --filter web exec playwright install chromium`. Se já houver Chromium compatível, é possível definir PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH. Feche os servidores das portas 3000 e 8090. Os comandos de integração da raiz criam PostgreSQL isolado com nome único, porta dinâmica e dados em tmpfs. O encerramento afeta só esse projeto temporário. Não rode testes de exclusão diretamente em um banco pessoal. A CI também repete os testes de animação no WebKit. A [CI](.github/workflows/ci.yml) usa o build web de produção, fixtures e serviços locais.

## Problemas frequentes

- **API indisponível** — verifique `docker compose ps`, a senha original do volume e [a prontidão](http://127.0.0.1:8090/api/v2/ready). Reinicie a API após alterações do .env. Não remova volumes para resolver credenciais.
- **Portas ocupadas** — configure POSTGRES_PORT no .env se 5432 estiver indisponível. Para 3000 ou 8090, confira `Get-NetTCPConnection -LocalPort 3000,8090` ou `lsof -iTCP:3000 -iTCP:8090`. Não encerre outros projetos sem verificar. A API continua em 8090. A porta 3000 aceita localhost e 127.0.0.1. Para a 3001, adicione `EIPET_LOCAL_ORIGINS=http://localhost:3001,http://127.0.0.1:3001` no .env da raiz, reinicie a API e use `pnpm --filter web dev --port 3001`. A lista aceita somente origens HTTP exatas desses dois hosts, com portas entre 1 e 65535. Para o E2E, defina EIPET_E2E_PORT=3001 no processo de teste.
- **Versões divergentes** — confira `Get-Command pnpm.cmd,java,javac` ou `which pnpm java javac`. Reaplique os ajustes de sessão. Um JRE sozinho não compila o backend.
- **Gravação indisponível** — use localhost ou 127.0.0.1, revise a permissão do site e do sistema e confira `ffmpeg -version` no terminal da API. O texto continua disponível sem microfone.
- **Sem áudio de saída** — verifique Mudo, volume e as vozes instaladas. A política de reprodução do navegador pode recusar a leitura.

Veja a [decisão de memória e custo](docs/architecture/adr-003-conversas.md) e o [roteiro de validação](docs/atualizacao.md). Leia [produto](docs/product/visao.md), [arquitetura](docs/architecture/fluxo.md), [ADR inicial](docs/architecture/adr-001-fundacao.md), [decisões da Etapa 02](docs/architecture/adr-002-voz-e-dados.md), [hardware](docs/hardware/hipoteses.md), [privacidade](docs/privacidade.md) e [integração e piloto](docs/piloto.md).
