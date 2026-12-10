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
| Variável pública | `PET_PROD_PUBLIC_KEY_PEM` | PEM público P-256 emitido pelo workflow. |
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
