# Etapa 01 — Operação permanente isolada da geração 474

20/12/2026. Escopo autorizado: somente 474, com estrutura GLOBAL/PET independente. Sem migração, sem alteração da GLOBAL comercial, Hotmart, APK ou instalador vigente.

## Evidências verificadas nesta sessão

- Run [50496567237](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50496567237), job 155810487576: concluído com sucesso. Logs do GitHub registram implantação do probe com binding federado, janela 19/12 às 11h27 BRT e implantação de fechamento. Esses logs não substituem a evidência de execução real no Cloudflare.
- Registro anterior da quarta prova em 19/12: evento qa-474-federation-pass, leitura validada e nove permissões negadas; a prova era temporária.
- Configuração do Worker leal-pdv-474 observada em 20/12: GENERATION=474, GATEWAY_ENABLED=false, PROBE_ENABLED=false, sem associações e sem cron; observabilidade ativa.
- Snapshot dos módulos e testes da branch no commit d3bd22ef7bff6827934ff774ef263d980513c155: Node 24.24.0, 77/77 testes locais aprovados (sintéticos). O gateway candidato separa GLOBAL e PET por contrato, valida assinatura e sessão e recusa credencial ausente ou acesso cruzado. Nenhum artefato ou licença comercial publicado.
- Acesso administrativo ao pool do projeto leal-info-pdv-474: HTTP 403 em duas tentativas. Sem credencial administrativa alternativa disponível nesta sessão.

## Pendências de implantação e critérios de aceite

1. Conferir pool e provedor dedicados ao projeto 474, vincular somente a identidade do Worker 474 e aplicar acesso mínimo de leitura para o gateway. Não reutilizar a credencial temporária da quarta prova nem conceder administração ampla.
2. Provisionar armazenamento de artefatos privado, catálogos GLOBAL e PET vazios/isolados, chaves públicas por finalidade e configuração dedicada. Nenhuma licença real ou pacote comercial deve ser inserido nesta etapa.
3. Implantar o gateway federado candidato, inicialmente fechado, com rota de homologação dedicada e autenticação. Somente habilitar após conferir bindings, IAM e configuração. Manter probe e cron antigos desligados.
4. Validar leitura real e negativas de acesso, sessão válida exclusivamente de teste, rejeição de sessão inválida e de identidade cruzada, catálogos separados e ausência de publicação comercial. Registrar logs reais e versões implantadas. A execução de testes offline não comprova os itens anteriores.

Estado: **Etapa 01 pendente de acesso administrativo e implantação permanente.** Não avançar à etapa 02. Nenhum recurso de produção modificado nesta sessão.
