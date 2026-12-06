# Serviço candidato de entrega — projeto 37

Implementação preparada, **não implantada**. Nenhuma compra ou mensagem real foi feita nos testes.

## Componentes implementados

- `service.mjs`: HTTP `POST /hotmart`, JSON limitado a 64 KiB, validação Hottok antes de processar dados, sem retornar ou registrar dados privados. `/healthz` informa se está pronto. `POST /internal/drain` exige segredo distinto e processa uma entrega pendente por chamada.
- `firestore-store.mjs`: transação real no Firebase Admin SDK; compartilha o contador existente `system/clientCounter`, reserva um cliente NOVO, cria licença, ativação e outbox atomicamente. Não reutiliza nem atualiza cadastros existentes. Repetição de webhook conserva o mesmo cliente, serial e licença.
- `gmail-sender.mjs`: API oficial Gmail com OAuth, remetente fixo `lealinfopdvnovo@gmail.com`, e-mail multipart com texto e HTML e botão de download. A autorização precisa do escopo `gmail.send`, sem acesso de leitura da caixa.
- `protected-signer.mjs`: compatibilidade com a cifra AES-GCM/PBKDF2 já usada pelo painel. Desbloqueia em memória e verifica correspondência à chave pública ORIGINAL do PDV. Não gera chave nova de produção.
- `main.mjs`, `Dockerfile`, manifesto Cloud Run candidato: arranque protegido no projeto existente `novo-91da7436`; dependências fixadas em package-lock. Não existe workflow de implantação.

## Estado de envio e falhas

Gmail não fornece chave de idempotência. Não se declara envio exatamente uma vez: a política é **no máximo uma tentativa automática em caso de resultado ambíguo**. Antes de enviar, a transação persistente muda para `dispatching` com lease. Timeout, resposta incerta ou crash colocam a entrega em `delivery_uncertain`, que não é reenviada automaticamente. Exige conferência manual antes de qualquer reenvio. Falha comprovada de autorização ou rejeição anterior ao envio pode voltar à fila. Um agendamento protegido para `/internal/drain` ainda precisa ser configurado.

## Testes executados

- 30 testes locais de núcleo, HTTP real em localhost, composição MIME, protocolo OAuth/API simulado e descriptografia compatível com o navegador. Gmail foi substituído por transporte de teste; zero mensagens reais.
- 2 testes com o emulador REAL do Firestore: concorrência de 10 webhooks da mesma compra, transação atômica de cliente/licença/ativação, preservação dos cadastros existentes e arquivados, retomada por outro adaptador e quarentena após lease expirado. Projeto de teste obrigatório `demo-leal-hotmart37`, apenas localhost; nenhum acesso ao projeto real.
- 1 teste do processo real de arranque: sobe sem credenciais, responde healthz como não pronto e recusa compra até o instalador validado.
- Compatibilidade da assinatura JavaScript com classes reais do PDV em Windows já validada na execução 47596660356. Alterações posteriores do serviço não modificam o envelope nem as fontes operacionais do PDV.

## Pendências indispensáveis para implantação

1. **Setup:** homologar a obtenção automática do PET correto (etapa 2) e depois o instalador definitivo (etapa 3), respeitando a autorização separada exigida pelo proprietário. `offer.json` permanece `releaseValidated=false`, sem URL de download. Não há variável de ambiente que contorne esse bloqueio. Não usar setup antigo por hardware.
2. **Acesso protegido:** criar identidade de serviço restrita, configurar segredos do Hottok, senha secreta de assinatura e OAuth Gmail por tela protegida; nunca colocar valores no chat, Git ou artifacts. Isso autoriza um serviço a emitir licenças e enviar e-mails sem o navegador aberto e requer autorização específica antes de concessão.
3. **Infraestrutura/custos:** conferir recursos e faturamento existentes antes de criar Cloud Run, Secret Manager ou Scheduler. Não habilitar cobrança, APIs pagas ou planos por conta própria. `cloud-run.candidate.yaml` é proposta, com imagem ainda não definida; não prova serviço publicado.
4. **Validação final:** implantar primeiro fechado, testar Hottok, envio real somente ao proprietário com sua autorização, download e ativação em Windows, compra de teste oficial, repetição e falhas. Só então conectar o webhook do produto e liberar vendas. Submissão Hotmart aceita acordo e exige confirmação no ato.

## Fontes oficiais consultadas

- https://developers.hotmart.com/docs/pt-BR/2.0.0/webhook/purchase-webhook/
- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send
- https://developers.google.com/workspace/gmail/api/guides/sending

GLOBAL, PETs, Loja 10.468, licenças reais, feeds e produção foram preservados.
