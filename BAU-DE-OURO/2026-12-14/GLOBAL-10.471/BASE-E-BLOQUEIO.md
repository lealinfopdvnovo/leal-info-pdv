# GLOBAL 10.471 — comparação prévia e bloqueio de base

Data: 2026-12-14. NÃO COMPILADA. NÃO PUBLICADA. Nenhuma instalação, licença ou canal alterado nesta etapa.

## Resultado comprovado nos binários

| Item | Referência original | Instalador enviado depois |
|---|---|---|
| SHA256 LealInfoPDV.dll | d18f0518a87fee4b24b8ef61f894823c4721c1c0d84060a1ec8e00160dd8ebdb | 844cc9e7be78cd933ec529287bff0dfbf9dc7005501931a7eb502addfdb7e1d8 |
| ClientPolicy | Código dinâmico; licença atual ativa, mesmo código e prazo válido; bloqueio individual | Dicionário fixo, com 001/002/003 ativos e 004 inativo |
| PetProductionUi.InstallAsync | Inclui InvalidDataException no filtro de erros tratados | Não inclui InvalidDataException nesse filtro |
| Notificador nativo embutido | Código nativo idêntico | Apenas timestamps COFF e debug distintos (4 bytes) |

Inventário dos instaladores: 508 caminhos válidos em cada um, sem arquivo exclusivo. Mudam somente LealInfoPDV.dll e LealInfoPDV.pdb. EXE principal e demais arquivos têm os mesmos checksums internos.

Comparação IL com referências e assinaturas normalizadas: cinco métodos comuns diferentes (quatro de ClientPolicy e MoveNext de InstallAsync). Quatro lambdas de ClientPolicy existem só na referência e duas só no enviado. Não se trata de centenas de mudanças de comportamento: os tokens de metadados deslocados foram resolvidos antes da comparação. Os demais métodos comuns analisados e recursos, exceto timestamps do notificador, coincidem. Isto é inspeção estática, não execução Windows.

A referência d18 contém as correções adequadas ao cadastro dinâmico. Porém ainda NÃO está escolhida como base final da instalação do usuário.

## Terceira DLL informada pelo usuário

A foto mais recente aponta a instalação aberta em `C:\Program Files\Leal Info Loja 001 - Homologacao\LealInfoPDV.dll`, com hash iniciado em `F2D26B92` e terminado em `E7E7B02C`.

Esse binário não corresponde a d18 nem 844. A DLL física ainda não foi recebida para comparação. Não foi confirmado se a foto é da casa ou da loja. Base instalada nas duas máquinas e binário distribuído atualmente em produção: PENDENTES.

Conforme a condição expressa do usuário, implementação sobre uma base escolhida e compilação ficam paradas até identificar a terceira DLL. Nenhuma publicação autorizada.

## Decisões de implementação a cumprir após destravar

- Sincronização comum passa à GLOBAL 10.471; APK 0.2.20 permanece byte a byte intacto.
- Antes de instanciar qualquer PET, detectar com evidência o PET antigo de sincronização; não ignorar indiscriminadamente PETs de personalização. A GLOBAL deve assumir um único host por instalação, inclusive diante de autostart anterior. Testar exclusão mútua entre processos, não apenas duas janelas.
- Preservar leitura do vínculo anterior, contexto DPAPI, código/ativação e caminhos existentes. Não fazer migração destrutiva do vínculo nem esquema de banco.
- Host independente do processo de interface, com autostart Windows e manutenção das consultas após fechar o PDV. Teste físico PENDENTE.
- Standard bloqueia; Plus/Pro liberam exclusivamente pela licença assinada. Preservar recusas dos aposentados 004/006/008.
- A GLOBAL cria o botão padrão e depois aplica a apresentação do PET do cliente. A interface de estilo não pode substituir ação, identidade ou decisão de licença. Exemplo de teste previsto: PET de teste altera somente as cores do botão; nenhuma alteração nos demais clientes. Ainda não implementado/testado.
- Não alterar 001/002/003/005/007. Piloto físico 009 antes de qualquer outro.

## Rollback planejado, ainda não ensaiado

1. Antes de instalar 10.471, preservar a pasta completa da versão realmente instalada, inclusive Extensions, manifests e executáveis auxiliares; registrar SHA256 e autostart. Não usar automaticamente d18 no lugar da terceira variante.
2. Preservar banco, licença e vínculo. Banco da loja exige cópia consistente validada antes de chegar a vez dela.
3. Para voltar: encerrar PDV e host de sincronização, restaurar o conjunto completo de binários da 10.470 daquela máquina e seu autostart, sem apagar AppData, banco, licença ou vínculo.
4. Reabrir a 10.470, conferir dados e vínculo; testar consulta e retomada. Não restaurar um banco antigo por cima de vendas novas.
5. Instalador original d18 preservado separadamente como referência completa; não é substituto automático do backup da terceira variante.

PENDENTES: terceira DLL; hashes identificados casa/loja; confirmação da produção; implementação integrada; build; assinatura/hash final da 10.471; instalação real 009; QR Wi-Fi/Internet; vínculo; 4G com PDV fechado; reinício; sobreposição visual; rollback físico.
