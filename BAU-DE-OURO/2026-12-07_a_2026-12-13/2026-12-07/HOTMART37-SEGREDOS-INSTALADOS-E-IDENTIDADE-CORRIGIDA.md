# Hotmart 37 — configuração parcial verificada em 07/12/2026

## Concluído nesta retomada
- Proprietário autorizou explicitamente armazenar os segredos da integração apenas no Worker leal-pdv-hotmart37.
- Cloudflare confirmou GOOGLE_SERVICE_ACCOUNT_JSON, HOTMART_HOTTOK e LEAL_DRAIN_TOKEN como Segredo / Valor criptografado. GOOGLE_CLOUD_PROJECT permanece novo-91da7436.
- Teste real da identidade hotmart-delivery-37@novo-91da7436.iam.gserviceaccount.com: OAuth Google HTTP 200; leitura restrita de system/signingKey no Firestore HTTP 200. Somente campo iterations consultado; valor 600000. Nenhum cliente alterado.
- Corrigida identidade esperada no código e bundle: hotmart-delivery37 -> hotmart-delivery-37. Identidades diferentes e chaves administrativas continuam rejeitadas.
- Commit: 75c1468bd53158c910c1a44417f76fd376335dca na branch qa/licenca-email-serial-37-20261205.
- Testes locais: 6 REST/identidade e 6 runtime Workers, incluindo descriptografia sintética com 600000 iterações; todos passaram.
- GitHub Actions SUCCESS: 47952033027 (Cloudflare Free QA) e 47952033024 (núcleo de entrega isolado).
- Bundle ativo foi copiado pelo editor e comparado antes de mudar: única diferença funcional é o hífen no nome da identidade. Após colar, conteúdo integral conferido. Nova versão ativa Cloudflare: 50b8b9f2.

## Ponto exato para continuar
Faltam GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN e LEAL_SIGNING_PASSPHRASE no Worker. Os dados OAuth ficaram no navegador local do proprietário; não foram localizados nos arquivos disponíveis. Não pedir tokens ou senhas em mensagem de texto: usar campos de segredo do Cloudflare.

A credencial da conta de serviço já está instalada; não repetir essa etapa nem criar outra conta. O Hottok e o token interno também já estão instalados; não regenerar sem necessidade.

## Ainda não concluído
- Autorização persistente Gmail e configuração da frase de assinatura.
- Manifest de distribuição final e homologação da emissão/envio real ao proprietário. O bundle mantém releaseValidated=false e downloadUrl=null; não habilitar sem os demais testes.
- Teste oficial de notificação/compra, configuração do webhook (painel atualmente sem integrações), agendamento da fila, verificação de custo/CPU, submissão comercial Hotmart.
- Saúde após implantação: {"ready":false,"configured":false}; automação comercial ainda não pronta. Produto continua rascunho.

Nenhum valor secreto foi incluído neste registro, commits ou artifacts. GLOBAL, PETs, PDVs instalados e clientes preservados.
