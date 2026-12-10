# Hotmart 37 — bloqueio de implantação confirmado

2026-12-06: consulta somente de leitura, execução https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47709791474.

- Cloud Run API: HTTP 403, PERMISSION_DENIED, razão SERVICE_DISABLED.
- Secret Manager API: HTTP 403, razão SERVICE_DISABLED. Isso não comprova ausência dos segredos nem falta de papel IAM.
- Cloud Billing API: HTTP 403, razão SERVICE_DISABLED. Estado do faturamento não determinado; não foi ativada cobrança.
- Identidade proposta hotmart-delivery37: HTTP 404 NOT_FOUND.
- Console Google Cloud no navegador: Site Unavailable, HTTP 403, persistente após uma recarga; nenhuma tela de consentimento ou login foi alcançada. Falha reportada pelo navegador. Não se concluiu bloqueio global para o proprietário.

Hotmart: instalador R3 e guia PDF confirmados no produto 9163231; R$300 pagamento único, cartão e Pix. Cadastro habilita Submit product, mas a ação aceita acordo de processamento de dados e não foi executada. A emissão/envio automático continua não implantada e nenhum pedido foi processado.

Próximas ações indispensáveis: acesso administrativo ao projeto para disponibilizar os serviços necessários e verificar faturamento antes de usar infraestrutura, configuração protegida do emissor e consentimento Gmail, ligação do webhook, teste completo e somente depois submissão do produto com confirmação do acordo. Não solicitar senhas/frases secretas pelo chat. Não anunciar automação pronta com base apenas no conteúdo enviado.
