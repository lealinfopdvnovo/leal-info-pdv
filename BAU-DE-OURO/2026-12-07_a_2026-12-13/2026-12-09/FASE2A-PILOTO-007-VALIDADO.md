# Fase 2A — piloto validado com o cliente 007

Em 09/12/2026, com autorização do proprietário:

- Painel de licenças e regras do Firestore publicados com a coluna PET e a migração Hotmart Standard → Plus que preserva e-mail, serial e código.
- TTL descartado (o projeto não tem faturamento). As sessões ficam limitadas a uma por cliente e as vencidas são recusadas e removidas na consulta.
- Worker publicado em etapas pelo pipeline autorizado: run 48424867768 (sync desligado), run 48428815866 (piloto ligado, allowlist 006/007), run 48433570632 (correção).
- O piloto falhou primeiro com 503. Os logs da Cloudflare mostraram respostas de ~79 ms. Causa: o adaptador Firestore chamava `fetch` com o `this` errado no runtime da Cloudflare (`Illegal invocation`), o mesmo tipo de erro já corrigido no GmailSender. Corrigido no commit 8ed2468, que também registra em log só a etapa e o tipo do erro.
- Resultado: com o EXE de QA 10.469.0.10 ativado no cliente 007, o painel passou a mostrar **007 • teste pdv leal • STANDARD • ATIVA • Aguardando provisionamento**.

## Estado

- A sincronização está ligada no Worker, mas só aceita os clientes 006 e 007 (allowlist no servidor).
- Os clientes 001, 003 e 005, o GLOBAL 10.465, os PETs, os feeds e os releases R3/R4 não foram alterados.

## Como desfazer

Publicar o Worker com `PHASE2A_SYNC_ENABLED="0"` pelo pipeline autorizado.

## Próximos passos

Abrir a sincronização para todos os clientes Hotmart (remover a allowlist) e distribuir o CompanySync no instalador (R5) ou na GLOBAL unificada.
