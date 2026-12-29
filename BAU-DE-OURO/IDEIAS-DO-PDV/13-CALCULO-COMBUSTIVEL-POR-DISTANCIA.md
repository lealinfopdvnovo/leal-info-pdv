# 13 — Cálculo de combustível por distância no PET

**Status:** ideia para planejamento, apresentada por Adriano em 29/12/2026 após conversa com a Angra Vidros. Não implementada. Não interfere na prioridade atual da bandeirinha 474.

## Objetivo
Estimar exclusivamente o custo do combustível de um deslocamento para entrega, serviço ou orçamento, com um botão específico no PET elegível do cliente.

## Fluxo desejado
1. O operador aciona o botão de cálculo de combustível no PDV e abre o mapa.
2. Informa o ponto de partida e o destino final.
3. O mapa calcula a distância rodoviária da rota; a quilometragem retorna automaticamente ao PDV, sem redigitação.
4. O operador informa ou seleciona o consumo médio do veículo (km/L) e o preço do combustível (R$/L).
5. O PDV exibe distância, litros estimados e custo final de combustível em reais.

**Fórmula:** litros estimados = distância em km ÷ consumo em km/L; custo = litros estimados × preço do litro. Exemplo: 100 km ÷ 10 km/L × R$ 6,00/L = R$ 60,00. Exemplo ilustrativo, não cotação real.

## Diretrizes
- Avaliar reaproveitamento da integração de mapa/rotas já existente no Motoboy, desde que disponibilize a distância e seja compatível com o PET. Sem exigir rastreamento, aplicativo do motoboy ou contratação automática de plano.
- Somente combustível. Não adicionar pedágio, desgaste, mão de obra, comissão ou tarifa adicional por quilômetro.
- O operador deve reconhecer que se trata de uma estimativa. A cobrança na venda ou orçamento não é automática nem foi autorizada nesta ideia. Definir ida/volta explicitamente na futura proposta.
- Validar endereços, distância, consumo positivo e preço; evitar cálculo incorreto se a rota estiver indisponível. Conferir custo e permissões da API antes de propor implementação.
- Direcionado por PET, sem alteração indiscriminada da GLOBAL e sem afetar o funcionamento do Motoboy ou de outros clientes.

Registro documental para estudo futuro. Não autoriza desenvolver, instalar, modificar código, publicar ou gastar. A prioridade continua sendo finalizar a bandeirinha do 474.
