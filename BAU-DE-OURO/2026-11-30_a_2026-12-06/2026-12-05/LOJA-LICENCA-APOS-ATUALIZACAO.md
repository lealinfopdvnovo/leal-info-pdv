# Loja 001 — ativação solicitada novamente após atualizar

05/12/2026. Pedido do proprietário: corrigir o ciclo de ativação → atualização → nova solicitação de chave, sem mexer em outros clientes.

Constatado no código: setup QA de 04/12 usa SMBIOS; código legado dos manifestos consultados usa MachineGuid. O teste Windows reproduziu rejeição de licença do serial de hardware no runtime legado. Isso é uma causa comprovada em QA, não inspeção do PC real. A versão efetivamente oferecida ao proprietário e o serial após o reinício foram solicitados no chat e ainda não informados.

Correção preparada: qa/setup-license/LocalLicensedIdentity.cs.source e prepare_transition.py. Database.DeviceSerial da cópia de teste preserva o serial do estado de licença apenas após verificação RSA e vínculo a hardware ou MachineGuid deste PC. Não aceita serial arbitrário, não apaga licença e não desativa validações. Mudança somente em branch qa/loja-ativacao-apos-update-20261205, commit 83490c3c95550db6d2d10a39ed09899258fc8e0d.

Teste: https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47527018576 — job 145695718168. Passaram reprodução da falha, releitura repetida do estado com os dois tipos de serial, preservação byte a byte da licença, plano Pro/001/vitaliciedade, rejeição de outro PC e suíte de rede/licenciamento. O teste repetiu instâncias na mesma execução; NÃO executou a atualização completa de um pacote publicado nem reinício físico do computador. Nenhum instalador novo foi gerado nesta etapa.

Estado: NÃO publicado. Nenhum feed GLOBAL/PET ou instalação de cliente alterado. Loja 10.468 preservada. Manifestos lidos: raiz 10.463 e cliente 001 10.469, este último com mínimo 10.467; não presumir qual o proprietário recebeu. Falta identificar a versão efetiva e preparar/testar a transição completa correspondente antes de entrega/publicação.
