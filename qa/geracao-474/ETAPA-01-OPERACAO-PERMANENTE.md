# Etapa 01 — Operação permanente isolada da geração 474

20/12/2026. Escopo autorizado: somente 474, com estrutura GLOBAL/PET independente. Sem migração, sem alteração da GLOBAL comercial, Hotmart, APK ou instalador vigente.

## Evidências verificadas nesta sessão

- Run [50496567237](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50496567237), job 155810487576: concluído com sucesso. Logs do GitHub registram implantação do probe com binding federado, janela 19/12 às 11h27 BRT e implantação de fechamento. Esses logs não substituem a evidência de execução real no Cloudflare.
- Registro anterior da quarta prova em 19/12: evento qa-474-federation-pass, leitura validada e nove permissões negadas; a prova era temporária.
- Configuração do Worker leal-pdv-474 observada em 20/12: GENERATION=474, GATEWAY_ENABLED=false, PROBE_ENABLED=false, sem associações e sem cron; observabilidade ativa.
- Snapshot dos módulos e testes da branch no commit d3bd22ef7bff6827934ff774ef263d980513c155: Node 24.24.0, 77/77 testes locais aprovados (sintéticos). O gateway candidato separa GLOBAL e PET por contrato, valida assinatura e sessão e recusa credencial ausente ou acesso cruzado. Nenhum artefato ou licença comercial publicado.
- O acesso administrativo inicialmente retornou HTTP 403 no navegador remoto. Resolvido pelo Chrome conectado do proprietário.
- IAM do projeto 474: política atualizada e principal `principal://iam.googleapis.com/projects/295223016253/locations/global/workloadIdentityPools/workers-474/subject/worker:572a82b080384de483ad3ffde30f8af6` listado com papel personalizado `pdv474DocumentReader` (somente `datastore.entities.get`). Sem concessão temporária, escrita, listagem ou administração.
- Pool `workers-474` ativado e provedor `cloudflare-474` confirmado como ativado. Condição existente verificada: `assertion.sub == 'worker:572a82b080384de483ad3ffde30f8af6' && assertion.execution == 'deployed'`. Nenhuma chave de conta de serviço criada.
- R2 ainda não ativado na conta: painel oferece franquia grátis, mas informa cobrança por excedentes. Não ativado para preservar custo zero. A lista de associações do painel Worker não oferece o vínculo GCP federado; a implantação via Wrangler continua necessária.
- Worker revisitado após as alterações IAM: GATEWAY_ENABLED=false, PROBE_ENABLED=false, sem associações e sem cron. Nenhum tráfego de gateway foi liberado.

## Pendências de implantação e critérios de aceite

1. **Concluído (configuração administrativa, não prova de execução):** Conferir pool e provedor dedicados ao projeto 474, vincular somente a identidade do Worker 474 e aplicar acesso mínimo de leitura para o gateway. Não reutilizar a credencial temporária da quarta prova nem conceder administração ampla.
2. Provisionar armazenamento de artefatos privado, catálogos GLOBAL e PET vazios/isolados, chaves públicas por finalidade e configuração dedicada. Nenhuma licença real ou pacote comercial deve ser inserido nesta etapa.
3. Implantar o gateway federado candidato, inicialmente fechado, com rota de homologação dedicada e autenticação. Somente habilitar após conferir bindings, IAM e configuração. Manter probe e cron antigos desligados.
4. Validar leitura real e negativas de acesso, sessão válida exclusivamente de teste, rejeição de sessão inválida e de identidade cruzada, catálogos separados e ausência de publicação comercial. Registrar logs reais e versões implantadas. A execução de testes offline não comprova os itens anteriores.

Estado: **Etapa 01 parcialmente executada: IAM permanente configurado, gateway fechado; armazenamento privado sem cobrança, implantação e prova real permanente pendentes.** Não avançar à etapa 02. Nenhum recurso de produção modificado nesta sessão.

## Complemento — KV dedicado (20/12/2026)

- Painel da conta confirmado: Workers Gratuito, US$ 0, plano atual. Antes da criação, painel KV mostrou 0 B e zero operações no dia.
- Namespace real `leal-pdv-474-artifacts` (`a36bfa7973254df1b08626e4ae86df87`) criado vazio e associado exclusivamente ao Worker `leal-pdv-474` por `ARTIFACTS_KV_474`. R2 permanece desativado. Gateway e probe continuam false e nenhum cron configurado.
- Código candidato KV: partes de 8 MiB, manifesto restrito a geração/componente/identidade/digest, hash por parte e SHA-256 do arquivo final; leitura apenas, sem fallback. Limite atual de artefato 32 MiB para respeitar o contrato de memória existente; arquivos comerciais maiores exigem protocolo de streaming/partes verificadas e ensaio de CPU/memória no Workers Free. Não afirmar capacidade de entregar o instalador antes de medir.
- Testes locais: 83/83, incluindo montagem, corrupção, parte ausente, manifesto inválido, hash final incorreto e isolamento de PET por cliente/ativação. Não são testes reais de execução na Cloudflare.
- Configuração versionada `wrangler-permanent-closed.json` inclui apenas o KV e a federação já aprovada, sem rotas públicas/cron. Ainda não implantada. Próximo passo: deploy fechado via credencial de implantação restrita ao Worker 474, preparar fixtures fictícias assinadas com chaves distintas, executar prova real de leitura, download e isolamento e retirar a credencial de implantação temporária.

Estado atualizado: **armazenamento privado KV provisionado, adaptação de código e configuração concluídas; implantação federada e prova real do gateway pendentes.**

## Implantação permanente fechada — 20/12/2026

- Run [50689924389](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50689924389), job 156414562555: **success**, horário 19:41:56 BRT. Testes CI completos 96/96; workflows paralelos de contrato e gateway também passaram.
- Worker implantado: versão `08afed81-8c89-4f0c-b2bc-59d86592d643`. Painel real após deploy confirmou `ARTIFACTS_KV_474` e `GCP_474` com provedor exclusivo do projeto 474. GATEWAY_ENABLED=false, PROBE_ENABLED=false, sem cron; configuração sem rotas públicas, workers.dev e preview desativados. Isto é evidência real de implantação, não de execução do gateway.
- Token exclusivo Individual Workers Editor “QA 474 temporario 2026-12-20 KV deploy fechado” revogado: painel Cloudflare passou de três para dois tokens, e o token nominal não consta mais. Exclusão do secret CF_474_TEMP_DEPLOY solicitada, mas GitHub exige confirmação de acesso (GitHub Mobile/autenticador). O secret remanescente não tem token válido; remoção precisa ser confirmada após autenticação.
- Pendências reais: credenciais QA de assinatura por finalidade, documentos fictícios no Firestore, fixture privada no KV, execução autenticada do gateway e isolamento de duas empresas, medição de limite de CPU/memória e tamanho de artefato no Workers Free. Não avançar à etapa 02.

Estado mais recente: **infraestrutura permanente 474 implantada fechada, sem homologação funcional do gateway.**

## Prova funcional real concluída — 20/12/2026, 20h01 BRT

Escopo: somente infraestrutura isolada 474. Contas fictícias 900000001 e 900000002, sem clientes reais; projeto Google confirmado com billingEnabled=False e Cloudflare Workers Free confirmado no painel. Dez documentos de teste criados por commit Firestore atômico com precondição de inexistência; oito chaves de artefatos fictícios criadas no namespace exclusivo KV. Quatro chaves efêmeras de assinatura por finalidade, sem chaves privadas/segredos no Git.

- Primeiro run [50691569062](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50691569062), job 156419829287: FAILED no teste HTTPS sem autenticação, HTTP 404 imediatamente após o deploy. Não comprovou gateway. Fechamento automático e retirada do secret do Worker passaram. Correção: aguardar 45 s de propagação antes do primeiro pedido, sem retry automático.
- Segundo run [50691799750](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50691799750), job 156420582330: **SUCCESS**. 100 testes offline aprovados; prova externa HTTPS real, sem credencial HTTP 503; IAM leitura permitida e nove permissões indevidas negadas. 11 verificações autenticadas reais passaram: 401 sessão ausente/desconhecida, PET próprio e bloqueio cruzado em ambos os sentidos, GLOBAL compartilhado para ambas as empresas, canal APK Plus permitido e Standard/desktop negados. Os arquivos eram fixtures, não executáveis comerciais.
- Cloudflare Observability real, Worker leal-pdv-474, versão de prova 6cc6b9a0-6be3-403a-b7dd-f3026253e4be, evento qa-474-gateway-live-pass confirmado diretamente no painel nos lotes: IAM 20:01:12.741; PET-A 20:01:15.790; PET-B 20:01:17.143; GLOBAL 20:01:18.323; APK 20:01:19.598 (BRT). Evento de requisição externa sem credencial às 20:01:10.658, HTTP 503 confirmado no GitHub. Separado dos logs sintéticos anteriores do job.
- Encerramento automático: deploy fechado e remoção de QA_474_PROOF_SECRET confirmados. Painel de implantações: versão ativa 854255c6 (prefixo) 100%, pronta, 20:01:25 BRT; versão anterior fechada e73a8384-094d-4c52-ab16-64d3041b0ba4. Domínios workers.dev e previews desativados, sem cron, GATEWAY_ENABLED=false e PROBE_ENABLED=false, GCP_474 e ARTIFACTS_KV_474 **permanentes**. Pool/provedor e IAM mínimo mantidos por autorização permanente.
- Token “QA 474 temporario 2026-12-20 prova gateway real” excluído, painel passou de três para dois tokens e o nome não consta. Secrets CF_474_TEMP_DEPLOY e QA_474_PROOF_SECRET removidos do ambiente pdv-474-prod, confirmado “This environment has no secrets.” A confirmação anterior também removeu o secret do deploy fechado anterior.
- Limpeza de dados confirmada: dez documentos Firestore excluídos com precondição de updateTime exata, oito chaves KV excluídas por nome exato; painel KV vazio. Cloud Shell fechado. Nenhum dado de clientes reais alterado.

**Aceite de infraestrutura da etapa 01:** ambiente permanente dedicado, autenticação federada, armazenamento KV e contrato de gateway GLOBAL/PET/APK demonstrados em execução real isolada. Gateway operacional comercial continua deliberadamente fechado; não existem ofertas comerciais nem chaves permanentes de assinatura provisionadas. Não confundir prova de artefatos fictícios com homologação de um instalador/APK real. O adaptador atual limita artefato a 32 MiB; arquivos maiores e custo de CPU/memória da entrega real ainda exigem validação específica antes da liberação comercial, assim como a ativação real do PDV e APK. Não avançar à etapa 02 sem nova autorização. GLOBAL comercial, instalador vigente, Hotmart, APK comercial e clientes permanecem preservados.
