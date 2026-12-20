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
