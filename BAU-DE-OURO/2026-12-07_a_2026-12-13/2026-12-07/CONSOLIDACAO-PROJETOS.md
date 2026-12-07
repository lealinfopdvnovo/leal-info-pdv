# Consolidação acessível — 07/12/2026

## Fontes e critério
Conversa disponibilizada nesta tarefa, índice e registros existentes da branch bau-de-ouro, consolidação de 30/11, registro Agenda da Fabiana 1.9.10 de 06/12 e checkpoints da branch qa/licenca-email-serial-37-20261205 consultados nesta execução. Não abrange chats, vídeos ou arquivos inacessíveis. Datas de mensagens antigas não foram inferidas; histórico anterior não foi transferido artificialmente para esta semana.

Fontes:
- [Consolidação anterior](../../2026-11-30_a_2026-12-06/2026-11-30/CONSOLIDACAO-PROJETOS.md).
- [Agenda 1.9.10](../../2026-11-30_a_2026-12-06/2026-12-06/AGENDA-FABIANA-1910-NITIDEZ.md).
- [Checkpoint Hotmart](https://github.com/lealinfopdvnovo/leal-info-pdv/blob/qa/licenca-email-serial-37-20261205/qa/hotmart-automation/CHECKPOINT-CONCLUSAO.md).
- [Implantação Cloudflare](https://github.com/lealinfopdvnovo/leal-info-pdv/blob/qa/licenca-email-serial-37-20261205/qa/hotmart-automation/cloudflare/IMPLANTACAO.md).

## PDV / instalador universal / Hotmart
- **Pedido:** entrega comercial completa por R$ 300, pagamento único, ativação vitalícia por e-mail e serial, novo cadastro ou recuperação de backup; preservar Loja 10.468 e dados. Proprietário exige validação integral.
- **Ação feita:** R3 gerado anteriormente; recuperação do cadastro da empresa corrigida. Proprietário relatou teste satisfatório (“redondinho”). Instalador e guia enviados à Hotmart, conforme histórico acessível. Novo endereço permanente do mesmo binário aprovado registrado no checkpoint.
- **Teste:** execuções [47679960461](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47679960461) e [47795408157](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47795408157) documentam Windows e verificação do download/hashes, respectivamente. Aprovação do proprietário é relato físico, distinta dos testes automatizados.
- **Publicação:** [distribuição R3](https://github.com/lealinfopdvnovo/leal-info-pdv/releases/tag/hotmart-universal-r3), marcada prerelease e sem substituir latest segundo checkpoint. Não equivale a Hotmart liberada.
- **Pendências:** identidade dedicada, segredos protegidos, OAuth de envio Gmail, fila, webhook e compra oficial de teste ponta a ponta. Hotmart permanece rascunho; e-mail automático e vendas não declarados funcionando. Validar CPU do fluxo completo no plano gratuito.
- **Limite:** autorização não substitui credenciais. Nunca registrar códigos de confirmação, senha secreta, tokens ou dados de compradores neste acervo.

## GLOBAL / PET
- **Pedido/regra:** GLOBAL comum e PET do cliente separados, versões próprias; atualização GLOBAL não sobrescreve personalizações. Universal comercial não depende de migrar PET Casa/Loja/Angra.
- **Ação histórica:** configuração de licença por e-mail/serial e recuperação de backup universal constam no histórico. Não é comprovação de conclusão de todos os transbordos.
- **Teste/publicação novos:** nenhum operacional nesta organização. Preservar 10.468; não atribuir nova versão à Loja por inferência.
- **Pendências:** transbordos de Casa, Loja e Gelamaq exigem comprovação específica. Angra foi relatado como concluído; Genilson é teste descontinuado, sem afirmar remoção do Git.

## LIA
- **Pedido/estado anterior:** manter decisões arquivadas; retomada exige escopo próprio.
- **Ação, teste, publicação:** nenhuma novidade comprovada nas fontes consultadas.
- **Pendência:** não confundir ideias ou pacotes de análise com implantação.

## Vidraçaria / ANGRA VIDROS
- **Pedido:** preservar etapas e personalizações, vínculo proprietário/funcionário e comunicação app–PDV no 37.
- **Ação/teste históricos:** Angra foi o transbordo confirmado pelo proprietário; problemas de vínculo e referência funcional do ambiente 34 permanecem documentados.
- **Publicação nova:** nenhuma verificada nesta execução.
- **Pendências:** comprovar integração atual e sincronização sem inferir homologação dos demais clientes.

## Cozinha
- **Pedido:** preservar Cozinha Premium, mesas, estados e pagamentos parciais.
- **Ação/teste/publicação:** nenhuma mudança nova comprovada nas fontes acessíveis.
- **Pendência:** comprovar ausência de regressões em migrações; não reimplementar funções aprovadas nesta tarefa documental.

## Aplicativos
- **Pedido:** Salão MJ renomeado Agenda da Fabiana, sem slogan, abertura dourada legível; futura organização dos APKs um por vez, com testes, foi adiada.
- **Ação feita anterior:** 1.9.10 corrigiu alpha herdado da moldura (255 no texto), mantendo package, assinatura e armazenamento conforme registro de 06/12.
- **Teste:** compilação, assinatura, alinhamento e inspeção do DEX registrados; não transformar prévia em teste físico. A conversa contém aprovação geral e retomada da Hotmart, sem novo relatório técnico de renderização no celular.
- **Publicação/entrega:** APK 1.9.10 entregue anteriormente; fonte privada mantida no local já documentado. Nenhum APK ou chave de assinatura copiado ao Git nesta organização.
- **Pendências:** confirmação visual específica conforme registro anterior; inventário/migração futura dos APKs não executados aqui. Criação do repositório privado Apps Clientes continua pedido histórico cuja conclusão não foi verificada nesta rodada.

## ALERTA / Cloudflare / Speed Food
- **Pedido:** manter serviços existentes e validar cada integração separadamente.
- **Ação feita Hotmart:** Worker separado leal-pdv-hotmart37 criado após autorização; código publicado e identificação do projeto 37 persistida. Worker preexistente shiny-term-2751 preservado conforme checkpoint.
- **Teste:** navegador mostrou healthz com ready=false/configured=false. [47728965505](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47728965505) registra runtime e REST/emulador; concorrência não gerou duplicidade. Executor HTTP recebeu 403/1010: não representa compra real da Hotmart aprovada.
- **Publicação:** Worker publicado com emissão bloqueada; não confundir com ALERTA ou entrega comercial concluída.
- **Pendências:** [47794545586](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47794545586) documenta Gmail/IAM desativados e falta de permissões administrativas no acesso atual. Console Google e interface alternativa retornaram 403. Autenticação Firebase não comprova acesso administrativo Google Cloud.
- **ALERTA/Speed Food:** aprovação histórica de um teste do ALERTA não homologa todos os apps no 37. Entrega específica na Loja e Speed Food exigem evidências próprias; nenhuma nova nesta organização.

## iFood
- **Pedido histórico:** refazer evidências conforme checklist, três produtos diferentes com três unidades cada; alterar parcialmente um, remover outro por indisponibilidade e separar integralmente o terceiro.
- **Ação/teste histórico:** suporte reconheceu POST de reativação com active=true/reset=false e retorno 202; processamento assíncrono não comprova item ativo. Captura “Ruptura na separação” foi encaminhada segundo proprietário.
- **Publicação/homologação:** nenhuma aprovação final nova comprovada.
- **Pendências:** resposta do suporte, status atual dos produtos e evidências de criação pela loja, polling/ACK, virtual-bag e Picking com PATCH/DELETE/endSeparation, logs e horários correspondentes. Não misturar vídeos antigos com lote novo nem excluir acervo nesta tarefa.

## Validação desta organização
Somente Markdown em BAU-DE-OURO, sete READMEs diários, README semanal e atualização aditiva do índice. Nenhum teste funcional executado nesta rodada documental, nenhum código operacional, feed, banco, licença ou produção alterado. Os testes citados são históricos e têm fontes identificadas.
