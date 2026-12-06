# Hotmart — entrega automática candidata do projeto 37

**Estado: serviço candidato implementado e testado em isolamento; não implantado, não é automação de produção.** Consulte `DEPLOYMENT.md` para o avanço posterior e os requisitos de ativação.

Produto Hotmart 9163231, oferta 1sgkszfo: R$ 300,00, pagamento único; checkout salvo com cartão e Pix. Página padrão salva como rascunho. O criador Hotmart Pages recusou publicação por limite de páginas do plano. Não foi contratado plano pago nem enviado o produto para aprovação.

`fulfillment.mjs` valida token de origem, evento v2 aprovado, produto, oferta, preço BRL e modalidade de pagamento. Reserva cliente novo por contrato transacional e conserva uma emissão por transação, inclusive em entregas repetidas. Assinatura RSA-PSS é compatível com o envelope existente e exige a chave original. Nenhuma chave real, serial real ou dado de comprador está no código.

Entrega usa fila durável e identificador de idempotência. Não envia e-mail antes de confirmação explícita de que o instalador definitivo foi validado; só aceita URL HTTPS permanente em domínio permitido. Reembolsos e outros eventos são recusados para emissão; não revogam automaticamente clientes existentes.

## Verificação realizada

`node --test qa/hotmart-automation/fulfillment.test.mjs`

Testes são locais com chave RSA sintética e armazenamento/fila em memória. Verificam concorrência, repetição de compra, conflito de titular, assinatura, falhas de envio e bloqueio de instalador não homologado. **Não comprovam compra real, armazenamento Firestore, envio real, instalação Windows ou fluxo completo.**

## Bloqueios reais antes de conectar vendas

1. Runtime HTTPS e adaptador transacional Firestore agora implementados e verificados em emulador real; implantação e agendamento ainda não configurados. Consultar `DEPLOYMENT.md`. O mock dos testes unitários não serve em produção.
2. Chave de assinatura atual é cifrada e desbloqueada manualmente no painel por frase secreta, por 15 minutos. Não existe autorização técnica persistente de assinatura no servidor. Não exportar chave ou frase para Git, artifacts, chat ou logs, nem trocar a chave original. A configuração segura do emissor exige uma etapa protegida do proprietário.
3. Adaptador Gmail API implementado com OAuth, mas sem autorização real do remetente. O conector de leitura de Gmail não equivale a um remetente de backend. Falhas ambíguas são colocadas em quarentena persistente, sem reenvio automático; não se promete entrega exatamente uma vez.
4. Instalador definitivo com e-mail/serial e provisionamento PET ainda não homologado. Não disponibilizar o setup antigo por hardware como produto final. As etapas 2/3 do desktop continuam dependentes da autorização separada pedida pelo proprietário.
5. Oferta confirmada: Standard vitalício, R$ 300,00, um computador e rede conforme configuração existente do PDV. `offer.json` registra essa decisão. O envelope técnico de rede existente exige ComputerLimit=2 e AdditionalTerminals=0; esse contrato foi preservado, sem alterar o PDV para equiparar o campo técnico à quantidade comercial. Teste cruzado Windows usa as classes reais de licenciamento para evitar um envelope recusado pelo programa.
6. Configurar o Hottok por canal protegido, endpoint, teste oficial da Hotmart e fluxo de entrega em conta controlada antes de abrir vendas. Não houve gravação de token no repositório ou criação de webhook apontando para endpoint fictício.

Nenhum servidor foi publicado, e-mail foi enviado, compra feita, cliente real criado, licença real alterada, GLOBAL/PET modificado ou feed atualizado por esta candidata.
