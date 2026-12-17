# IAM de leitura 474 — 17/12/2026

## Situação real
O proprietário autorizou configurar identidade limitada à 474, mas reservou a homologação física do 015 para amanhã (18/12/2026, loja). A tentativa de abrir console.cloud.google.com/iam-admin/serviceaccounts?project=leal-info-pdv-474 retornou "Site Unavailable — Unable to access this site." HTTP 403 constatado, inclusive após uma recarga. Não contornar bloqueio nem usar conta de serviço administrativa do Firebase. Não foi criada conta de serviço, papel, chave, token ou WIF; nenhum acesso real Worker-Firestore validado.

## Proposta precisa
- Projeto único: leal-info-pdv-474. Conta dedicada proposta worker-474-reader@leal-info-pdv-474.iam.gserviceaccount.com, papel customizado proposto pdv474DocumentReader com apenas datastore.entities.get (confirmar no console e no teste). Nenhuma permissão de listar, escrever, deletar, administrar IAM ou criar chaves. Não usar Owner/Editor/datastore.user. Limitar futuro acesso privilegiado aos dados estritamente necessários; regra deny-all para clientes continua.
- Preferir credenciais de curta duração/Workload Identity Federation. No GitHub, se necessário, configurar provider exclusivo com condições exatas de repositório e branch QA, revisão obrigatória ambiente pdv-474-prod; nenhuma mudança no pet-prod. Avaliar provedor de identidade real para Cloudflare separadamente; não inventar token ou publicar chave.
- Referências oficiais: https://cloud.google.com/iam/docs/custom-roles-permissions-support ; https://cloud.google.com/iam/docs/testing-permissions ; https://github.com/google-github-actions/auth .

## Entrega QA
iam-probe.mjs: verifica permissões IAM do próprio token via projects.testIamPermissions (POST que não modifica dados); exige GET e nega nove permissões extras selecionadas, depois tenta GET a documento sintético deliberadamente inexistente exclusivamente em 474. Exige 404, nunca cria documento, não lê corpo de documento nem imprime credencial. A inspeção da lista completa de papéis e recursos permanece necessária; o teste verifica apenas permissões explicitamente solicitadas. A prova real exige credencial legítima ainda indisponível.
iam-probe.test.mjs: 8 novos testes simulados, incluindo excesso de privilégio, ausência de autorização, erro de serviço, documento inesperado. Testes combinados locais: 53/53. CI QA configurada sem acesso ao Firebase. Não confundir com homologação.

015 LEAL INFO LOJA continua ativo no ambiente anterior; 016 GELAMAQ e 017 ANGRA VIDROS continuam reservados. Nenhum cliente, GLOBAL, ambiente antigo, APK, Hotmart ou Worker ativo alterado.
