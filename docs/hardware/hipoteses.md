# Hipóteses de hardware

## Confirmado no escopo

O alvo de projeto é um assistente de mesa da família ESP32-S3. Esta etapa valida o comportamento no navegador. Não há placa ou periférico homologado.

## Provável

Tela sensível ao toque de aproximadamente 3,5 polegadas, Wi-Fi, microfone e saída de áudio fazem parte da proposta. O simulador adota 480 × 320 (3:2) como hipótese ajustável em `viewport` de `apps/web/app/page.tsx`. Ícones de bateria e sinal são ilustrativos.

## Pendente de validação

Obter fabricante, SKU, revisão, esquema e documentação oficial. Confirmar resolução, orientação, controlador e interface de tela e toque, pinagem e conflitos, memória disponível, alimentação, circuitos de áudio, conectividade e método de gravação. Registrar a fonte e o resultado em bancada antes de escolher drivers ou mudar o status de uma hipótese.
