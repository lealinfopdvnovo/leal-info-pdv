# Hotmart — serviço candidato de entrega implementado (projeto 37)

## Pedido e decisão comercial
Continuar a entrega automática após compra: emitir licença por e-mail/serial e enviar mensagem com botão de download. O proprietário confirmou Standard vitalício por R$ 300,00, um computador e rede conforme o PDV já configurado. A configuração técnica de rede foi preservada; não alterar esse contrato para equiparar o número técnico de slots ao número comercial.

## Ações feitas
Implementados no ramo `qa/licenca-email-serial-37-20261205`, pasta `qa/hotmart-automation`:
- Endpoint HTTP autenticado com Hottok, limite de corpo e respostas sem dados privados.
- Adaptador transacional Firestore, com contador compartilhado do painel, novo cliente, histórico, ativação e fila atômicos. Não atualiza clientes já cadastrados.
- Assinatura RSA-PSS com a chave original, desbloqueada em memória a partir do formato cifrado existente. Não foi lida nem extraída a chave real.
- Adaptador Gmail OAuth com texto/HTML e botão de download, remetente já definido pelo proprietário. Transporte real ainda sem autorização/configuração.
- Fila persistente com lease e quarentena para resultado de envio incerto, sem repetir automaticamente uma possível mensagem já enviada.
- Arranque protegido, Dockerfile e manifesto Cloud Run apenas candidato, sem execução de implantação.

Commits de implementação: b19fe0b589d2a937dd19d24aa87ebfad38846f30 e 7de897ef00bb876e183536ad5e00188bb2c2f0a1. Configuração da oferta e compatibilidade Windows: ec06a27c6435bb5e6d21ac080498a53fcbd1a8bc.

## Testes comprovados
- 30 testes locais de núcleo, HTTP real em localhost, MIME, transporte OAuth/Gmail simulado, descriptografia AES-GCM/PBKDF2 e correspondência de chave RSA.
- 2 testes locais em emulador real Firestore: 10 webhooks concorrentes geram uma licença, dados e clientes arquivados preservados, transação atômica, fila durável e quarentena após crash.
- 1 teste local do processo real de arranque, sem credenciais: saúde não pronta e compra recusada enquanto o instalador não está validado.
- Execução GitHub 47597820029: contratos, emulador Firestore e compatibilidade com classes reais de licença no Windows aprovados.
- Execução final GitHub 47597924314: https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47597924314 . SUCCESS: 30 testes de núcleo/HTTP, arranque real, 2 testes Firestore e compatibilidade Windows aprovados.

Os testes usam somente compradores/segredos/chaves sintéticos. Teste do Gmail usou transporte simulado; não comprova envio ou recebimento real. Compatibilidade da licença em Windows não equivale à homologação integral do setup.

## Publicação
Código candidato salvo no Git. Nenhum servidor implantado, webhook conectado, mensagem real enviada, licença real emitida, compra efetuada ou venda liberada. Hotmart permanece em rascunho. GLOBAL, PETs, Loja 10.468, dados, licenças existentes e feeds preservados.

## Pendências reais
1. Concluir obtenção do PET correto no setup (etapa 2), depois o instalador final (etapa 3). O proprietário pediu autorização separada entre etapas; não inferir que o trabalho Hotmart autoriza distribuição de atualização de PDV.
2. Autorizar e configurar, por tela protegida, a identidade do servidor, segredos e OAuth Gmail de envio. Não pedir senha/refresh token no chat. Confirmar qualquer concessão nova de acesso no ato.
3. Verificar custos/recursos antes de criar Cloud Run, Secret Manager e Scheduler; não habilitar cobrança/plano pago por conta própria.
4. Homologar fluxo controlado completo, com envio real autorizado ao proprietário, download, ativação, PET e recuperação de backup, antes de liberar vendas.

`releaseValidated=false` e URL vazia continuam no código. O servidor recusa processamento de compra nesse estado. Não declarar automação comercial pronta.
