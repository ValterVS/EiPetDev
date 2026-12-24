# EiPetDev • firmware e laboratório

**PENDING_HARDWARE.** Os alvos s3_compile e es3c28p_lab servem exclusivamente para compilação. A LCDWIKI ES3C28P foi identificada visualmente. A revisão da unidade está pendente. Não grave a imagem nem use a opção Upload. A extensão do VS Code pode exibir ações incompatíveis com o estado de identificação da placa. A configuração bloqueia os alvos de upload e programação usuais.

## MacBook Apple Silicon

Instale as ferramentas de linha de comando da Apple, Homebrew e nvm se necessário. No Terminal, execute o primeiro comando somente se ainda faltar o compilador.

```sh
xcode-select --install
brew install --cask visual-studio-code docker-desktop temurin@21
brew install ffmpeg python@3.12
open -a Docker
```

Aguarde o Docker Desktop iniciar. No VS Code instale **PlatformIO IDE** de PlatformIO em Extensões (ou `code --install-extension platformio.platformio-ide` se o comando code estiver no PATH). Abra firmware/device como projeto PlatformIO. O terminal da raiz usa o Core fixado abaixo, independente da versão da extensão.

```sh
git clone --branch feat/es3c28p-bringup-animation https://github.com/ValterVS/EiPetDev.git
cd EiPetDev
python3.12 -m venv "$HOME/.venvs/eipet-pio"
source "$HOME/.venvs/eipet-pio/bin/activate"
python -m pip install platformio==6.1.18
nvm install 24.22.3
nvm use 24.22.3
export JAVA_HOME=$(/usr/libexec/java_home -v 21)
export PATH="$JAVA_HOME/bin:$PATH"
corepack enable
pnpm install --frozen-lockfile
export CXX=clang++
```

No clone existente, verifique `git status -sb`, conserve mudanças locais, use `git fetch origin`, `git switch feat/es3c28p-bringup-animation` e `git pull --ff-only origin feat/es3c28p-bringup-animation`. Não altere a senha ou o volume do PostgreSQL.

## Windows PowerShell

Instale Git, Node 24, VS Code, Docker Desktop com containers Linux, Python 3.12, FFmpeg, Temurin 21 e MSYS2. Se necessário, use winget com os identificadores Microsoft.VisualStudioCode, Docker.DockerDesktop, Python.Python.3.12, Gyan.FFmpeg, EclipseAdoptium.Temurin.21.JDK e MSYS2.MSYS2. No terminal UCRT64 do MSYS2, instale o compilador com `pacman -S --needed mingw-w64-ucrt-x86_64-gcc`. Instale a extensão PlatformIO IDE pelo VS Code. Abra Docker Desktop. Em um novo PowerShell, com Node 24.19.0 ou 24.22.3, use

```powershell
git clone --branch feat/es3c28p-bringup-animation https://github.com/ValterVS/EiPetDev.git
Set-Location EiPetDev
$venv = Join-Path $env:LOCALAPPDATA 'EiPetDev\pio'
py -3.12 -m venv $venv
& "$venv\Scripts\python.exe" -m pip install platformio==6.1.18
$env:JAVA_HOME = (Get-ChildItem "$env:ProgramFiles\Eclipse Adoptium\jdk-21*" -Directory | Select-Object -First 1).FullName
$tools = Join-Path $env:LOCALAPPDATA 'EiPetDev\corepack'
New-Item -ItemType Directory -Force -Path $tools | Out-Null
corepack.cmd enable --install-directory $tools pnpm
$msys = Read-Host 'Pasta de instalação do MSYS2'
$env:Path = "$tools;$venv\Scripts;$msys\ucrt64\bin;$env:JAVA_HOME\bin;$env:Path"
pnpm.cmd install --frozen-lockfile
```

No clone existente use os mesmos comandos Git indicados para o Mac. Se a política do PowerShell impedir pnpm.ps1, use pnpm.cmd em todos os comandos abaixo.

## Compilar e testar na raiz

```sh
pio --version
javac -version
node --version
pnpm --version
ffmpeg -version
docker compose version
pnpm firmware
pio run -d firmware/device -e s3_compile
pio run -d firmware/device -e es3c28p_lab
python -B firmware/device/test/upload_guard.py
pnpm --filter web exec playwright install chromium
pnpm device
```

- **pnpm firmware** compila o ambiente native e roda o conjunto de asserções C++17, incluindo captura, reprodução de bloco sintético, temporização e credenciais em RAM. O script também compila o executável de integração. No primeiro uso é preciso acesso ao registro PlatformIO. Em ambiente restrito, EIPET_ARDUINOJSON_INCLUDE pode apontar para src do ArduinoJson 6.21.5 obtido do repositório oficial. Isso usa somente o compilador do host e não valida o alvo S3.
- **pnpm device** executa um emulador automatizado, sem placa. Cria PostgreSQL 17.9 em tmpfs, inicia Spring e Next em loopback, exercita REST pelo processo C++ e fecha o projeto temporário. Não precisa do .env nem de serviços pessoais. Libere 8090 e 3000 apenas encerrando processos do próprio EiPetDev. Para trocar a porta web use `export EIPET_E2E_PORT=3001` ou `$env:EIPET_E2E_PORT='3001'`. A imagem de teste é apps/web/test-results/device.png.
- **pnpm e2e** inclui o emulador e os cenários web. Use também `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` e `pnpm build:api`. No CI a variável CI=true seleciona o build de produção.
- Para o painel habitual e banco persistente, siga o [README](../../README.md) em outro momento. Não aponte o laboratório para o volume de uso diário.

## Organização

| Arquivo                      | Função                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------- |
| platformio.ini, no_upload.py | Alvos fixados e bloqueio de gravação                                            |
| include/device.hpp           | Perfis, HAL, quadro lógico, eventos, transições e JSON                          |
| include/station.hpp          | Configuração de estação volátil e reversível                                    |
| include/simulated.hpp        | Adaptadores nativos e dados de teste                                            |
| src/native.cpp               | Processo do emulador, ponte por pipes privados                                  |
| src/main.cpp                 | Arduino, diagnóstico serial 115200 e Wi-Fi preparado, periféricos indisponíveis |
| test/native.cpp              | Cenários determinísticos sem placa                                              |

A entrada de rede fica vazia por padrão. Em desenvolvimento, StationSettings.configure recebe nome e senha de um provisionador em RAM. O teste nativo injeta uma rede sintética, confirma que a persistência do rádio está desativada e usa forget. A ação Rede desconecta, limpa a configuração e volta ao estado de configuração. O alvo genérico não oferece entrada de senhas via serial ou web. Nenhuma credencial real é necessária. Persistência protegida e provisionamento físico aguardam identificação do hardware.

Validação desta etapa em Linux e GitHub Actions. Instruções para macOS ARM64 e Windows ainda requerem execução nativa nesses sistemas. Consulte a [ADR 004](../../docs/architecture/adr-004-dispositivo.md) e o [roteiro físico](../../docs/hardware/bring-up.md).

## Laboratório ES3C28P

O comando `pio run -d firmware/device -e es3c28p_lab` compila sem porta USB. Use o Python do ambiente virtual do PlatformIO para rodar o teste da proteção. Não use tarefas de gravação nem depurador. O alvo físico herda do genérico o compilador e o framework. Seu único arquivo de entrada é `src/es3c28p.cpp`. Em `include/es3c28p.hpp` ficam os sinais documentais, quatro descritores de avatar RGB565 limitados a 32 bytes no total, a geometria e o tratamento de contatos. Os testes de protocolos, microfone e voz simulados continuam no alvo nativo.

O [roteiro de bancada](../../docs/hardware/bring-up.md) distingue a observação do firmware de fábrica dos comandos futuros do laboratório. O [registro técnico](../../docs/hardware/hipoteses.md) apresenta as fontes e a [ADR 004](../../docs/architecture/adr-004-dispositivo.md) explica o isolamento. Não há integração física com a API, credenciais, teste automático de periféricos ou driver de áudio neste alvo.

## Personalidade na Etapa 04.2

O teste nativo cobre também os doze perfis, os limites, o relógio, repouso, mudo, modo texto, o retorno estático e a leitura das preferências simuladas após reinício. A ponte mostra `mascot`, `face` e `motion` no JSON de saída. O teste integrado compara a pose de gravação com a cena do estúdio. O catálogo tem limite de 192 bytes verificado na compilação. A HAL recebe uma projeção compacta na inicialização. O perfil usa cartoon por padrão e mantém os identificadores originais. A sincronização física, a renderização do mascote e o armazenamento persistente seguem pendentes. Veja [ADR 005](../../docs/architecture/adr-005-mascotes.md). Não grave o alvo genérico.
