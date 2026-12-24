# Roteiro de bancada — PENDING_HARDWARE

Executar somente depois da chegada e identificação da placa. **Não usar o binário genérico.** Tratar cada item como uma verificação independente. Parar ao encontrar divergência. Registrar revisão, fonte, evidência, versão do software, resultado e pendências.

1. Fotografar frente e verso, etiquetas e marcações dos componentes. Comparar SKU, revisão e variante de alto-falante com o pedido e a [hipótese de família](hipoteses.md).
2. Obter esquema, datasheets, exemplo e binário de recuperação do fabricante para a revisão exata. Identificar display, touch, backlight, USB nativo ou ponte, codec, microfone, amplificador e alimentação.
3. Confirmar pinagem por sinal e direção, tensões, compartilhamento de barramentos, boot, reset, flash, PSRAM e pinos reservados. Não transferir endereços I²C ou formato I²S de outras placas.
4. Verificar tensão, corrente, polaridade e cabo de dados antes de energizar. Evitar fontes simultâneas sem confirmação. Conservar a demonstração de fábrica.
5. Comparar portas antes e depois da conexão com `pio device list`. No macOS usar `system_profiler SPUSBDataType` e no Windows `Get-PnpDevice -PresentOnly -Class Ports`. Conferir VID/PID, permissões, cabo e processos que ocupam a porta. Instalar somente drivers oficiais da ponte identificada. Usar a velocidade serial informada pelo fabricante.
6. Identificar chip e revisão, capacidade e modo de flash e PSRAM por documentação e diagnóstico de leitura compatível. Não alterar eFuses, proteções, partições ou firmware de fábrica nesta inspeção.
7. Só após confirmar o perfil e recuperar uma cópia de segurança, criar alvo separado revisado com parâmetros verificados. Primeiro diagnóstico serial mínimo. Avançar somente se alimentação, reinício e memória estiverem estáveis.
8. Tela com cores sólidas, orientação paisagem e limites 320 × 240. Depois validar toque nos quatro cantos, transformação de coordenadas, botões e cancelamento.
9. Wi-Fi em rede confiável de teste. Validar provisionamento reversível, perda, reconexão e esquecimento. Testar hotspot separadamente. Não expor a API do computador.
10. Microfone com amostra de teste consentida, taxa, canais, ganho, ruído, duração e descarte. Monitorar heap, fragmentação, pilha e perda de blocos. Nenhuma gravação permanente.
11. Confirmar impedância, amplificação, mute e níveis seguros. Testar o alto-falante com arquivo local de referência em volume mínimo, depois interrupção e sincronismo.
12. Após validar transporte autenticado com TLS, integrar ao backend simulado. Conferir duplicação, reinício, privacidade, cancelamento e custo zero.
13. Somente após autorização separada, homologar provedor real, tarifas, reservas e TTS escolhido. Não inferir homologação física a partir de builds ou capturas.
