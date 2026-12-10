# Hotmart 37 — Cloudflare gratuito implantado, configuração pendente

## Ações verificadas
- Conta Cloudflare lealinfopdvnovo@gmail.com autenticada com o proprietário.
- Criado Worker separado `leal-pdv-hotmart37` na conta existente, após confirmação específica do proprietário.
- Worker preexistente `shiny-term-2751` preservado.
- Código compilado da revisão e145491343dab8df4bc4b045735cec9e3e14f6fc transferido pelo editor; cópia de retorno comparada exatamente (21677 caracteres).
- Código conservado em `cloudflare/worker-deploy.txt`, commit d81b0ba8a964d7cdefc89a1992a3137e4aa86707.
- Versão ativa do código observada: `378abad8`.
- Endpoint observado no navegador: https://leal-pdv-hotmart37.lealinfopdvnovo.workers.dev/healthz
- Resposta pública: `{"ready":false,"configured":false}`.
- Identificação GOOGLE_CLOUD_PROJECT=novo-91da7436 salva e persistência confirmada na tabela de variáveis do painel.
- Não foi ativado plano de cobrança no Firebase.

## Testes aprovados e limites da conclusão
- GitHub Actions 47728965595: núcleo de entrega, compatibilidade Windows e adaptador original aprovados.
- GitHub Actions 47728965505: REST, runtime real workerd, assinatura protegida e concorrência no emulador aprovados.
- Emulador: dez notificações concorrentes geram uma única licença e preservam clientes existentes; lease incerto fica em quarentena.
- Pacote minificado exato carregou no Miniflare e respondeu healthz 200 com bloqueio fechado.
- A primeira geração de artifact continha somente README; caminho --outdir corrigido no workflow. Não usar esse artifact antigo como pacote executável.
- Testes de runtime/emulador não comprovam compra real, envio real Gmail ou orçamento CPU do fluxo completo no plano gratuito.

## Bloqueio atual
O console administrativo Google Cloud em https://console.cloud.google.com/iam-admin/serviceaccounts?project=novo-91da7436 retornou `Site Unavailable`; relatório do navegador confirmou HTTP 403. Firebase está autenticado, mas isso não comprova acesso ao Google Cloud.
A credencial existente do Actions não pode habilitar serviços (execução anterior 47724753471: AUTH_PERMISSION_DENIED).
A identidade dedicada `hotmart-delivery37@novo-91da7436.iam.gserviceaccount.com` ainda não foi provisionada nesta implantação.
O serviço exige identidade dedicada: não substituir silenciosamente pela chave administrativa de produção.

## Próximos passos indispensáveis
1. Obter acesso administrativo funcional para preparar a identidade dedicada e autorização do Firestore.
2. Configurar de forma protegida Hottok, token interno, senha secreta de assinatura e OAuth Gmail com escopo somente gmail.send.
3. Definir URL permanente verificada para acesso ao instalador pelo comprador; só então atualizar manifest de release.
4. Testar CPU real no Worker gratuito, notificação de compra de teste, licença, envio ao proprietário, download e ativação Windows.
5. Configurar repetição protegida da fila; conectar Hotmart e submeter produto somente após validação integral e confirmação do acordo no ato.

## Estado da publicação comercial
O Worker está publicado com emissão bloqueada. Hotmart permanece rascunho; não declarar vendas liberadas ou automação concluída.
Instalador R3 e guia já enviados à Hotmart. Loja 10.468, GLOBAL/PET, licenças existentes, backups e feeds preservados.

## Limitação adicional do teste HTTP externo
A consulta pelo navegador exibiu o JSON esperado em /healthz. As três consultas técnicas pelo executor (GET /healthz, GET / e POST /hotmart vazio, sem segredos) receberam HTTP 403 e corpo `error code: 1010`. Não repetidas com outro identificador de cliente. Isso não comprova o resultado de uma notificação real da Hotmart e precisa ser verificado no teste oficial antes de liberar vendas.
