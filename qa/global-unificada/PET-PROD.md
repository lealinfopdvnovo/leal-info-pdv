# Canal PET de produção — contrato para o deploy

Destino acordado: `leal-pdv-pet-prod.lealinfopdvnovo.workers.dev`. Este documento não é autorização de deploy. O canal QA 007 e o Worker hotmart37 continuam separados.

## GitHub — ambiente pet-prod

- Configurar Adriano como único revisor obrigatório, permitir a aprovação pela mesma conta e bloquear bypass administrativo e restringir a branch de execução à candidata revisada. O Claude pode disparar pela conta do Adriano. O job ainda espera sua aprovação explícita no GitHub.
- Variável do ambiente: `PET_PROD_REQUIRED_REVIEWER`, login do Adriano no GitHub.
- Secret temporário: `PET_PROD_BOOTSTRAP_TOKEN`, token fine-grained restrito a este repositório com **Environments: Read and write** para listar e gravar o secret. Usar validade de um dia e remover o secret e revogar o token após a geração confirmada. O token de execução padrão não substitui essa permissão.
- O workflow gera P-256 na memória temporária do runner, armazena o PEM privado em `PET_PROD_SIGNING_KEY_PEM` no ambiente e publica apenas o PEM público e SHA-256 do SPKI DER. A execução recusa sobrescrever o secret. A aprovação desse job autoriza só a geração da chave. Cada publicação de PET de produção exige outra aprovação no ambiente protegido.

## Cloudflare — acesso de deploy

- Primeiro criar o Worker com acesso **Admin** no produto Workers, sob ação autorizada. Depois usar token de deploy restrito ao Worker `leal-pdv-pet-prod` com **Workers Editor** na conta Leal Info. No modelo de permissões clássicas, o equivalente para scripts é **Account → Workers Scripts → Edit**, limitado à conta. Preencher `CLOUDFLARE_ACCOUNT_ID` e guardar o token como `CLOUDFLARE_API_TOKEN` no ambiente de deploy. Esses dois valores pertencem ao pipeline, fora das variáveis de execução do Worker.
- Usar `workers.dev` e manter `routes` vazio. Permissão de zona **Workers Routes Write** só é necessária se posteriormente for aprovado domínio ou rota de zona. O desenho abaixo usa Firestore e GitHub por HTTPS e dispensa bindings KV, D1 e R2.

## Configuração de execução proposta

| Tipo | Nome | Finalidade |
| --- | --- | --- |
| Variável | `PET_PROD_ENABLED` | Começar em `false`. Abrir ofertas em liberação autorizada. |
| Variável | `PET_PROD_FIREBASE_PROJECT_ID` | Projeto Firebase que contém as licenças e sessões autorizadas. Confirmar o destino existente antes de configurar. |
| Variável | `PET_PROD_FIREBASE_WEB_API_KEY` | Identificador da aplicação Firebase usada para renovar o ID token do UID de serviço. |
| Secret | `PET_PROD_FIREBASE_REFRESH_TOKEN` | UID dedicado, autorizado pelas regras somente a ler licenças e sessões necessárias, ler ofertas e gravar recibos. Sem acesso administrativo ou emissão de licenças. |
| Variável | `PET_PROD_ASSET_REPOSITORY` | Repositório privado de pacotes autorizado. |
| Secret | `PET_PROD_GITHUB_READ_TOKEN` | Token restrito ao repositório de pacotes, com **Contents: Read** para baixar assets por ID. |
| Recurso público | PEM P-256 | Embutido no bundle a partir do artefato protegido. |
| Variável pública | `PET_PROD_PUBLIC_KEY_SPKI_SHA256` | SHA-256 do SPKI DER do mesmo PEM. Conferir no Worker e na GLOBAL. |

O Worker não recebe a chave privada de assinatura, a chave QA, o token de bootstrap GitHub nem o token de publicação de assets.

## Contrato da ponte

- `GET /clients/<código>/pet/version.json?installed=…&core=…&api=…`. Resposta autenticada é `null` ou envelope schema v2 com `Component: PET`, `TargetClientCode` e `SignedManifest`. Validar licença ativa, código, identificação da ativação, assinatura, versão e compatibilidade antes de ofertar.
- `POST /clients/<código>/pet/download` serve o asset privado somente após repetir autorização e conferir a versão oferecida. `POST /clients/<código>/pet/report` grava recibo idempotente associado à ativação e versão. A oferta, o download e o recibo usam a mesma identidade autenticada.
- Para Hotmart, reaproveitar sessão do company-sync com revalidação no Firebase. A sessão precisa existir, estar válida e corresponder à licença, nunca autorizar só pelo prefixo do bearer. Para licenças antigas, o contrato de emissão da sessão por identidade de instalação ainda precisa ser concluído antes de liberar esses clientes.
- A bandeirinha recebe apenas a oferta que o PDV já verificou. O bearer e a chave privada ficam fora do processo nativo e dos arquivos do aviso. Em Instalar, confirmar novamente oferta, versão e SHA e usar o aplicador transacional.
- As coleções de catálogo, a política de leitura/recibo e a emissão de sessão legada ainda precisam ser implementadas e validadas no Worker. O contrato não reaproveita a coleção nem a chave do QA como fonte de produção.

## Chave pública incorporada

- Origem verificada: workflow protegido `pet_prod_key.yml`, execução `48589704079`, artefato `16425434528`.
- SHA-256 do ZIP: `ccca7115092d69c5131914f03f178d6a650a9026752b75c64c76de8c4ee8d653`.
- SHA-256 do SPKI DER: `e73e45d9184d31d39dc167f58a48a13c1a65190ebcb4e78b9db4f203f6dfcd2d`.
- A receita confere esse fingerprint antes de incluir o PEM e o fingerprint como recursos gerenciados.

## Cadastro controlado das licenças legadas

A GLOBAL implementa `POST /clients/<código>/pet/session/challenge` e `session/complete` como cliente dessas rotas. A primeira chamada apresenta a licença assinada e apenas a chave pública da instalação. A prova RSA-PSS usa a chave local protegida. O módulo `worker/legacy-sessions.mjs` verifica a licença por um adaptador que deve usar a chave original do vendedor, exige dispositivo já aprovado no cadastro com serial e revisão correspondentes e consome o desafio de uso único.

Para ativar em produção, ligar o módulo às rotas do Worker, persistir desafios com consumo atômico, persistir apenas o hash dos bearers e revalidar o cadastro e a licença nas rotas de oferta, download e recibo. A inscrição inicial da chave pública do 001 deve vir da instalação real por um canal autorizado. A posse de uma licença assinada, sozinha, não cadastra dispositivos. O teste de integração usa apenas licenças e chaves sintéticas.

## Loja 001 após formatação

A licença nova deve manter `ClientCode=001`, plano `pro` e ativação `email-serial-v1`, com o perfil assinado esperado pelo PDV. A reemissão precisa registrar o vínculo e a revisão também no cadastro de ativação consultado pelo Worker. A seleção de PET usa o código da licença e não altera o plano, o código do cliente ou a origem da venda. A restauração continua sendo feita pelo primeiro acesso, em **Recuperar backup**, com o motor já testado. Nenhuma licença foi reemitida neste trabalho.

O `company-sync` legado filtra origem Hotmart. A sessão PET por e-mail/serial usa a licença emitida e o cadastro autorizado diretamente, sem forçar a origem Hotmart para a Loja. Os clientes 003 e 005 continuam elegíveis à sessão de desafio por chave de instalação quando tiverem cadastro aprovado. Em instalação limpa, ainda falta ligar o **primeiro provisionamento assinado**. O atualizador PET transacional exige que já exista um PET instalado, portanto o sucesso da ativação não comprova que a primeira DLL foi instalada. A restauração e a primeira DLL do 001 devem ser testadas separadamente no mesmo EXE.

## Candidato e configuração operacional

- O deploy manual está fixado no SHA `185317f1c087ba3c185657ddbf8235cbe58c73ad`, run `48594204042`, artefato `16429275754`, digest SHA-256 `5c2123a352aeb8481786c294329feef94c878f9aecb128ddda9630c433ed6d7e`. O primeiro deploy deixa o Worker desativado. Disparar e aprovar só após autorização.
- GitHub `pet-prod`: secret `PET_PROD_CLOUDFLARE_API_TOKEN`; variável `PET_PROD_CLOUDFLARE_ACCOUNT_ID`. Usar **Workers Admin** temporário para o primeiro provisionamento se o Worker não existir, e **Workers Editor** restrito ao Worker nas atualizações seguintes. Usando somente `workers.dev`, não é necessária permissão de Routes de zona.
- Cloudflare, secrets do Worker: `PET_PROD_FIREBASE_REFRESH_TOKEN` (UID exclusivo com regras mínimas) e `PET_PROD_GITHUB_READ_TOKEN` (**Contents: Read** somente no repositório privado de assets).
- Cloudflare, variáveis do Worker: `PET_PROD_FIREBASE_PROJECT_ID=novo-91da7436`; `PET_PROD_FIREBASE_WEB_API_KEY` da aplicação Firebase desse UID; `PET_PROD_ASSET_REPOSITORY=lealinfopdvnovo/leal-info-pdv-pets` após confirmar acesso privado; `PET_PROD_GITHUB_TOKEN_EXPIRES_AT` em UTC ISO 8601 sem frações, com sufixo Z; `PET_PROD_PUBLIC_KEY_SPKI_SHA256=e73e45d9184d31d39dc167f58a48a13c1a65190ebcb4e78b9db4f203f6dfcd2d`; `PET_PROD_MODE=homologation`; `PET_PROD_HOMOLOGATION_CLIENTS=001,007,<código do teste Hotmart sem PET>`; `PET_PROD_ENABLED=false` no primeiro deploy. O PEM público já vem embutido no bundle.
- O UID lê somente registros elegíveis em `clients`, `activationKeys`, `companySyncSessions`, cadastro aprovado de `petProdDevices` e catálogo. Em homologação, as escritas de runtime usam `petProdHomologationChallenges`, `petProdHomologationLegacySessions`, `petProdHomologationEmailSessions` e `petProdHomologationReceipts`. As ofertas vêm de `petProdHomologation/<código>`, escrito apenas pelo processo autorizado de publicação. Validar regras e TTL antes da abertura. Não conceder escrita do Worker em licenças, sessões do company-sync ou catálogo.
- Os ZIPs 001/007 precisam vir das DLLs compiladas e verificadas contra a GLOBAL candidata acima de 10.469. A preparação gera ZIP com manifesto interno direcionado e o assinador verifica o SPKI aprovado. Para cada pacote, a assinatura inclui hash, código e ID da ativação emitida. O teste Hotmart padrão entra na lista de homologação com licença válida e sem oferta no catálogo. Os pacotes reais ainda não foram assinados. O 001 depende da reemissão e a GLOBAL depende da primeira instalação do PET assinado.

## Assinatura dos pacotes de homologação

O workflow manual `.github/workflows/pet_prod_homologation_sign.yml` exige aprovação no `pet-prod`. Entradas: tag privada `pet-homol-input-*` com `pet-001.zip` e `pet-007.zip` já compilados e verificados, secret `PET_PROD_HOMOLOGATION_ASSET_TOKEN` com **Contents: Read and write** somente no repositório privado de PETs, e secret `PET_PROD_HOMOLOGATION_BINDINGS` com metadados conferidos por código. Cada entrada do JSON contém `clientCode`, `activationId`, `version`, `coreVersion` e `sha256`. O ID do 001 só pode ser preenchido após verificar a licença reemitida. A saída fica em release privada **em rascunho** e não altera o feed ou o Firestore. Para ligar a homologação, o Claude precisará dos assets verificados, dos registros aprovados e de autorização para ativar o modo homologação.

Na branch atual, ambos os workflows também aceitam disparo por push com alteração no próprio workflow e mensagem exata de autorização, conforme o arquivo. Para a assinatura por push, usar `PET_PROD_HOMOLOGATION_SOURCE_TAG` no ambiente `pet-prod`. O push de preparação não usa essas mensagens e os jobs externos não são executados.
