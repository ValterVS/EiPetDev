# Dispositivo futuro

O alvo previsto é o ESP32-S3 com PlatformIO, C++ e LVGL. Esta pasta é apenas a fronteira documental do firmware. Não há build embarcado nesta etapa.

Antes de criar um ambiente PlatformIO, confirmar modelo, revisão e esquema da placa, interfaces de tela e toque, áudio, alimentação, memória e pinagem conforme o [registro de hardware](../../docs/hardware/hipoteses.md). Sem essas evidências, um driver ou mapa de pinos poderia sugerir uma compatibilidade ainda não demonstrada.

O dispositivo deverá consumir a versão acordada do [contrato](../../packages/contracts/openapi.v1.json), validar limites e mapear título, fala, emoção, reação e próximo estado em recursos locais. O endereço de loopback do simulador só serve ao desenvolvimento no computador. Um dispositivo físico precisará de transporte e endereçamento próprios, a definir antes da integração.
