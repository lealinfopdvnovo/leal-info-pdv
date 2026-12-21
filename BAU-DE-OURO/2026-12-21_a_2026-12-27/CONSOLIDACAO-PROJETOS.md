# Consolidação LEAL INFO — 21 a 27/12/2026

Levantamento em 21/12. Fontes disponíveis incluem os READMEs do Baú, registros técnicos, metadados e logs do Actions e trechos de conversa. Os acontecimentos de 14 a 20/12 estão nos respectivos diários. [Semana de 14 a 20/12](../2026-12-14_a_2026-12-20/README.md)

## PDV e GLOBAL/PET

- **Pedido e decisão.** Preservar o instalador comercial R4, recuperar o fluxo da bandeirinha e entregar personalizações individuais pelo PET. Mudanças na GLOBAL exigem autorização específica do proprietário após análise de impacto e prévia quando aplicável. A referência comum da geração 474 é a GLOBAL 10.474. [Marco da geração 474](../GERACAO-474-MARCO-ZERO-20261218.md)
- **Teste e publicação.** O PET 009 1.20 passou pelo carregador original em Windows de teste e foi publicado apenas para o 009. O proprietário confirmou fisicamente o PET 015 1.4 e o fade na loja com a GLOBAL 10.474, no transporte anterior. A publicação 015 foi exclusiva. O ambiente novo 474 seguiu em homologação isolada. [Prova 009](../2026-12-14/APK-GLOBAL-PETS/PET-1.20-CAUSA-REPARO-E-TESTES.md) · [Execução 50310326909](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50310326909)
- **Pendências.** Acompanhamento físico do 009 e validação da entrega dos binários reais pela infraestrutura 474, incluindo arquivo comercial acima do limite atual de 32 MiB. A prova segmentada maior foi local e usou dados sintéticos. [Etapa 01](https://github.com/lealinfopdvnovo/leal-info-pdv/blob/qa/geracao-474-marco-zero/qa/geracao-474/ETAPA-01-OPERACAO-PERMANENTE.md) · [Etapa 02](https://github.com/lealinfopdvnovo/leal-info-pdv/blob/qa/geracao-474-etapa-02/qa/geracao-474/etapa-02/README.md)

## LIA

- **Decisão.** Standard mantém sua abertura. Plus e Pro comuns seguem a abertura com fade do Standard. A LIA de abertura fica no PET particular autorizado pelo proprietário.
- **Teste e publicação relacionados.** A validação Windows e o aceite físico de 18/12 cobrem a abertura e o fade do PET 015 1.4. As fontes consultadas não registram nova implantação própria da LIA na semana. [Marco 474 e evidência 015](../GERACAO-474-MARCO-ZERO-20261218.md) · [Execução 50309084284](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50309084284)

## Vidraçaria e Angra Vidros

- **Pedido.** Preservar dados, personalizações e vínculo do cliente legado durante eventual migração.
- **Ação documental.** O código 017 foi reservado administrativamente para Angra Vidros na geração 474. O registro exige conferir disponibilidade e vínculo antes de emissão. Emissão, migração e homologação de Vidraçaria no 017 seguem sem confirmação. [Reservas da geração 474](https://github.com/lealinfopdvnovo/leal-info-pdv/blob/qa/geracao-474-marco-zero/qa/geracao-474/RESERVAS.md)

## Cozinha

- **Pedido.** O planejamento Leal Único prevê assinatura para Plus e Pro com regularização pelo APK. Na proposta, suspensão afeta exclusivamente Cozinha, Motoboy e recursos do APK, preservando vendas, caixa, fechamento, licença e dados do PDV.
- **Ação e pendências.** Decisão arquivada em 19/12. Preço, política de atraso, modo offline, tratamento de pedidos em andamento e homologação ainda dependem de definição. As fontes não apontam publicação dessa cobrança ou mudança operacional no módulo. [Prioridade Leal Único](../2026-12-14_a_2026-12-20/2026-12-19/PRIORIDADE-ASSINATURA-LEAL-UNICO-PLUS-PRO.md)

## Aplicativos

- **Ação e teste.** APK 0.2.24 com abertura dourada foi arquivado como referência aprovada em 15/12. Variantes 0.2.25 e 0.2.26 registraram testes de biometria em QA. Em 21/12, o FCM aceitou o envio do alerta de fechamento e o proprietário relatou o recebimento na tela bloqueada. [Referência APK](../2026-12-15/PDV-E-APK-DEFINITIVOS/README.md) · [Execução 49893776316](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/49893776316) · [Execução 49902725761](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/49902725761) · [Registro de 21/12](./2026-12-21/README.md)
- **Entrega e pendências.** O teste de alerta usou a geração 474 em janela restrita. Permanecem pendentes a validação integral e os binários finais assinados. Para Agenda da Fabiana, Speed Food e app Angra, a consulta não trouxe teste ou publicação nova. [Etapa 02](https://github.com/lealinfopdvnovo/leal-info-pdv/blob/qa/geracao-474-etapa-02/qa/geracao-474/etapa-02/README.md) · [Histórico dos aplicativos](../2026-12-14_a_2026-12-20/CONSOLIDACAO-PROJETOS.md#aplicativos)

## ALERTA e Cloudflare

- **Implantação e teste.** O Worker dedicado 474 foi implantado fechado em 20/12. A prova temporal autenticada do gateway confirmou 11 verificações externas com dados fictícios e preservou o isolamento entre empresas e canais. Outra janela confirmou dez operações reais do fluxo de fechamento com Firestore. O encerramento posterior do FCM restaurou o Worker fechado e removeu a credencial usada na recuperação. [Etapa 01](https://github.com/lealinfopdvnovo/leal-info-pdv/blob/qa/geracao-474-marco-zero/qa/geracao-474/ETAPA-01-OPERACAO-PERMANENTE.md) · [Prova Firestore](https://github.com/lealinfopdvnovo/leal-info-pdv/blob/qa/geracao-474-etapa-02/qa/geracao-474/etapa-02/PROVA-REAL-FIRESTORE-2026-12-20.md) · [Execução 50727935000](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/50727935000)
- **Pendências.** O aplicativo LEAL INFO ALERTA tem histórico próprio. A consulta ao repositório dele não trouxe novo commit ou execução no recorte. A notificação acima pertence ao piloto 474. [Repositório ALERTA](https://github.com/lealinfopdvnovo/leal-info-alerta)

## Hotmart

- **Pedido.** Adriano relatou divergência entre o preço exibido na página do produto e no checkout e pediu correção em 15/12.
- **Publicação e pendências.** O GitHub registra a release do R4 10.471. As fontes consultadas não confirmam correção do preço na Hotmart nem mudança do comercial para a geração 474. A assinatura Leal Único permanece decisão de planejamento. [Release R4](https://github.com/lealinfopdvnovo/leal-info-pdv/releases/tag/pdv-10.471-r4-standart-gold-20261215) · [Planejamento Leal Único](../2026-12-14_a_2026-12-20/2026-12-19/PRIORIDADE-ASSINATURA-LEAL-UNICO-PLUS-PRO.md)

## iFood

- **Continuidade.** O histórico de homologação inclui separação, alteração parcial, indisponibilidade e reativação assíncrona. A consulta da rodada não encontrou nova aprovação, mudança operacional ou validação final. O retorno do suporte e as evidências completas de polling, ACK e separação permanecem sem atualização confirmada. [Logs iFood](../LOGS-IFOOD.md) · [Inventário dos vídeos](../VIDEOS-HOMOLOGACAO-IFOOD/README.md)
