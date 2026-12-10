# Hotmart — avanço de 05/12/2026 no projeto 37

## Pedido
Automatizar compra aprovada → licença por e-mail/serial → mensagem com botão de download. Oferta autorizada pelo proprietário: R$ 300,00, pagamento único, Pix ou cartão à vista.

## Ações comprovadas
- Conta Hotmart cadastrada e fluxo de identificação avançado; não equivale a homologação financeira/documental final.
- Produto 9163231 criado como Software / programa para download, em português, com imagem LEAL INFO PDV dourada.
- Oferta 1sgkszfo salva em R$ 300,00, pagamento único. Checkout reaberto confirmou somente cartão de crédito e Pix habilitados.
- Página padrão salva em rascunho; mensagem de confirmação: Changes saved in draft. Criador Hotmart Pages informou limite de páginas; nenhum plano pago contratado.
- Núcleo de validação/emissão/entrega preparado exclusivamente em qa/hotmart-automation, ramo qa/licenca-email-serial-37-20261205. Commit 40e90e531b211480cc0813560cccdebf8a980bf6.

## Testes
22 testes locais aprovados: assinatura RSA-PSS com chave sintética, autenticidade do webhook, compra aprovada, produto/oferta/preço, concorrência de 15 entregas repetidas, preservação de titular, falha de assinatura, repetição de envio e bloqueio de instalador não validado.

GitHub Actions: https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47595914083 — SUCCESS; job 145912742703. Testes do núcleo e artifact JUnit concluídos. Não há credenciais ou contatos reais nos fixtures.

## Publicação
Não houve implantação de endpoint, configuração de webhook de produção, envio de e-mail real, criação de licença de comprador, lançamento de vendas, publicação de setup ou alterações em GLOBAL/PET/feeds. O produto permanece Draft.

## Pendências e limites
- Confirmar quantidade comercial de computadores da oferta Standard vitalícia; pergunta enviada ao proprietário.
- Configurar runtime HTTPS, armazenamento/fila duráveis e provedor de e-mail transacional. Contratos de adaptadores no núcleo ainda não são uma integração implantada.
- Preparar acesso protegido de assinatura automática com a chave original. A senha secreta atual libera somente o painel por 15 minutos; não foi extraída nem gravada no repositório.
- Homologar setup definitivo por e-mail/serial com provisionamento do PET correto e URL permanente. O setup antigo por hardware não pode ser oferecido como definitivo.
- Testar o fluxo completo controlado e só depois concluir a submissão do produto e liberar venda. A submissão aceita acordo de dados e requer confirmação específica.

O núcleo testado é avanço parcial; não declarar entrega automática comercial pronta.
