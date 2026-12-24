# Evidências de hardware

## Informações do anúncio fornecidas pelo proprietário

A compra corresponde ao [anúncio AliExpress](https://pt.aliexpress.com/item/1005012626170822.html) de uma ESP32-S3 com tela IPS touch capacitivo, USB-C, de 2,8 polegadas, resolução nativa anunciada de 240 × 320 e variante With Speaker. Esses dados descrevem a oferta comercial.

## Família candidata

A referência [LCDWIKI 2.8inch ESP32-S3 Display](https://www.lcdwiki.com/2.8inch_ESP32-S3_Display) corresponde à hipótese ES3C28P. A descrição da família sugere a mesma classe de MCU e diagonal. A associação exata ao produto entregue, à variante de áudio e à revisão ainda é incerta. Não transferir esquemas, tabelas de pinos, capacidade de memória ou drivers da família para o projeto sem comparação física.

## Verificado

Nenhuma característica elétrica ou funcional foi homologada em bancada. O que se validou no navegador foi o perfil lógico em paisagem, 320 × 240, proporção 4:3. A constante viewport em apps/web/app/page.tsx controla a proporção e o desenho SVG usa coordenadas independentes. A escala 1:1 limita a tela a 320 pixels CSS quando há espaço. Os ícones de sinal e bateria são ilustrações.

## Antes da gravação

Registrar fotos, marcação da placa, SKU, revisão e esquema correspondente. Confirmar dimensões e rotação reais, controlador e interface do display e toque, alimentação, memória, microfone, codec, amplificador, saída de áudio, pinagem compartilhada e método de gravação. Registrar fonte e teste de cada afirmação antes de selecionar drivers.

O perfil provisório de compilação esp32-s3-devkitc-1 vem do manifesto do PlatformIO. Não identifica a placa comprada. Consulte o [roteiro de bancada](bring-up.md) antes de escolher qualquer driver.
