# Dispositivo futuro

ESP32-S3 é o alvo previsto, com PlatformIO, C++ e LVGL. A [placa comprada](../../docs/hardware/hipoteses.md) ainda precisa ser identificada fisicamente. Não há build, driver, mapa de pinos ou código que dependa de uma revisão presumida.

O firmware será outro consumidor REST do [OpenAPI v2](../../packages/contracts/openapi.v2.json). A tela lógica inicial é 320 × 240 em paisagem. Priorizar título, estado e reação. A análise completa permanece no painel. Cada operação deve enviar UUID novo e o provedor esperado. Não incluir credenciais de IA no dispositivo.

O loopback usado hoje serve apenas ao computador de desenvolvimento. Antes de conectar a placa, decidir transporte seguro, autenticação do dispositivo, limites de memória, formato de captura e TTS físico. A fala nativa do navegador não representa um driver embarcado.
