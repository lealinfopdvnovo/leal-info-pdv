# Hotmart 37 — R5 publicado e sincronização aberta aos compradores Hotmart

Em 09/12/2026, com autorização do proprietário:

- Release `hotmart-universal-r5`: `Leal_Info_PDV_Setup_Universal_R5.zip`, com SHA-256 `d63e3273917725ee716d8591432794246452c5a3ccb3621939018434a2725647`.
  - Dentro dele, `Leal_Info_PDV_Setup_Universal_R5.exe` (10.469.0.11), com SHA-256 `052135cfcdfe7458f37785d849870f44a4d15323c2c7ee08a915b133dbc45913`.
  - Chave pública de licença inalterada (SPKI `4cd30e83…bf16`) e ativação `email-serial-v1`.
- Conteúdo do R5: tudo do R4 (Standard com fade, tela principal, pílula do Plus e janela de bloqueio) mais o CompanySync, que envia o nome da empresa ao painel.
- Testado pelo proprietário com instalação limpa e o cliente 007: o painel mostrou "PDV: Loja Teste R5" e PET "Aguardando provisionamento".
- Worker publicado (candidato 1ee7643, run 48437263048, publicação 48438053030):
  - entrega o link do R5;
  - `PHASE2A_SYNC_ENABLED=1`, sem a allowlist 006/007;
  - só aceita clientes `source=hotmart` com licença assinada e ativa. Clientes legados (001, 003, 005) e PETs continuam recusados.
- Verificado depois da publicação: saúde `ready/configured` e `/v1/company-sync/reserve` respondendo.

## Como desfazer

- Instalador: voltar o `downloadUrl` para o R4 ou o R3, que continuam publicados.
- Sincronização: publicar com `PHASE2A_SYNC_ENABLED="0"`.
- Os dois pelo pipeline autorizado.

## Pendências

- Fundo dourado do fade (modelo aprovado pelo proprietário), para a próxima versão.
- Teste da licença Plus da Angra (005) no computador do cliente.
- Migração da Gelamaq do 34 para o 37, com licença Plus.
- Fase 2B (canal PET com pacote) e unificação GLOBAL + Universal.
