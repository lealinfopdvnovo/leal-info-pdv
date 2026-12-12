# PET 006 v1.7 — calendário e bandeirinha

Pedido do proprietário em 12/12/2026: abrir calendário em Buscar por período e entregar a mudança pela bandeirinha para testar atualização.

- APK 0.2.9 (20), mesmo pacote e certificado de homologação; versões 0.2.7 (18) e 0.2.8 (19) preservadas.
- Calendários nativos Data inicial → Data final; fim não pode anteceder início. Cancelar não consulta; Voltar permite corrigir início.
- Fonte: lealinfopdvnovo/leal-info-apps-clientes, commit a47dff969e43c4c5898ab1c7f8363c482a2646c4.
- Build Android: run 48927706956 concluído com sucesso. Navegação, compilação, versão e assinatura verificadas.
- Build do PET e APK incorporado: run 48927706847 concluído com sucesso, artifact 16596024194. Testes da ponte: run 48927706884 concluído com sucesso.
- Entrada preservada no repositório privado leal-info-pdv-pets, commit 065b6cea1779d942a1d2524938043119bbb4a700, blob 0e3fe173b9681ac75339958c38590adb1af341c0.
- SHA-256 ZIP PET: 51c189cb16e48a7efac2e647cd10cdebe05818e68a3f27dbb5c878755c5c192f.

## Entrega

Workflow pet_prod_homologation_006_calendar.yml reutiliza a assinatura e catálogo protegido pet-prod, exclusivamente para cliente 006, ativo e Plus, mesma ativação e GLOBAL 10.470. Exige origem PET 1.5 e grava 1.7 com precondição de updateTime. O binário permanece no repositório privado; o repositório público contém apenas configuração e evidências.

O pedido autoriza a entrega para o teste do 006; eventual aprovação do ambiente GitHub continua sendo atendida pelo fluxo nativo. Não altera outros clientes nem publica GLOBAL. A ponte de internet continua desativada; este teste pode usar a conexão local existente.

Após instalação do PET no PC, abrir o APK 0.2.7 vinculado na mesma rede: deve receber notificação de bandeirinha, baixar o APK e abrir a confirmação do Android. Conferir 0.2.9, vínculo preservado e consulta por calendário com vendas conhecidas. Testar cancelamento, um dia, mudança de mês e ano. Teste real no celular ainda pendente.
