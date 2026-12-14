# PET 1.20 (base: PET 1.15 do 006, homologado com APK 0.2.20)

Data: 2026-12-14. Próximas correções: 1.21, 1.22. GLOBAL 10.470 e APK 0.2.20 intactos.

## Causa comprovada antes de compilar o PET 1.20
Execução https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49310599059 instalou o setup ORIGINAL do run 48671381782 em Windows descartável e aplicou exatamente o reparador anterior.
O teste chamou PetRuntime.Load do binário ORIGINAL, não uma reimplementação:
- manifesto/DLL 2.1: InvalidDataException, “Identidade, versão ou contrato PET incompatível.”
- mesma DLL, alterando apenas metadado de versão e manifesto para 1.20 e recalculando SHA: carregou, CurrentVersion=1.20.
- GLOBAL EXE e DLL mantiveram os hashes.
O reparador anterior só havia sido testado com executável fictício para cópia de arquivos; isso não validava o contrato PET e foi insuficiente.

## Alterações e decisões
- PETs/Shared/MobileConfiguration.cs: 1.20; código da licença lido do núcleo; Plus/Pro; QR v2 e rota /clients/<código>; contexto de gravação retorna a pairing/v1.
- PETs/Shared/PairingStore.cs: lê DPAPI v1 e também v2 do candidato; não regrava ao ler; mantém validação de ativação e contexto por código.
- PETs/Shared/Pet.csproj: versão 1.20; DLL comum sem PetIdentity fixo. O carregador original continua verificando a identidade do manifesto contra a licença. Nenhuma validação foi removida da GLOBAL.
- PETs/Shared/package.py: pacote de atualização 1.20; manifesto contém somente a identidade de destino. A DLL é idêntica para todos.
- PETs/installer/: um instalador comum; usa LoadLocal/CheckAccessReadOnly/TryIdentity da GLOBAL original para obter identidade e verificar licença/plano. Não contém código fixo de cliente. Preserva PET anterior em Extensions/PET-ANTES-1.20-<data>-<id>.
- PETs/tests/original120/: usa carregador real da GLOBAL instalada; verifica transação de arquivos, backup, versões, isolamento e leitura DPAPI.
- .github/workflows/pet120.yml: exige prova binária anterior antes da compilação; usa APK original fixado por SHA.
- .github/workflows/pet-2-1.yml: arquivado, sem recompilar ou publicar 2.1.
- qa/pet120-release/ e .github/workflows/pet009_120.yml: publicação assinada apenas para 009, com pré-condição da revisão Firestore e cópia anterior para rollback.

### Itens solicitados, decisão individual
1. Relay compartilhado e /host-session: mantidos porque o QR v2 do APK 0.2.20 usa o relay compartilhado, cuja criação/retomada de sala exige MAIL.authorizeHost. Voltar apenas ao token PET do piloto seria incompatível com esse serviço. Nenhum worker foi alterado nesta rodada.
2. Vínculo: formato SavedPairing preservado; gravação no contexto v1; leitura compatível com v1/v2, sem aceitar contexto de outro código.
3. Diagnósticos: mantidas somente mensagens/tipos de exceção existentes; nenhum serial, e-mail, token ou chave é gravado pelo instalador.
4. Arquivos QR: preservado o conjunto da biblioteca já utilizado pelo gerador; não foi criada função de produto nem trocado o gerador.
5. Botão dourado com celular: mantido conforme autorização.
6. Autostart/bandeja: funcionamento do molde mantido, com caminhos/locks por código e versão 1.20; confirmação física ainda PENDENTE.

## Prova da compilação final
https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/49311564176
Fonte: 40ae3735284fcc5f72abd261425734bc268ffb4c.
- PASS carregador original aceita DLL final 1.20 em processos separados para 009, 010, 007.
- PASS mesma DLL (sem PetIdentity fixo), manifesto divergente recusado.
- PASS leitura DPAPI v1 e v2; contexto de outro cliente recusado.
- PASS backup do PET anterior e preservação de arquivo sentinela.
- PASS APK embutido intacto; GLOBAL intacta.
Limite: testes de instalação invocam a transação interna do helper; não equivalem à execução integral do instalador com a licença real no PC 009. Esta execução integral é PENDENTE. Não foi usado EXE fictício de PDV.

## Hashes SHA-256
- GLOBAL DLL original: d18f0518a87fee4b24b8ef61f894823c4721c1c0d84060a1ec8e00160dd8ebdb
- GLOBAL EXE original: 4edcf0fb08f9b663081e66f2a1a3a87bd68b36fe230fe51044f91a14fd03e1d3
- PET 2.1 anterior DLL: 337abdb68dfacd0dcf46bcf3f89439e2c4f77bb30a7870f6d94c1e800d995f23
- PET 1.20 DLL comum: 141438e94764ca406aad1d1cb8fc3d8c426cf53277b40215546b6fdb8414e120
- Pacote atualização 009: 3fa79bd0dc5405e7327122b204a542c412ce87bf80da7dac6a90cd53319932b2
- Instalador comum: 4c73b4997b6b5978e3cabef3f5a32e40a6155b5923e5cb9e79734470633aa76a
- APK 0.2.20: d783df2c7e84d2bcb9b93c26a62fe7dd44effa41b60c5ebbf9be9f9cbc567f1c

## Instalação e teste físico — PENDENTES
1. Fechar PDV e encerrar sincronização pelo ícone. Manter Extensions/PET-REPARO-FALHO guardada.
2. Executar Instalar_PET_Padrao_1.20.exe na pasta original do PDV; licença Plus/Pro deve estar ativa.
3. Abrir PDV; conferir botão dourado. Conferir canal PET 009 na bandeirinha.
4. QR preenchido no Wi-Fi -> e-mail do PDV -> escanear -> vínculo 009.
5. Repetir com Internet marcada; celular só em 4G/5G.
6. Fechar PDV e consultar venda pelo celular; confirmar ícone de sincronização.
7. Reiniciar Windows sem abrir PDV e consultar novamente.
Todos esses testes físicos são PENDENTES; teste de carregador não é homologação ponta a ponta.

## Rollback sem apagar dados
Fechar PDV e encerrar sincronização. Renomear a pasta nova Extensions/PET para PET-1.20-DESATIVADO. No estado atual do 009, isso retorna ao PDV sem PET.
Não restaurar PET-REPARO-FALHO: contém o 2.1 rejeitado.
Se existia PET anterior válido 1.x, o instalador guarda cópia PET-ANTES-1.20-...; restaurar somente essa versão validada.
Nenhum banco/licença/pasta pessoal deve ser removido. O processo de fundo sai se Pet.dll não existir no caminho ativo.
Catálogo: preservar antes/depois e usar revisão exata; se precisar interromper a oferta, suspender apenas 009. Não republicar o 2.1 defeituoso como rollback funcional.

## Escopo
Nenhum outro cliente foi publicado, reinstalado, revogado ou alterado. Testes 010/007 são apenas em Windows descartável. Não foi mexido na GLOBAL, no APK nem nos workers.
A numeração 1.20 é maior que 1.15/1.16, mas menor que 2.1: onde 2.1 ainda estiver instalado, a troca inicial exige o reparador, pois não se deve desativar a proteção contra downgrade do atualizador.

## Publicação concluída
Run https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49312851254: catálogo petProdHomologation/009 atualizado para 1.20 com pré-condição updateTime. Release privado pet-homol-009-v1.20-49312851254. Artefato de rollback 16763767822. Nenhuma alteração em catálogos de outros clientes.
A primeira tentativa 49312322964 falhou antes de qualquer escrita Firestore por falta de leitura do artefato de outro repositório. A segunda usou blob privado 86a6f5612b68e37680ffc244a8bad598b2c69f12 com o mesmo SHA-256 testado; não houve recompilação.

## Conferência online com licença real do 009
Run https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49313309412 concluído com sucesso:
- /host-session HTTP 200; sessão PET HTTP 200; oferta PET HTTP 200.
- Oferta assinada 1.20 e download real com SHA-256 exato do pacote publicado.
- Aposentados 004/006/008 recusados; credenciais 009 na rota 007 recusadas.
- Nenhuma credencial/serial/token foi impresso na evidência entregue.
Isso não confirma a bandeirinha ou o QR no computador físico; ambos continuam PENDENTES.
