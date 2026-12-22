# QA 474 — Etapa 05, prova real de sincronismo

22/12/2026, horário de Brasília. Etapa 05 aprovada oficialmente pelo proprietário. Preparação da etapa 06 autorizada, sem publicação ou transbordos.

Windows 10.474.0.9 e Android 0.474.9-qa já instalados. O proprietário confirmou a mesma licença fictícia 474 no computador de casa. Sem recompilação ou mudança na GLOBAL e em produção.

## Resultado observado pelo proprietário

| Produto | Wi-Fi inicial | Após alteração no Windows | Dados móveis com janela do PDV fechada e PC ligado |
| --- | ---: | ---: | ---: |
| Teste 01 | 10 | 50 | 50 |

## Evidência do gateway

[Execução privada 51176984876](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51176984876/job/158061257198) no Worker leal-pdv-474. HTTPS validado às 18h41min56s. Às 18h49min08s, paired=true, connected=true e tunnels=2 (aberturas no último minuto). Vínculo e conexão do PC presentes até a última amostra às 18h53min14s. O relatório confirma tráfego remoto de túnel. Não identifica a operação de estoque, o conteúdo da resposta, a rede do telefone nem o estado da janela do PDV. Esses detalhes vêm do teste informado pelo proprietário.

## Encerramento

Fechamento antecipado solicitado pelo proprietário. Classe SQLite temporária removida às 18h53min18s. Worker restaurado fechado, acesso à verificação privada e ativação recusados às 18h53min19s. Execução concluída com sucesso. Token temporário J2-R2 revogado na Cloudflare.
Exclusão de CF_474_ETAPA05_TEMP_DEPLOY confirmada no ambiente qa474-alert-build. A lista passou de seis para cinco segredos. Os cinco restantes foram preservados. Limpeza concluída.
