# Hotmart — vendas liberadas e entrega validada em 08/12/2026 (projeto 37)

## Pedido
Fazer a compra na Hotmart entregar sozinha, por e-mail, o serial e o botão de download do LEAL INFO PDV, e liberar as vendas.

## Resultado
Fluxo comprovado de ponta a ponta com duas compras reais e dois e-mails diferentes, em PC limpo: compra aprovada → webhook → serial assinado no Firestore → e-mail com serial e botão de download → instalação do R3 → ativação por e-mail e serial → NOVO CADASTRO ou RECUPERAR BACKUP.

Worker em produção ao fim do dia: `leal-pdv-hotmart37`, versão `8e546232`, preço R$ 199,90 (oferta `1sgkszfo`).

## Problemas encontrados e correções
| Problema | Causa | Correção |
| --- | --- | --- |
| Webhook recebia 503 `fulfillment_not_ready` | `releaseValidated: false` no `offer.json` (trava proposital) | Liberado com autorização do proprietário; workflow de publicação passou a exigir `ready=true` |
| `/health` com `signing_key_secret_invalid` | `LEAL_SIGNING_KEY_PEM` gravado sem as linhas BEGIN/END | PEM completo regravado pelo painel da Cloudflare |
| Compra real com 503 na etapa `deliver` (`gmail_authorization_unavailable`) | `fetch` global guardado no objeto e chamado como método no runtime da Cloudflare | `fetcher` passou a ser `(url, options) => fetch(url, options)` |
| PDV: "A assinatura da licença é inválida" | `crypto.sign` do `node:crypto` na Cloudflare ignorava `RSA_PKCS1_PSS_PADDING` e assinava em PKCS#1 v1.5; o PDV exige PSS | Assinatura e verificação por WebCrypto RSA-PSS, SHA-256, salt 32 (commit `cadda04`); licença da compra HP0375729908 reassinada pelo reparo idempotente |
| R3 abria direto no login, sem ativação | Pasta `%LOCALAPPDATA%\LealInfoPDV-Universal` sobrando de teste anterior no PC | Pasta movida; ativação apareceu normalmente. Instalador correto |
| Token do Gmail vencendo em 7 dias | App OAuth do Google (projeto `novo-91da7436`) em modo "Testando" | Páginas `/` e `/privacidade` publicadas no Worker, Branding preenchido, app publicado "Em produção" e novo `GMAIL_REFRESH_TOKEN` gerado |

## Hotmart
- Produto 9163231 enviado para análise, documentos (KYC) enviados e aprovados; status "Vendas ativas".
- Preço da oferta `1sgkszfo`: testes a R$ 10,00 (mínimo aceito pela Hotmart é R$ 3,90), depois R$ 199,90 definitivo, igual ao `priceCents: 19990` do Worker.

## Planos
- Standard R$ 199,90 e Plus R$ 299,90 na primeira compra. Hoje só a oferta Standard existe e é entregue automaticamente.
- Migração Standard → Plus: R$ 100,00, feita manualmente pelo atendimento. O e-mail do Standard mostra abaixo do botão de download "QUER MIGRAR PARA O PLANO PLUS?" e o botão "FALAR COM O SUPORTE NO WHATSAPP" ((24) 98863-6129). O e-mail do Plus não mostra o aviso.

## Commits e execuções principais (ramo qa/licenca-email-serial-37-20261205)
- `cadda04` assinatura RSA-PSS via WebCrypto.
- `9ed0347` e `02bc16b` aviso de migração para o Plus e botão do WhatsApp no e-mail do Standard (35 testes locais aprovados).
- `e418d3d` QA passa a gerar candidato quando `fulfillment.mjs` ou `gmail-sender.mjs` mudam.
- Deploy autorizado: https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48213702046 — versão ativa `8e546232`.

## Escopo
Alterações somente em `qa/hotmart-automation` e nos workflows do projeto 37. GLOBAL, PETs, feeds e o instalador R3 não foram alterados.

## Pendências
- Criar as ofertas Plus (R$ 299,90) e, se desejado, Upgrade (R$ 100,00) na Hotmart e ensinar o Worker a emitir o plano "plus".
- Confirmar o envio do Gmail com o token novo na primeira venda real.
- Pedir reembolso das duas compras de teste, se desejado.
