# EiPetDev

Assistente de mesa com um mascote interativo. Na **Etapa 01 — Fundação e Simulador**, o navegador representa o dispositivo e uma API local responde a frases digitadas. Dá para experimentar o ciclo completo sem placa, microfone, Docker ou chave de IA.

## Primeira execução

Use Git, Node.js 24.22.3 com Corepack, **JDK** 21 (incluindo `javac`) e navegador moderno. A instalação inicial requer internet para baixar dependências. O Maven Wrapper baixa o Maven e confere o SHA-256. Os exemplos partem da branch de trabalho enquanto o PR está em rascunho.

### macOS

Instale o Node da linha 24 pelo instalador do Node.js ou pelo seu gerenciador de versões e o Temurin JDK 21 para a arquitetura do Mac. No Terminal, use a pasta em que deseja clonar o projeto.

```sh
git clone --branch feat/foundation-simulator https://github.com/ValterVS/EiPetDev.git
cd EiPetDev
export JAVA_HOME=$(/usr/libexec/java_home -v 21)
javac -version
corepack enable
pnpm install --frozen-lockfile
pnpm api
```

### Windows

Instale Git for Windows, Node.js 24 e Temurin JDK 21. No instalador do JDK, habilite PATH e JAVA_HOME. Abra um novo PowerShell.

```powershell
git clone --branch feat/foundation-simulator https://github.com/ValterVS/EiPetDev.git
Set-Location EiPetDev
javac -version
corepack enable
pnpm install --frozen-lockfile
pnpm api
```

O script da API seleciona `mvnw.cmd` no Windows e `./mvnw` no macOS. Não é necessário instalar Bash no Windows.

### Nos dois sistemas

Deixe a API aberta. Em outro terminal na raiz do clone, rode `pnpm dev` e abra [o painel local](http://127.0.0.1:3000). Espere **API conectada** e **Em espera**.

1. Pressione **Falar** e digite “Tenho uma ideia para a mesa”.
2. Clique em **Enviar** ou pressione Enter. Shift+Enter insere uma nova linha.
3. Confira **Ouvindo → Pensando → Falando → Em espera**. A resposta fica abaixo do botão. Compare com “Olá” para ver a outra reação.
4. Teste o modo offline, a simulação de erro e o reinício. O histórico mostra os últimos oito eventos da aba. O tema acompanha o sistema até a troca manual. O movimento pode ser reduzido no painel ou pelo sistema.

Para encerrar, pressione Ctrl+C nos dois terminais.

## Componentes e versões

| Caminho              | Função                                             | Versões de referência                                                                   |
| -------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Raiz                 | Workspace e ferramentas                            | Node 24.22.3, Corepack 0.36.0, pnpm 10.32.1, Biome 2.6.11                               |
| `apps/web`           | Painel, máquina de estados e SVG                   | Next.js 16.5.3, React 19.3.1, TypeScript 5.9.3 estrito, Vitest 5.1.2, Playwright 1.66.1 |
| `services/api`       | Validação e respostas determinísticas              | Java 21, Spring Boot 3.5.16, Maven 3.9.11, Wrapper 3.3.4                                |
| `packages/contracts` | Protocolo validado pelo navegador e nos testes     | OpenAPI 3.1.0, contrato 1.0.0                                                           |
| `compose.yaml`       | Infraestrutura opcional                            | PostgreSQL 17.9 Alpine, Docker Compose v2 com suporte a --wait                          |
| `firmware/device`    | [Preparação documental](firmware/device/README.md) | ESP32-S3, PlatformIO, C++ e LVGL previstos                                              |

## API local

O painel envia JSON diretamente para a API em `http://127.0.0.1:8090`. O perfil `local` de `pnpm api` habilita CORS para `http://localhost:3000` e `http://127.0.0.1:3000`.

- `GET /api/health` retorna `{"status":"UP"}` quando a API atende requisições.
- `POST /api/v1/interactions` aceita `{"text":"Minha ideia"}` com `Content-Type: application/json`. Use de 1 a 280 caracteres com conteúdo. O único campo permitido é `text`.
- O corpo de sucesso contém `title`, `speech`, `emotion`, `reaction` e `nextState`. A ocorrência de “ideia” seleciona a resposta curiosa. As demais frases selecionam a alegre.
- Cada requisição recebe `X-Request-Id`. Entradas inválidas retornam HTTP 400 com `code` e `message`. Consulte o [contrato completo](packages/contracts/openapi.v1.json).

## Banco opcional

O ciclo usa apenas memória da aba e não requer persistência. Para testar a infraestrutura, inicie Docker Desktop. Copie `.env.example` para `.env` se ainda não existir, com `cp .env.example .env` no macOS ou `Copy-Item .env.example .env` no PowerShell. Defina uma senha local inédita em `POSTGRES_PASSWORD`. Não versione esse arquivo.

```text
pnpm db:up
docker compose ps
docker compose exec db pg_isready -U eipet -d eipet
pnpm db:down
```

Aguarde o status `healthy`. O banco `eipet` usa o usuário `eipet` e a porta local 5432. O volume sobrevive a `db:down`. O Compose lê o arquivo .env da raiz. As propriedades Spring do perfil local estão preparadas para variáveis do processo, sem conexão ativa, driver ou migrações. Alterar a senha no arquivo não modifica um volume já inicializado.

## Verificação na raiz

| Comando                     | O que verifica                                                            |
| --------------------------- | ------------------------------------------------------------------------- |
| `pnpm lint` / `pnpm format` | Biome, respectivamente verificar e aplicar formatação e correções seguras |
| `pnpm typecheck`            | Tipos do Next e TypeScript sem emissão                                    |
| `pnpm test`                 | Vitest, componentes e transições sem API                                  |
| `pnpm test:api`             | JUnit com Spring e MockMvc sem serviços externos                          |
| `pnpm build:api`            | Maven verify com testes e JAR executável                                  |
| `pnpm build`                | Build de produção do painel                                               |
| `pnpm contract`             | Validar OpenAPI e comparar respostas reais com os esquemas                |
| `pnpm e2e`                  | Contrato e cenários de navegador com API local                            |

Antes do primeiro E2E, instale o Chromium com `pnpm --filter web exec playwright install chromium`. Um Chromium compatível já instalado pode ser indicado pela variável `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. O Playwright inicia os serviços necessários e reaproveita instâncias locais nas portas esperadas. Para testar do zero, encerre-as antes. Em CI o teste usa o build de produção e não reaproveita servidores. A [automação](.github/workflows/ci.yml) verifica pushes da branch e PRs para main, sem deploy.

## Solução de problemas

- **API indisponível** — confira [a prontidão](http://127.0.0.1:8090/api/health), a saída de `pnpm api`, o modo offline e as portas 8090 e 3000. A porta alternativa do Next não está liberada no CORS local.
- **Compilação Java falha** — confira `java -version`, `javac -version` e JAVA_HOME apontando para o JDK 21. Um JRE isolado não inclui o compilador.
- **pnpm ausente ou versão incorreta** — confira `node -v` e `corepack pnpm --version`. Se a distribuição do Node não inclui Corepack, instale `npm install -g corepack@0.36.0` e execute `corepack enable` em uma instalação com permissão de escrita. No PowerShell, use os lançadores `.cmd` se houver bloqueio dos scripts `.ps1`.
- **PostgreSQL indisponível** — confirme o Docker Desktop, a senha e a porta. Se 5432 estiver ocupada, ajuste `POSTGRES_PORT` no arquivo local. Consulte `docker compose logs db`.

## Limites e decisões

O mascote, a tela 480 × 320 e os indicadores são provisórios. Nenhuma entrada de áudio é capturada ou reproduzida. Não há IA externa, contas, memória persistente, Supabase, cobrança, firmware executável ou deploy. As portas são locais ao computador. Abra o simulador no mesmo computador dos serviços.

Veja [produto](docs/product/visao.md), [fluxo e fronteiras](docs/architecture/fluxo.md), [ADR 001](docs/architecture/adr-001-fundacao.md), [hipóteses de hardware](docs/hardware/hipoteses.md) e [orientações de contribuição](AGENTS.md).
