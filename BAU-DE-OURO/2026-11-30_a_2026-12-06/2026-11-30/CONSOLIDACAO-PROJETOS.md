# Consolidação — 30/11/2026

## Fontes e limites
Árvore e índice da branch bau-de-ouro consultados em 30/11, consolidação de 23/11 lida integralmente e trechos de conversas disponibilizados no contexto. Não é transcrição integral de todos os chats. Relatos abaixo não constituem testes novos. Registros anteriores preservados. Nenhum segredo ou dado de consumidor foi copiado.

[Consolidação anterior](../../2026-11-23_a_2026-11-29/2026-11-23/CONSOLIDACAO-PROJETOS.md).

## PDV / GLOBAL e PET
- **Pedido:** concluir transbordo da Loja no ambiente 37; preservar versão 10.468, barra de backup, PET Loja v1.3, licença, dados, identidade, Cozinha e Vidraçaria. Reservar próxima versão apenas após verificar disponibilidade; 10.469 era proposta condicional.
- **Ação relatada:** histórico informa 10.468 publicada e autorização de continuidade referenciada ao commit b9b7310. Houve correção relatada de downloads/404, seguida de “Funcionou”.
- **Teste:** confirmação do usuário refere-se ao PDV; ele corrigiu expressamente que não confirmava Speed Food e Alerta. Não há nesta rodada prova de conclusão total do transbordo nem verificação independente de versão instalada.
- **Publicação:** nenhuma publicação operacional realizada nesta organização; publicação histórica relatada não equivale a ciclo completo comprovado.
- **Pendências:** validar atualização das origens atendidas, inclusive 10.467/10.468 quando aplicável; inicialização e rollback; fluxo chave → atualização → Novo cadastro ou Recuperar backup, sem obrigar cadastro novo; instalador universal limpo que resolva canal correto. Não afirmar estes itens concluídos apenas porque foram solicitados.
- **Regra:** GLOBAL comum e PET exclusivo permanecem separados. Casa e Gelamaq exigem comprovação própria de transbordo. Genilson é teste descontinuado; remoção não comprovada.

## Vidraçaria / ANGRA VIDROS
- **Pedido:** preservar etapas 1–4 e personalizações QA; integração e matrícula/senha sincronizadas entre PDV e app.
- **Ação/teste relatados:** ANGRA é o transbordo previamente confirmado pelo proprietário. Ambiente 34 foi referência funcional; 37 teve problemas de vínculo, desvínculo, código e DNS.
- **Publicação:** nenhuma nova nesta rodada.
- **Pendências:** confirmar fluxo proprietário/funcionário e sincronização no estado atual. Após transferir tudo ao 37, proprietário prefere manter 34 aposentado como histórico, sem apagá-lo. Não desativar antes de concluir dependências.

## Cozinha
- **Pedido:** preservar Cozinha Premium no transbordo, com mesas, estados, importação de produtos e pagamentos parciais.
- **Ação:** nenhuma mudança específica nova comprovada no histórico consultado.
- **Teste/publicação:** nenhum novo executado nesta rodada.
- **Pendência:** comprovar ausência de regressões na migração, sem reimplementar funcionalidades aprovadas.

## LIA
- **Pedido/estado:** manter decisões de remoção e preservação da animação/botão arquivado; análise externa anterior não autoriza restauração.
- **Ação/teste/publicação:** nenhum fato novo comprovado nesta rodada.
- **Pendência:** qualquer retomada depende de escopo próprio; não tratar pacotes de análise como implantação.

## Aplicativos / LEAL INFO Apps Clientes
- **Pedido de 27/11:** criar repositório PRIVATE leal-info-apps-clientes independente do PDV e copiar planejamento de projetos/leal-info-apps-clientes/PLANEJAMENTO.md. Documentar Android personalizável: um celular com SQLite; dois com Firebase/Firestore, online/offline, administrador/operador, backup diário, custos e permissões; possível integração autenticada futura com PDV, Speed Food, Angra e Alerta.
- **Ação:** autorização consta no trecho acessível; criação/cópia do novo repositório não foi verificada nesta organização e não é declarada feita.
- **Teste/publicação:** nenhuma implementação ou publicação autorizada por esse pedido de planejamento.
- **Pendências:** comprovar existência privada e fidelidade do planejamento em tarefa própria; manter Salão MJ independente e preservar integrações dos demais aplicativos.
- **Planos futuros:** loja virtual Plus e marketplaces Pro continuam propostas, sem declaração de implementação.

## ALERTA / Cloudflare / Speed Food
- **Pedido:** auditar e migrar dependências ao 37 preservando histórico do 34; replicar teste de alerta que chegou na Casa para Loja.
- **Ação/teste:** aprovação histórica da parte do ALERTA em 17/11 permanece preservada. Não equivale a homologação de todos os aplicativos no 37; a confirmação posterior foi limitada pelo usuário ao PDV.
- **Publicação:** nenhum Worker, D1, FCM, Firebase, DNS ou APK alterado nesta rodada.
- **Pendências:** comprovar entrega específica na Loja e Speed Food no dispositivo Motorola G56, com evidências próprias; não encerrar toda Etapa 5B pelo teste isolado.

## iFood
- **Pedido recente:** retomar etapa 1 com vídeos e datas compatíveis; usuário pediu retirar vídeos/fotos antigos para não confundir evidências e links para acompanhar correções.
- **Ação:** este registro documenta o pedido; nenhum vídeo ou foto foi excluído, conforme a regra desta organização de preservar o acervo. O pedido de limpeza não comprova execução.
- **Teste:** evidências históricas #9933 e relatórios anteriores permanecem arquivados. “Logs estabilizados” em 27/11 é relato de suporte disponível no contexto, não homologação final.
- **Publicação:** nenhuma integração em produção nem envio de evidências ao iFood realizado nesta rodada.
- **Pendências:** verificar comunicação real e eventos, items.unavailable e situação dos logs no ambiente de teste; produzir evidências atuais coerentes com data/hora; registrar resposta oficial. Não declarar aprovação final sem retorno comprovado.
- **Acervo:** materiais antigos devem permanecer identificados como históricos; definir lote válido para envio sem misturá-los.

## Ação documental de 30/11
Estrutura semanal, sete READMEs diários, consolidação e índice geral preparados em commit [skip ci]. Teste desta entrega limitado à integridade documental e ao escopo do diff; sem compilação, teste funcional ou publicação operacional.
