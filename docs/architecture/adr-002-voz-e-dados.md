# ADR 002 — Avaliação, voz e estado local

**Aceita para a Etapa 02**, com homologação paga e integração física pendentes. Complementa a ADR 001.

- **REST versionado.** Preservar v1 e separar transcrição de avaliação na v2 permite revisar o texto e cancelar antes de uma segunda operação. O futuro firmware poderá adotar o mesmo contrato.
- **Simulação padrão.** A seleção acontece no backend. O SDK oficial Java 5.10.0 foi testado contra HTTP local. Desativamos retries e usamos leitura limitada das respostas, com validação explícita. Não há ferramentas, navegação ou fallback.
- **Áudio.** A duração declarada pelo cliente é insuficiente. O servidor usa FFmpeg limitado por formato, tempo e tamanho, via pipes, sem arquivos intermediários. Contar amostras e emitir WAV mono impede que dados extras ou trilhas do contêiner original sigam para transcrição. O custo é instalar FFmpeg para voz e testes.
- **Fala.** A síntese nativa evita integrar um serviço de TTS nesta etapa. A voz e o processamento dependem da plataforma. A interface SpeechOutput permite substituição futura.
- **Persistência.** PostgreSQL e Flyway passam a ser necessários para a API. O conteúdo pode ser apagado separadamente da contabilidade. Um lock curto sobre o perfil local serializa reservas sem manter transações abertas durante chamadas externas. A solução assume usuário único e uma instância da API para cancelamento.
- **Ambiente.** Processos em loopback, sem contas ou acesso LAN. Os testes de banco usam Compose com tmpfs e portas dinâmicas. Não há H2. O projeto continua com Java 21, Maven Wrapper e pnpm fixado.

Antes da integração física, rever segurança do transporte, autorização, memória, formato de áudio e limites de consumo. O teto de US$ 0,10 é um limite local proposto para um piloto posterior, sem autorização implícita.
