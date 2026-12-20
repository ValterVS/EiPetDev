# ADR 001 — Simular antes de integrar a placa

**Status** — Aceita para a Etapa 01.

A revisão da placa é desconhecida. Precisamos validar o ciclo de interação em duas plataformas de desenvolvimento e conseguir mudar cliente e servidor juntos.

| Decisão                | Motivo                                                                                 | Consequência                                                         |
| ---------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Monorepo               | Revisar API, painel e contrato em uma mesma mudança                                    | Manter dois toolchains e separar responsabilidades por diretório     |
| Next.js com TypeScript | Renderizar uma tela responsiva, componentizar o simulador e testar no navegador        | A interação roda no cliente e depende de um navegador moderno        |
| Java 21 e Spring Boot  | Ter validação HTTP, configuração por perfil e testes de integração no mesmo módulo     | Exigir um JDK além do Node                                           |
| OpenAPI 3.1 versionado | Permitir clientes em linguagens diferentes e conferir JSON real com os mesmos esquemas | Revisar alterações de compatibilidade e manter os testes de contrato |
| Simulador primeiro     | Iterar nas reações e falhas sem assumir periféricos                                    | A simulação não certifica desempenho nem compatibilidade da placa    |

Reavaliar essas escolhas com a placa identificada e com requisitos reais de transporte, latência e privacidade. A ausência de persistência elimina uma dependência do ciclo rápido enquanto não houver informação que precise sobreviver à sessão.
