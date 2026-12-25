# 12 — Aplicativo do garçom integrado à cozinha e ao PDV

**Status:** ideia aprovada para planejamento em 25/12/2026. Não implementada. Desenvolvimento posterior, sem interferir na homologação atual.

## Objetivo
Permitir que o garçom registre os pedidos pelo celular e que o cliente acompanhe o consumo da mesa pelo QR Code, com quantidade, itens e total atualizado. Manter todo pagamento e toda finalização financeira exclusivamente no caixa.

## Fluxo
1. O garçom abre a mesa no aplicativo, registra os pedidos e os encaminha à cozinha pelo sistema integrado ao LEAL INFO PDV.
2. O aplicativo gera um QR Code da mesa/comanda. O cliente escaneia para consultar somente os itens que pediu, as quantidades, os valores e o total acumulado. O cliente não realiza pedidos nem pagamentos por essa consulta.
3. Quando o cliente pede a conta, o garçom encerra os pedidos da mesa e envia a comanda diretamente ao PDV, pronta para pagamento. Se o cliente pedir uma saideira antes de pagar, o garçom poderá reabrir a mesma comanda, acrescentar o pedido e encerrá-la novamente.
4. No caixa, o operador escaneia o código da comanda do cliente. O PDV identifica automaticamente a mesa (ex.: mesa 5) e exibe todos os itens consumidos e o valor correto, evitando redigitação.
5. O operador recebe o pagamento no caixa, por Pix (QR Code gerado na maquininha), cartão ou dinheiro, registra a forma de pagamento e finaliza a venda pelo fluxo existente do PDV.

## Limites definidos
- Aplicativo exclusivamente para pedidos do garçom e acompanhamento de consumo pelo cliente.
- Não integrar Mercado Pago, pagamento pelo aplicativo, checkout online ou fechamento financeiro automático nesta ideia. O pagamento fica com o estabelecimento, pelo procedimento já utilizado no caixa.
- O encerramento pelo garçom não significa venda paga. Reabertura permitida antes da finalização financeira; após pagamento, proteger contra duplicidade e alteração indevida.
- QR da comanda é diferente do QR de pagamento Pix. A consulta deve ser restrita à própria mesa/comanda; validar isolamento, integridade dos totais e envio sem duplicação na futura implementação.

Registro de ideia, não autorização para modificar GLOBAL, PETs, clientes, produção, Hotmart ou iniciar desenvolvimento agora.
