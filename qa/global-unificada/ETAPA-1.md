# GLOBAL unificada — etapa 1

A GLOBAL será o único núcleo distribuído. Todos os clientes, inclusive os da Hotmart, terão PETs direcionados pela mesma GLOBAL. A candidata é isolada. As versões publicadas e os PETs 001 a 005 ficam fora das mudanças desta etapa.

## Fontes para o encaixe

| Peça | Código de referência |
| --- | --- |
| E-mail e serial | `qa/email-license/prepare_email.py` e `qa/email-license/src/` no ref `6b350f12bfc564e69c0fcb84157a43f0f1337725`. Preservar as licenças existentes e testar os caminhos de ativação e renovação. |
| Company-sync | `qa/hotmart-phase2a/r5/CompanySync.cs` e seus pontos de chamada em `qa/hotmart-phase2a/r5/prepare.py` no ref `bf71477b4e3f2a37d08c4c568f0f24ea381d983c`. |
| Fade, pílula e regras Standard/Plus | Receitas `qa/universal-release/prepare.py` e `restore_company.py` no ref `6b350f12bfc564e69c0fcb84157a43f0f1337725`. Reaproveitar os trechos aprovados e manter os perfis existentes. Conferir o fade do R5 separadamente antes de selecionar o trecho final. |
| Aplicador e encaixes dos botões | `qa/organization/PetTransactionalUpdate.ps1` e `qa/hotmart-phase2b/dll-pilot/PetToolbar.cs` no piloto `1ffff749d0dd5b3322acc2137962d3b3d61bbe56`. O aplicador desta branch recebeu a mesma validação genérica homologada no 007. |
| Notificador original | `UpdateNotifierHost.cs` no ref `78c0d348d210f9c9b2672746e09bcddbf4ba4474` e o fluxo do piloto aprovado. Reaproveitar bandeirinha, aviso e clique. Adaptar a ponte para a identidade autorizada, sem carregar o Worker, a chave pública ou o recurso específico de QA na GLOBAL. |

A base aprovada da etapa 1 é o publicador Loja 10.469, `418f661d072658c82fde1876a5e90c9b4b04435b`. O workflow da Loja e o do PET DLL 007 usam o mesmo checkout inicial `98915ae5a9eb02825d77f74bb179e0ce27d65bd9`. A Loja é reconstruída com a migração de origem, o PET 001 e o patch da barra de backup. A Universal aplica uma composição própria, com remoção de recursos de clientes, licença por e-mail/serial, recursos por plano e, no piloto, a ponte de notificação e o canal de QA. A versão 10.469 é produzida pelas receitas, pois os arquivos de projeto brutos são de versões mais antigas.

A receita `prepare.py` fixa os checkouts utilizados pela reconstrução Loja, reaproveita a ativação e o primeiro acesso, importa os pontos de chamada do company-sync e os encaixes do piloto e adapta o worker embutido. No [run 48568720875](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48568720875), o Windows reconstruiu a Loja e compilou o núcleo com a ativação e-mail/serial, contrato de licença Hotmart, company-sync, fade dourado, pílula do Plus, regras por plano, encaixes dos botões e aplicador genérico. A composição mantém a bandeirinha herdada. A configuração já registra a URL de produção por cliente, com atualizações PET inativas. O binário nativo herdado ainda precisa da ponte de ofertas autenticadas. Falta fechar o provisionamento por licença em instalação limpa, a confiança na chave de produção e a prova do mesmo instalador em 001, 007 e perfil padrão. O run não empacotou o instalador nem testou ativação e abertura. Os clientes 003 e 005 entram como origens 10.468 a cobrir em etapas posteriores, sujeitas à verificação local em Sobre.

## Canal e aprovação de produção

O Worker dedicado **leal-pdv-pet-prod** é o destino planejado para `clients/<código>/pet/version.json`, separado do `hotmart37`. O manifesto v2 vincula cliente, licença, versão, contrato e SHA-256. O par de chaves PET de produção será provisionado em custódia protegida. Só a chave pública de produção entra na GLOBAL. A chave de QA permanece fora dela. A chave privada deve ser gerada no ambiente de custódia e disponibilizada exclusivamente à assinatura autorizada.

Cada publicação de PET de produção passa por um ambiente protegido no GitHub, com Adriano como revisor obrigatório e sem autoaprovação pelo disparador. Antes de liberar, a aprovação deve identificar cliente, versão, commit e hash do pacote. Assinatura e promoção ao canal ocorrem após esse aceite. A configuração precisa comprovar que um fluxo sem aprovação não consegue publicar.

## Etapa 3 — saída do R5 e encerramento

1. Inventariar as variantes em uso do R5 10.469, incluindo 006, 007 e compradores reais. Verificar o feed, o notificador e o aplicador que cada uma já usa. Preparar um caminho pelo atualizador existente para a GLOBAL com versão maior que 10.469. Se alguma variante exigir um intermediário, ele também deverá chegar pela bandeirinha e ser homologado antes da troca.
2. Testar a migração e a volta a partir de instalações representativas. Manter a identidade, a licença, o banco, as configurações e o PET de cada cliente. Conferir a reabertura e a consulta ao canal novo antes de trocar o botão Baixar da Hotmart.
3. Após migrar ou reconciliar todas as instalações R5 identificadas e cumprir a janela de rollback aprovada, desativar os workflows de build, deploy e publicação exclusivos da Universal e do QA 007. Arquivar os SHAs e evidências, retirar os downloads ativos e desativar os ramos exclusivos da linha aposentada. Preservar o histórico e conferir que os feeds e workflows da GLOBAL e dos PETs ativos seguem disponíveis.

### Limpeza do QA na loja após o encerramento

1. Na instalação real, conferir o caminho do EXE, a versão da GLOBAL, a licença e o PET. Fechar somente o PDV de QA e sair da bandeirinha cujo processo aponta para o QA.
2. Em Aplicativos instalados, selecionar exclusivamente **LEAL INFO PDV PET DLL QA**, conferindo que o caminho é `%ProgramFiles%\LEAL INFO PDV PET DLL QA`. Usar a desinstalação específica desse pacote.
3. No usuário Windows que executava o piloto, conferir a entrada em `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`. Remover somente o valor com prefixo `LealInfoPDV.Notificador.PET.DLL.QA.` cujo comando aponta para `%LOCALAPPDATA%\LealInfoPDV-PetDllQA\Notificador`. Se houver um registro legado, verificar o arquivo de configuração e o caminho exato do EXE de QA antes de remover o valor específico.
4. Guardar as evidências necessárias e remover apenas a pasta residual do notificador de QA indicada acima. Se houver tarefa de recuperação PET, identificar pelo caminho do aplicador e remover apenas a que aponta para a pasta do QA, com a transação já encerrada. Reabrir a instalação real e conferir sua bandeirinha, licença, dados e PET.

Ordem de liberação prevista: 007, 006, Loja 001, demais clientes ativos um por vez, Gelamaq 002 no fim em etapa própria do modelo 34.
