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


## 18/12/2026 — candidato federado, ainda offline

O console IAM retornou HTTP 403 novamente. Nenhum recurso remoto foi criado ou alterado.
Alternativa proposta: binding nativo de credenciais federadas Cloudflare para GCP (recurso beta; disponibilidade na conta e compatibilidade real com Firestore ainda não verificadas). A identidade do Worker é trocada por credencial curta fora do código, sem chave JSON de serviço. Referência: https://developers.cloudflare.com/workers/configuration/federated-credentials/google-cloud/ .

- worker-474-federated.mjs: novo entrypoint QA desativado por padrão, exige binding GCP_474 e ARTIFACTS_474, sem fallback para token provider legado.
- firestore-adapter.mjs e iam-probe.mjs: transportes mutuamente exclusivos; modo federado não recebe access token, nem inclui Authorization no código. O caminho de leitura permanece fixo à geração 474. A validação IAM continua sendo uma consulta limitada, não uma auditoria completa de papéis.
- federated-474.test.mjs: seis testes adicionais com binding simulado. Total local Node 81/81; nenhum acesso real.
- Antes de qualquer deploy: confirmar projeto numérico e identificador exato do Worker isolado, confiança OIDC restrita à execução implantada desse Worker, papel customizado de leitura apenas no projeto 474, revisar todos os papéis efetivos, validar suporte Firestore e escopos do binding (consulta IAM pode requerer cloud-platform; escopo OAuth não concede permissões IAM). Manter GATEWAY_ENABLED desativado durante preparação. Nenhum endpoint de prova IAM exposto ao público.
- Não configurar credenciais, recursos, publicação ou migração do 015 até acesso administrativo legítimo e autorização específica do escopo final. A alternativa anterior permanece apenas como candidata offline. Não altera GLOBAL, APK de produção, PETs existentes, Hotmart, R4, 34/37 ou reservas 016/017.


## 18/12/2026 — preparação administrativa real 474, autorizada

A autenticação Firebase CLI 16.0.1 foi concluída por OAuth com consentimento do proprietário. Consulta real projects:list confirmou projeto leal-info-pdv-474, número 295223016253, ACTIVE. Firestore (default) existe, STANDARD, FIRESTORE_NATIVE, southamerica-east1, freeTier=true. Nenhum documento foi consultado, criado ou alterado.

Teste IAM real, somente nesse projeto: 11/11 permissões consultadas presentes no **usuário administrador** (não é o principal do Worker). A política tinha 7 bindings e não havia papel customizado nem principal federado. Consulta ao papel retornou 404 e lista de pools vazia.

Com autorização de prosseguir exclusivamente em 474:
- Criado papel customizado projects/leal-info-pdv-474/roles/pdv474DocumentReader, BETA, com a única permissão datastore.entities.get. GET posterior confirmou exatamente essa permissão. Nenhuma atribuição ao papel: 0 bindings; política do projeto após criação igual à anterior.
- Criado pool projects/295223016253/locations/global/workloadIdentityPools/workers-474, desativado. Consulta posterior confirmou state=ACTIVE e disabled=true. Não foi criado provedor, chave ou conta de serviço, nem concedida permissão a uma identidade federada.
- Consulta visual somente leitura do Cloudflare: conta proprietária confirmada, Worker leal-pdv-474 existe, sem rotas, workers.dev desabilitado, zero bindings, nenhuma variável/segredo configurado na produção do Worker. Nenhuma publicação ou configuração Cloudflare alterada. O identificador imutável do Worker ainda não está verificado; o nome não substitui esse ID.

Gate restante: obter identidade imutável via acesso oficial Cloudflare escopado; confirmar disponibilidade do binding GCP; configurar provedor exclusivamente para esse subject e execução deployed, com emissor /federated; manter sem rota pública durante ensaios; rever papéis efetivos e testar IAM e Firestore reais antes de migrar 015. Não usar chave JSON ou credencial de ambientes antigos. Referências oficiais: https://docs.cloud.google.com/iam/docs/reference/rest/v1/projects.roles/create ; https://docs.cloud.google.com/iam/docs/reference/rest/v1/projects.locations.workloadIdentityPools/create ; https://developers.cloudflare.com/workers/configuration/federated-credentials/oidc-identity/ .

GLOBAL 10.474 e 10.470, PET 015 v1.4, APK, Hotmart, R4 e demais clientes preservados. 016/017 continuam reservados. Não é homologação Worker-Firestore.
