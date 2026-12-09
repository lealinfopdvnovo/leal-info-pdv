# Fase 2A — QA isolado

Esta pasta inclui o endpoint de sincronização, regras propostas para o emulador,
uma carteira de leitura com os mesmos campos de exibição do painel e uma receita
que aplica a integração em uma árvore descartável do PDV Universal. O servidor
escuta apenas em 127.0.0.1, cria pedidos fictícios com o emissor existente e
armazenamento em memória. Nenhuma credencial de produção é necessária.

## Contrato

- `POST /qa/phase2a/reserve` recebe e-mail e serial. O servidor calcula a impressão
  digital, verifica RSA-PSS, vigência e vínculo com a revisão ativa da carteira.
  Reserva `clients/<código>/pet/channel` e devolve uma credencial aleatória.
  A reserva não cria um manifesto de atualização.
- `POST /qa/phase2a/company` recebe somente `companyName` e o bearer de sincronização.
  O servidor resolve o código pela sessão e pela licença assinada. Revalida a
  revisão e atualiza apenas o nome, a confirmação e o estado de provisionamento
  em `clients/<código>`, na mesma transação que `petProvisioning/<código>`.
  O plano, serial, identidade do canal e outros campos ficam fora da escrita.
- Sem conexão, a cópia Windows mantém a fila protegida por DPAPI no perfil do
  Universal, fora do SQLite usado pelo backup. O reenvio é não bloqueante e roda
  na abertura e a cada 15 segundos. O nome fantasia tem prioridade sobre a razão
  social. Após restaurar um backup, a tela principal usa o cadastro restaurado e
  a identidade da licença do ambiente, nunca a identidade do backup.
- O cliente QA consulta apenas o feed GLOBAL e o feed PET do código assinado no
  servidor loopback. A seleção existente dirige a notificação. Os feeds simulam
  ofertas, sem instalar pacotes. O legado e as regras de plano ficam intactos.

## Execução e limites

`node --test qa/hotmart-phase2a/sync.test.mjs` usa a emissão Hotmart existente
com compra fictícia, cliente e chave sintética. Abrange reenvio de compra,
reserva repetida, autenticação, revogação, separação de identidade, alteração
indevida de plano, nome real e feed vazio.

O workflow compila o núcleo Windows descartável e testa ativação por e-mail e
serial fictícios, reserva, fila DPAPI com falha simulada, reenvio em outro
processo Windows e seleção GLOBAL/PET para dois clientes. A chave sintética só
entra no checkout descartável. O teste Windows valida a seleção usada pela
bandeirinha. A inspeção visual da bandeirinha, o fluxo de backup pela interface e
a execução das regras no emulador Firestore devem ser verificados separadamente.
As regras desta pasta são uma proposta para QA e não substituem as regras do painel.

Para reverter o QA, encerre o servidor loopback e descarte os checkouts e perfis
fictícios. Nenhum artefato pode ser publicado por este workflow.
