# Segunda-feira — 21/12/2026

## Notificação de fechamento no 474

- **Pedido.** Recuperar apenas a notificação pendente do fechamento já registrado na homologação e encerrar o teste após o recebimento no celular.
- **Ação feita.** A rota temporária de recuperação preservou o fechamento de teste existente e executou a etapa de envio único. [Execução 50726295135](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/50726295135)
- **Teste.** O log registra HTTP 200 na validação do Firebase Cloud Messaging (FCM) e no envio. Na conversa, Adriano relatou que a notificação de fechamento chegou à tela bloqueada e pediu para encerrar. A etapa de coleta do ACK pelo workflow foi cancelada. [Execução 50726295135](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/50726295135)
- **Implantação e encerramento.** A etapa de limpeza do primeiro workflow teve falha na exclusão da credencial temporária. A execução posterior restaurou o Worker 474 fechado e confirmou a remoção dessa credencial. [Execução 50727935000](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/50727935000)
- **Pendências.** A homologação completa do fluxo Windows–Android, a coleta do ACK, os binários finais assinados e a entrega pelo gateway permanecem sem confirmação nas fontes consultadas. [Registro da etapa 02](https://github.com/lealinfopdvnovo/leal-info-pdv/blob/qa/geracao-474-etapa-02/qa/geracao-474/etapa-02/README.md)

[Semana](../README.md) · [Consolidação dos projetos](../CONSOLIDACAO-PROJETOS.md)

## Complemento registrado em 28/12

- **Pedido.** Retomar a logo centralizada no QA 474 e conferir compilação ativa antes de iniciar outra.
- **Ação e teste.** O Actions compilou a integração da marca e verificou persistência local entre dois processos Windows. O escopo das execuções era teste de fonte. O aceite da entrega privada está no diário seguinte. [Execução 50812933243](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50812933243) · [Execução 50876125084](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50876125084) · [22/12](../2026-12-22/README.md)
