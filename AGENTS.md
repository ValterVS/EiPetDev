# Trabalho no EiPetDev

- Use o provedor simulado. Nunca faça inferência externa ou inicie um piloto sem autorização específica. Não injete chaves em processos do painel.
- Para testes de integração e E2E, use os comandos da raiz com PostgreSQL descartável. Não aponte testes para o banco de uso diário. Preserve volumes.
- Use somente áudio sintético em testes. Mantenha a separação entre texto, áudio transitório e reservas de orçamento. Teste cancelamento e privacidade em mudanças nesse fluxo.
- O perfil lógico padrão é 320 × 240 em paisagem. Diferencie o anúncio, a família candidata e o que foi efetivamente verificado na placa.

- Antes de editar, leia o README, as instruções aplicáveis e a documentação da área. Confira branch, histórico, remoto e mudanças locais. Preserve o trabalho existente.
- Use uma branch própria e commits coesos em Conventional Commits. Não faça merge automático, deploy ou alteração direta da main.
- Mantenha os comandos de desenvolvimento compatíveis com macOS e Windows. Use Corepack, pnpm, Node e os dois lançadores do Maven Wrapper. Preserve LF e CRLF de acordo com .gitattributes.
- No frontend, consulte os guias da versão instalada em apps/web/node_modules/next/dist/docs. Mantenha TypeScript estrito, operação por teclado e suporte à redução de movimento.
- Trate o OpenAPI versionado como contrato. Confira mudanças nas duas pontas, valide as respostas reais e documente qualquer quebra antes de trocar de versão.
- Não invente pinagem, drivers ou especificações. Registre evidências e pendências em docs/hardware. O mascote e a tela são provisórios.
- Não inclua segredos, dados pessoais, transcrições nos logs, caches ou saídas de build. Use apenas exemplos sem credenciais. Não habilite serviços pagos ou remotos por conveniência.
- Atualize o README e os documentos de produto, arquitetura e decisões quando houver mudança relevante.
- Antes de concluir, execute os comandos do README pertinentes à mudança. Para o fluxo completo, rode lint, typecheck, Vitest, builds web e API, Playwright e prontidão do Compose. Revise git diff, git diff --check e git status. Informe falhas e verificações não executadas.
