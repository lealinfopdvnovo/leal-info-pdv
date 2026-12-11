# GLOBAL 10.470 — setup oficial para Hotmart

O proprietário autorizou em 11/12/2026 a entrega do EXE homologado para envio manual à Hotmart. O instalador foi extraído do artefato aprovado, preservado byte a byte e renomeado para `LEAL_INFO_PDV_10.470_Setup.exe`. A pasta padrão é Program Files. O SHA-256 do EXE baixado do rascunho coincidiu com o do artefato original.

| Registro | Referência |
| --- | --- |
| Código aprovado | [`de296ca5f34ed1aedb0896214ee4f16a8470c1a7`](https://github.com/lealinfopdvnovo/leal-info-pdv/commit/de296ca5f34ed1aedb0896214ee4f16a8470c1a7) |
| Testes Windows e origem do instalador | [Run 48707989883](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48707989883) · [artefato 16484732107](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48707989883/artifacts/16484732107) |
| Conferência e entrega do EXE | [Run 48709251556](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48709251556) |
| SHA-256 do EXE | `5111174e42589e700387d448197fb87433479eeea1dbda0cfdfdd0df9df7d665` |
| Download para o proprietário | [Release em rascunho](https://github.com/lealinfopdvnovo/leal-info-pdv/releases/tag/untagged-0e10eff4ee99ee19806f) |

## Substituição do setup oficial

O proprietário aprovou a transição Standard → login no cliente Hotmart 006 em 11/12/2026. O LoginForm carrega atrás da splash no mesmo monitor, e o fade final revela o login já visível. Quando o carregamento atrasa, o último quadro da splash permanece até que o login esteja pronto. As durações do fade foram preservadas.

O rascunho anterior (`untagged-522d2865de47bdfed6cc`, SHA-256 `3aa752c58f92f13766950bfcb381a8a7d1e8c4a4faccf0834780d5d376fd5547`) foi removido após a conferência do novo asset. O EXE atual preserva byte a byte o instalador aprovado no run 48707989883. Somente o nome do arquivo mudou.

## Homologação

- **PET 007.** O 1.4 entrou na primeira instalação. As versões 1.5, 1.6 e 1.7 chegaram pela bandeirinha no teste real, com reabertura do PDV. [Registro da rodada](./GLOBAL-10470-PET-007-PROXIMA-RODADA.md)
- **Licença.** O proprietário confirmou a mudança Standard → Pro do 007 no painel e a importação no PDV, com o PET ainda autorizado. A GLOBAL contém a consulta automática a uma revisão assinada da mesma ativação. [Painel 5d549cd](https://github.com/lealinfopdvnovo/leal-info-pdv/commit/5d549cd)
- **Hotmart 006.** O proprietário confirmou a ativação em instalação limpa como Standard, ativa e sem PET próprio.
- **Setup no Windows.** O Actions validou instalação limpa em Program Files, instalação por cima com preservação do PET local e dados, encerramento do processo de teste do Notifier e remoção da pasta do programa na desinstalação, com os dados em `%LOCALAPPDATA%\LealInfoPDV` preservados. [Testes Windows](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48707989883)
- **AJUDA.** Lápis, seta e balão nos três planos, em três ciclos de cinco segundos, com o tempo de leitura da Angra e a proteção contra duplicidade no 005. [Commit e7b75e5](https://github.com/lealinfopdvnovo/leal-info-pdv/commit/e7b75e5)
- **Atualização PET.** Reaviso da mesma oferta após 30 minutos. Consulta ao abrir o PDV e a cada cinco minutos. A oferta local vale sete minutos e a resposta HTTP 409 encerra o recibo pendente. [Intervalo](https://github.com/lealinfopdvnovo/leal-info-pdv/commit/85ba798) · [Validade da oferta](https://github.com/lealinfopdvnovo/leal-info-pdv/commit/1175d75)

A entrega ficou no rascunho da release. Os feeds, canais de clientes, R3/R4, Hotmart, Worker, regras do Firestore e painel de licenças permanecem como estavam. A migração dos clientes atuais requer autorização separada.
