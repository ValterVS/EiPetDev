# Atualizar o clone e validar a Etapa 02.1

## PowerShell no Windows

Feche apenas os processos do EiPetDev com Ctrl+C. Mantenha o Docker Desktop e o mesmo projeto Compose. Entre na raiz do clone existente, em um PowerShell novo, sem variáveis de piloto. A atualização é da branch do PR #2.

```powershell
git status -sb
git branch --show-current
git fetch origin
$arquivo = 'services/api/src/main/java/dev/eipet/Application.java'
git diff HEAD -- $arquivo
git diff HEAD origin/feat/intelligence-voice-history -- $arquivo
```

Confira alterações e arquivos não rastreados antes de guardar o trabalho. Mantenha segredos fora do Git, inclusive do stash. Preserve o .env ignorado, a senha e o volume do PostgreSQL. Se houver mudanças locais, inclusive a correção provisória de CORS, faça uma cópia privada e guarde as mudanças no stash. Se estiver limpo, pule este bloco.

```powershell
git stash push --include-untracked -m "EiPetDev antes de 02.1"
git stash list
$guardado = git rev-parse 'stash@{0}'
git stash show --stat --include-untracked $guardado
```

Prossiga somente se o status estiver limpo. Confirme que o stash foi criado caso necessário. Se a branch local ainda não existir, use `git switch --track origin/feat/intelligence-voice-history` no lugar do primeiro comando.

```powershell
git switch feat/intelligence-voice-history
git merge --ff-only origin/feat/intelligence-voice-history
git status -sb
```

Se o avanço direto falhar, pare e examine `git log --oneline --left-right HEAD...origin/feat/intelligence-voice-history`. Preserve commits locais. Esse procedimento não toca na main.

Caso tenha criado o stash, examine a correção antiga e compare com a versão atual.

```powershell
git diff "$guardado^1" $guardado -- $arquivo
git diff HEAD $guardado -- $arquivo
```

Se era apenas a adição das duas origens na porta 3001, guarde o stash e use a configuração abaixo. Havendo outras mudanças, use `git stash apply $guardado` uma vez. Em caso de conflito, integre manualmente os trechos próprios mantendo a validação de origens da branch, remova marcadores e confira `git diff`, `git diff --cached` e `git status`. Marque os arquivos resolvidos com git add pelo caminho. Não descarte o stash nem sobrescreva o arquivo inteiro.

### Ferramentas e portas

Use o [README](../README.md) para instalar versões lado a lado. Node 24.19.0 atende ao intervalo. No terminal do backend, com Temurin 21 instalado, use o lançador do Corepack para pnpm 10.32.1.

```powershell
$env:JAVA_HOME = (Get-ChildItem "$env:ProgramFiles\Eclipse Adoptium\jdk-21*" -Directory | Select-Object -First 1).FullName
$tools = Join-Path $env:LOCALAPPDATA 'EiPetDev\corepack'
New-Item -ItemType Directory -Force -Path $tools | Out-Null
corepack.cmd enable --install-directory $tools pnpm
$env:Path = "$tools;$env:JAVA_HOME\bin;$env:Path"
node -v
pnpm.cmd -v
javac -version
ffmpeg -version
docker compose ps
Get-NetTCPConnection -State Listen -LocalPort 5432,55432,55433,8090,3000,3001 -ErrorAction SilentlyContinue
pnpm.cmd install --frozen-lockfile
notepad.exe .env
```

Ajuste os nomes existentes sem duplicar linhas. Mantenha a porta atual se já funciona. Use 55433 apenas se estiver livre e a anterior conflitar. Confira o dono do listener antes de mudar. Não altere POSTGRES_PASSWORD, o diretório do projeto ou o volume. A API usa 127.0.0.1:8090 fixo nos contratos, painel e testes. Se a porta estiver ocupada, identifique o processo e resolva o conflito antes de iniciar. Não encerre outros projetos.

```dotenv
POSTGRES_PORT=55433
EIPET_PROVIDER=simulated
EIPET_LOCAL_ORIGINS=http://localhost:3001,http://127.0.0.1:3001
```

Com a API parada, inicie o mesmo banco. Antes da migração, guarde um backup em local privado fora do repositório. O comando usa o pg_dump do container e evita redirecionar binários pelo PowerShell.

```powershell
$env:EIPET_PROVIDER = 'simulated'
pnpm.cmd db:up
docker compose port db 5432
$dump = "eipet-$(Get-Date -Format yyyyMMdd-HHmmss).dump"
docker compose exec -T db pg_dump -U eipet -Fc -f "/tmp/$dump" eipet
docker compose exec -T db pg_restore --list "/tmp/$dump"
docker compose cp "db:/tmp/$dump" "$HOME\$dump"
Get-Item "$HOME\$dump"
pnpm.cmd api
```

Confira cada comando antes de continuar. O backup contém conversas. Proteja a cópia e trate também o arquivo temporário do container conforme sua política de retenção. Flyway aplica V2 na inicialização. Em outro PowerShell na raiz, sem chave ou variáveis de piloto, execute

```powershell
$env:Path = "$env:LOCALAPPDATA\EiPetDev\corepack;$env:Path"
Invoke-RestMethod http://127.0.0.1:8090/api/v2/ready
Invoke-RestMethod http://127.0.0.1:8090/api/v3/accounting
pnpm.cmd --filter web dev --port 3001
```

Abra http://127.0.0.1:3001 e confirme Simulado e API conectada. Com a API simulada o limite ativo é zero, mesmo havendo reservas históricas da OpenAI. Não calcule saldo externo a partir dessa tela. Para os testes isolados, pare os dois servidores e use `$env:EIPET_E2E_PORT='3001'` seguido de `pnpm.cmd e2e`.

## macOS Apple Silicon

No clone existente, use os mesmos comandos Git trocando a variável de caminho por `arquivo=services/api/src/main/java/dev/eipet/Application.java` e a referência por `guardado=$(git rev-parse 'stash@{0}')`. Siga a seleção do JDK e Node no README. Confira as portas com `lsof -nP -iTCP -sTCP:LISTEN`. Edite o mesmo .env, execute `pnpm install --frozen-lockfile`, `pnpm db:up` e os comandos Docker de backup usando `dump=eipet-$(date +%Y%m%d-%H%M%S).dump` e destino `"$HOME/$dump"`. Inicie `EIPET_PROVIDER=simulated pnpm api` e em outro terminal `pnpm --filter web dev --port 3001`. Para testes use `EIPET_E2E_PORT=3001 pnpm e2e`.

## Homologação conversacional e de voz

1. Confira as avaliações antigas na biblioteca. Apresente uma ideia de organização de tarefas para programadores, responda à pergunta sobre público, conteste um risco e mude uma premissa. Abra o resumo e confira decisões e próxima ação contra as mensagens.
2. Crie outra ideia. Busque, reabra e confira que a primeira manteve o contexto. Edite título, filtre, arquive e reative. Recarregue e confira a ordem das interações.
3. Desative o histórico, continue uma ideia salva e reative. A cópia permanece temporária. Recarregue e confirme que a original ficou intacta. Exclua apenas uma ideia descartável de teste.
4. Confira 1:1, temas, teclado e redução de movimento. Grave um sinal de teste, pare, revise a frase simulada e só então envie. Verifique Mudo, Interromper fala e recuperação após erro. Escute uma resposta curta e um aprofundamento em pt-BR.
5. Para testes externos, reveja primeiro [diagnóstico, conciliação e limites](piloto.md). Aguarde autorização específica. Compare a transcrição com uma frase conhecida, registre omissões e palavras trocadas. Avalie se a nova fala acrescenta algo contextual e se a memória preserva decisões sem misturar ideias. Pare ao primeiro erro ou divergência de custo. Não extrapole o saldo para completar o roteiro.

## Capturas no Chromium

Execução em Linux com a porta 3001, dados de teste, áudio sintético e eventos de síntese controlados. [Biblioteca](evidencias/02.1/library.png), [conversa](evidencias/02.1/conversation.png), [análise](evidencias/02.1/analysis.png), [tela 320 × 240](evidencias/02.1/display.png), [gravação](evidencias/02.1/recording.png) e [fala](evidencias/02.1/speaking.png). A voz ouvida no computador do proprietário ainda depende da plataforma.
