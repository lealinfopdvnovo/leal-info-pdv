# Federação Cloudflare → Firebase 474 — configuração candidata

Estado em 18/12/2026: **não aplicada e não homologada**. Somente branch QA. Não muda nenhuma configuração de produção.

## Identidade verificada
No painel Cloudflare, escolheu-se Workers especificados → leal-pdv-474 → Individual Workers Metadata Read-Only. A prévia oficial Payload JSON apresentou o recurso `com.cloudflare.edge.worker.script.572a82b080384de483ad3ffde30f8af6`, sob a conta `ae33c41dc4b2b697c601c2442ce0cdba`. O formulário foi cancelado sem criação de token; a lista continuou com seus dois tokens anteriores. Esta evidência vem da prévia oficial da política, não de GET da API de metadados nem de um token OIDC emitido.

Projeto Google exclusivo: leal-info-pdv-474 (295223016253); pool workers-474 criado desativado; papel pdv474DocumentReader criado sem atribuição, unicamente datastore.entities.get (ver IAM-474-QA.md).

## Proposta de provedor OIDC, inicialmente desativado
Provider ID: cloudflare-474. Recurso:
`projects/295223016253/locations/global/workloadIdentityPools/workers-474/providers/cloudflare-474`.

```json
{
  "displayName": "Cloudflare Worker 474",
  "disabled": true,
  "oidc": {
    "issuerUri": "https://oidc.cloudflare.com/accounts/ae33c41dc4b2b697c601c2442ce0cdba/federated"
  },
  "attributeMapping": {
    "google.subject": "assertion.sub"
  },
  "attributeCondition": "assertion.sub == 'worker:572a82b080384de483ad3ffde30f8af6' && assertion.execution == 'deployed'"
}
```

Audience padrão do provedor (sem lista de audiências adicionais):
`https://iam.googleapis.com/projects/295223016253/locations/global/workloadIdentityPools/workers-474/providers/cloudflare-474`.

A futura atribuição IAM deve ser exclusivamente para
`principal://iam.googleapis.com/projects/295223016253/locations/global/workloadIdentityPools/workers-474/subject/worker:572a82b080384de483ad3ffde30f8af6`
e papel `projects/leal-info-pdv-474/roles/pdv474DocumentReader`. Não usar conjunto de principais, service account, chave persistente ou papel genérico. O papel permite GET de documentos no projeto novo; a aplicação restringe caminhos e identidade de instalação. Não é uma regra IAM por documento. Nenhum dado real deve estar presente durante a prova inicial.

## Binding candidato (fragmento, não um arquivo de deploy)
```json
{
  "federated_credentials": [
    {
      "binding": "GCP_474",
      "provider": "gcp",
      "workload_identity_provider": "projects/295223016253/locations/global/workloadIdentityPools/workers-474/providers/cloudflare-474"
    }
  ]
}
```
Manter GATEWAY_ENABLED=false, sem workers.dev e sem rotas, não executar deploy. A disponibilidade no painel atual não foi confirmada; o recurso Cloudflare está em beta. Teste real de IAM e Firestore usando o binding, sem leitura de documento real, é obrigatório antes de publicar. Prova de negação para outras identidades e revisão da política efetiva também obrigatórias. Não considerar teste local do adaptador como prova de federação.

## Resultado desta sessão
Console IAM retornou HTTP 403. Firebase CLI 16.0.1 reinstalado no ambiente temporário; login:list confirmou nenhuma conta autorizada atualmente. Nova autenticação precisa ser concluída por canal seguro. Nenhuma alteração remota no Google Cloud ou Cloudflare nesta etapa. Suite local Node 81/81 (mocks).

Referência oficial: https://developers.cloudflare.com/workers/configuration/federated-credentials/google-cloud/ .

GLOBAL 10.474 e 10.470, clientes antigos, PET 015 1.4, APK, Hotmart, 34/37 e reservas 016/017 preservados. Nenhuma liberação de produção, nenhuma migração.


## 18/12/2026 — acesso pelo Edge e criação real do provedor

Extensão ChatGPT no Edge conectada após atualização da conversa. Console Google Cloud abriu, eliminando o bloqueio de navegador remoto. A conta inicialmente selecionada (lealinfoconectado) não tinha as permissões de listagem; seleção da conta proprietária lealinfopdvnovo abriu o projeto exclusivo 474. Pool workers-474 estava inativo/desativado, sem provedores. O provedor OIDC cloudflare-474 (nome de exibição Cloudflare 474) foi criado pela interface oficial com emissor /federated, público padrão no projeto numérico 295223016253, mapeamento google.subject=assertion.sub e condição CEL exata acima; edição posterior confirmou a condição persistida. A interface criou o provedor inicialmente ativado dentro do pool desativado; em seguida, foi desativado e salvo; confirmação visual: Cloudflare 474 — OIDC — desativado. Pool continuou Inativo. Desativado, 1 provedor. Nenhuma conta de serviço conectada. Nenhuma atribuição IAM, chave, token, publicação, alteração Cloudflare ou migração de cliente efetuada nesta sessão. O acesso administrativo pelo Edge foi restabelecido; o CLI permanece distinto e não autenticado.

Pendência: verificar suporte efetivo do binding GCP no Worker, obter aprovação específica para habilitação temporária e atribuição exclusivamente ao principal 474, realizar prova real de leitura e negação, reverter acesso se falhar. Não é homologação do 474 nem autorização para produção. GLOBAL, PET, APK e ambientes anteriores preservados.
