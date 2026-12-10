# R3 — recuperação do cadastro da empresa no primeiro acesso

## Pedido e evidência acessível
Após ativar com e-mail e serial, o proprietário recuperou o backup e conseguiu autenticar com o administrador original, mas recebeu a tela de cadastro da empresa vazia. O arquivo enviado foi examinado somente para leitura: integridade e vínculos válidos, com cadastro da empresa presente. O arquivo privado não foi incluído no Git nem enviado ao runner.

## Causa identificada
O RestoreEngine substituía integralmente a tabela settings do backup pela tabela da instalação de destino. Numa instalação nova, isso apagava da cópia restaurada os campos empresariais e company_registered=1, mantendo usuários e produtos. O teste anterior cobria produto restaurado e preservação do arquivo, mas não verificava o cadastro empresarial. A afirmação anterior de restauração completa não estava sustentada por esse teste.

## Correção candidata
Restauração no primeiro acesso recebe opção explícita de recuperar as configurações de negócio do backup. A identidade de atualização continua sendo a da instalação licenciada; a licença assinada, armazenada fora do banco, não é importada do backup nem reemitida. Manutenção existente conserva seu contrato anterior.

O produto universal reconhece a situação incompleta deixada pela R2 (usuários existentes, nenhum campo de empresa preenchido e empresa não registrada) e permite voltar à recuperação, sem excluir banco ou pastas. Empresa já registrada não volta a esse fluxo. A R3 também instala atalhos Universal na área de trabalho e no menu Iniciar e oferece abrir o executável correto ao concluir.

## Testes
Windows Actions https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47679960461 — aprovado.

Teste real de restauração SQLite pela classe usada na interface; leitor real do cadastro empresarial retornou razão social, nome fantasia, documento, endereço e company_registered=1 do backup fictício; identidade do canal permaneceu local; administrador recuperado autenticou; recuperação repetida reparou a situação incompleta; arquivo selecionado permaneceu idêntico. Instalação/reinstalação protegidas, ativação, atualização com reinício e recuperação após interrupção também passaram.

ZIP SHA256: f5143eee88476ad1359b811f3aa9c80ee579edbe238917167e0f734612356043. EXE SHA256: cd78169e013a45a31963c9b465b9e094405822360c3b0d8008a14eb74c6f253c. Artefatos: 15999284699 (instalador), 15999379420 (evidências).

Não se declarou homologação física ou distribuição comercial final concluída. O backup privado foi examinado somente localmente; os testes Windows usaram dados fictícios.

## Publicação e limites
Somente branch QA do projeto 37 e pacote de teste. Sem alteração de feeds, licenças ou instalações de clientes; sem publicação de atualização em produção. Confirmação no computador do proprietário permanece pendente.
