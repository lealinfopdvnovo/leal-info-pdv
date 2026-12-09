# Proposta de integração para revisão

Os patches desta pasta são diffs de revisão. O fluxo QA não os aplica ao Worker
ou ao painel publicado. A comparação usou o código do ramo
`qa/licenca-email-serial-37-20261205`. Antes de aprovar uma implantação,
reaplicar e verificar sobre a revisão exata em produção, incluindo mudanças
publicadas por outro operador.

- **Worker**: rotas versionadas, desabilitadas por padrão. A habilitação exige
  um limitador de requisições do Cloudflare, separado do recebimento Hotmart.
  O tipo exato de binding e seu limite devem ser conferidos no ambiente de
  homologação. A rota usa o acesso Firestore já restrito e a chave pública
  existente, sem desbloquear nem ler a chave privada de emissão.
- **Firestore**: habilitar a política TTL no grupo `companySyncSessions`, campo
  Timestamp `expireAfter`, como parte do rollout aprovado. A expiração lógica e
  a remoção transacional no primeiro uso não dependem do atraso da política TTL.
  A política limpa sessões expiradas que não forem consultadas. O documento
  tem o código como chave, de modo que uma nova reserva substitui a anterior.
- **Painel**: para upgrade Hotmart, a nova revisão, ativação assinada e os campos
  de plano/revisão são gravados juntos. O nome editado pelo vendedor continua
  separado do nome enviado pelo PDV.
- **PDV**: a versão de QA renova automaticamente a sessão HTTP uma vez após 403
  e conserva a fila. Usa loopback e chave sintética no candidato de teste.
  A adoção do endpoint HTTPS no instalador publicado exige revisão separada.
  Renovação da sessão de sincronização não troca automaticamente o plano local.
