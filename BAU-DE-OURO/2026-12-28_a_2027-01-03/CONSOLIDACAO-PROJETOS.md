# Consolidação LEAL INFO — 28/12/2026 a 03/01/2027

Levantamento aberto em 28/12. Foram consultados os registros do Baú, os resultados e etapas do GitHub Actions e os trechos de conversas disponíveis. Relatos físicos, testes automatizados, entrega privada e publicação comercial têm evidências próprias. [Semana anterior](../2026-12-21_a_2026-12-27/README.md)

## PDV e GLOBAL/PET

- **Pedido.** Preservar o R4 comercial e a GLOBAL. No PET 018, o proprietário pediu correções de encerramento, atualização pela bandeirinha e revisão do limite de tamanho com inventário dos pacotes reais, contrato único, diff isolado e prova de não regressão antes do próximo aceite.
- **Ação feita.** O histórico de 26 e 27/12 registra assinaturas restritas ao PET 018, operação autorizada de catálogo com leitura de confirmação e preservação do ativo anterior, e envelope 1.8 depositado em rascunho privado. Um diff do Bloqueio 7 foi encontrado entre os arquivos do projeto. Seu conteúdo registra alterações de código em disco e validação de extensão. A existência do diff não comprova a matriz de tamanhos, os testes completos ou o aceite. [Diário de 26/12](../2026-12-21_a_2026-12-27/2026-12-26/README.md) · [Diário de 27/12](../2026-12-21_a_2026-12-27/2026-12-27/README.md) · [Execução 52202160967](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/52202160967) · [Execução 52203563455](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/52203563455)
- **Teste.** O candidato privado passou em bancada de ciclo de requisição com sessão expirada, renovação e tentativas limitadas. A instalação física no PC de homologação requer confirmação separada. [Execução 52212155289](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/52212155289)
- **Publicação e pendências.** O candidato R4/474 Windows 10.474.0.34 e Android 0.474.20 foi entregue em escopo privado com manifesto verificado. O Windows foi entregue sem Authenticode nessa rodada. A validação física do candidato, a prova comercial do push e o transbordo individual 015/017 seguem sem aceite registrado nas fontes consultadas. [Registro da entrega privada](../2026-12-26-COMERCIAL474-P03-WEBHOOK-RELAY.md)

## LIA

- **Continuidade.** A diretriz anterior mantém o fade comum para Plus e Pro e reserva a abertura com LIA ao PET particular do proprietário. A consulta não trouxe mudança, teste ou publicação nova da LIA no período. [Registro anterior](../2026-12-21_a_2026-12-27/CONSOLIDACAO-PROJETOS.md#lia)

## Vidraçaria e Angra Vidros

- **Pedido e planejamento.** O transbordo prevê primeiro a loja 015, depois Angra Vidros, com preservação do banco e da identidade e migração individual. O 017 segue como reserva administrativa registrada. As fontes disponíveis não confirmam execução da migração ou nova homologação da Vidraçaria. [Registro anterior](../2026-12-21_a_2026-12-27/CONSOLIDACAO-PROJETOS.md#vidraçaria-e-angra-vidros)

## Cozinha

- **Pedido e ação documental.** A ideia 12 descreve o aplicativo do garçom com abertura de mesa, QR para consulta do cliente e integração com preparo e conta. O escopo P03 também prevê direito de acesso para Cozinha e Motoboy. [Ideia 12](../IDEIAS-DO-PDV/12-APP-GARCOM-PEDIDOS-QR-MESA.md) · [Registro P03](../2026-12-26-COMERCIAL474-P03-WEBHOOK-RELAY.md)
- **Teste e pendências.** O registro privado de 26/12 confirma uma consulta autorizada de direito P03 no relay. A operação de atendimento por mesa e a liberação comercial da assinatura seguem sem homologação nova nas fontes.

## Aplicativos

- **Ação e teste.** Em 23/12 o proprietário encerrou a etapa 06 com escolha manual de logotipo e licenças de QA renovadas, preservando as provas anteriores. Em 25/12, o par Windows 10.474.0.32 e APK 0.474.18 concluiu a prova física de notificação com confirmação do proprietário e ACK HTTP 200. Os logs aceitam tanto a hipótese de exibição pelo callback FCM quanto a de recuperação por consulta do APK. [Etapa 06](../2026-12-21_a_2026-12-27/2026-12-23/QA474-ETAPA06-MARCA-MANUAL/FECHAMENTO.md) · [Notificação física](../2026-12-21_a_2026-12-27/2026-12-25/QA-474-HOMOLOGACAO-FINAL-WINDOWS-032-APK-018.md)
- **Entrega e pendência.** Android 0.474.20 compôs a entrega privada de 26/12 e teve a assinatura original conferida no build. A demonstração Minha Loja na Tela foi descrita como aprovada no Android e separada do PDV. Agenda da Fabiana e Speed Food seguem com os registros anteriores, sem nova publicação comprovada. [Execução 51976392536](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51976392536) · [Entrega privada](../2026-12-26-COMERCIAL474-P03-WEBHOOK-RELAY.md) · [Histórico anterior](../2026-12-21_a_2026-12-27/CONSOLIDACAO-PROJETOS.md#aplicativos)

## ALERTA e Cloudflare

- **Teste e encerramento.** A janela final do alerta em QA 474 foi fechada e a limpeza verificada. Em 26/12, o registro do ambiente comercial privado documenta implantação dos Workers dedicados de relay e FCM, com a contratação P03 bloqueada. O teste físico de alerta comercial segue pendente. [Encerramento de QA](../2026-12-21_a_2026-12-27/2026-12-25/QA-474-HOMOLOGACAO-FINAL-WINDOWS-032-APK-018.md) · [Relay e FCM privados](../2026-12-26-COMERCIAL474-P03-WEBHOOK-RELAY.md)
- **Continuidade.** O repositório próprio LEAL INFO ALERTA não apresentou novo commit ou execução no recorte consultado. [Repositório ALERTA](https://github.com/lealinfopdvnovo/leal-info-alerta)

## Hotmart

- **Ação e teste.** Compra, recebimento de e-mail e emissão de licença foram simulados em 22/12 com dados fictícios. Em 26/12, oito provas isoladas do P03 passaram. O webhook dedicado foi cadastrado. O postback de teste genérico recebeu 403 e a cobrança real permaneceu bloqueada. [Etapa 03](../2026-12-21_a_2026-12-27/2026-12-22/README.md) · [Execução 51962826064](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51962826064) · [Registro P03](../2026-12-26-COMERCIAL474-P03-WEBHOOK-RELAY.md)
- **Pendências.** Aceite comercial, teste físico de alerta e verificação do ciclo completo de contratação P03. A divergência de preço relatada anteriormente para a página do produto e o checkout continua sem novo comprovante de correção.

## iFood

- **Continuidade.** A consulta não localizou nova aprovação, teste ou publicação do iFood. A última trilha disponível mantém em aberto retorno do suporte e evidência completa da separação, com polling e ACK nos registros do projeto. [Logs iFood](../LOGS-IFOOD.md) · [Inventário de vídeos](../VIDEOS-HOMOLOGACAO-IFOOD/README.md)
