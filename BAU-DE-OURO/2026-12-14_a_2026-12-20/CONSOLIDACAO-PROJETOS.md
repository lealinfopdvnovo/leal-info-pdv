# Consolidação LEAL INFO — 14 a 20/12/2026

Levantamento em 14/12. Fontes consultadas incluem o acervo da branch `bau-de-ouro`, commits, releases, execuções do GitHub Actions e trechos de conversas disponíveis. Os relatos do proprietário estão identificados como tal. A [cronologia complementar de 07 a 13/12](./CONTINUIDADE-07-A-13-DEZEMBRO.md) mantém cada fato na data local correspondente.

## PDV e GLOBAL/PET

- **Pedido.** Consolidar a GLOBAL como base comum, manter os PETs por licença e entregar a integração móvel pelo PET. A GLOBAL 10.470 é a base registrada para a rodada.
- **Ação feita.** O servidor passou a decidir a elegibilidade pela licença assinada e ativa, mantendo as validações de identidade, revisão, plano e situação do cadastro. O painel passou a emitir o perfil de distribuição automaticamente. O proprietário desbloqueou a emissão e foi gerada revisão assinada do 009 com o mesmo plano e vínculo. [Mudanças e comparação técnica](../2026-12-14/APK-GLOBAL-PETS/CORRECAO-ACESSO-PET-E-DIFERENCAS.md)
- **Teste.** Sessão, oferta e download com hash verificado para o 009. Recusas de acesso cruzado e de aposentados verificadas. Reparo local testado em fixture Windows. [Actions 49214347433](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49214347433) · [Actions 49216076187](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49216076187)
- **Publicação.** PET 009 2.1 foi publicado no catálogo de homologação do 009. O reparo local foi gerado como artefato. [Actions 49212568737](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49212568737) · [Registro do reparo](../2026-12-14/APK-GLOBAL-PETS/REPARO-MANIFESTO-009.md)
- **Pendências.** Confirmar instalação e bandeirinha no PC 009, depois validar integração móvel e persistência. A evidência de download é do servidor. A [rodada GLOBAL 10.470](../2026-12-07_a_2026-12-13/2026-12-11/GLOBAL-10470-SETUP-OFICIAL-HOTMART.md) registra a base e o escopo do setup.

## Aplicativos

- **Pedido.** Vincular por QR à empresa e licença corretas em Wi-Fi e rede móvel. Para o aviso de versão do APK, a escolha registrada foi usar a bandeirinha, sem botão novo dentro do aplicativo. Para Agenda da Fabiana, ficou registrado o pedido de trocar o vermelho do ícone por rosa e manter o nome sem slogan.
- **Ação feita e teste.** A auditoria fixou PET 006 1.15 + APK 0.2.20 como referência confirmada pelo proprietário. Código compartilhado do desktop foi extraído para o candidato 1.16, com testes Windows de carregamento, isolamento, vínculo legado e consulta de produto. [Referência arquivada](../2026-12-14/APK-GLOBAL-PETS/FASE-2-REFERENCIA-006.md) · [Testes e limites](../2026-12-14/APK-GLOBAL-PETS/RELATORIO-FASE-2.md)
- **Publicação.** O APK 0.2.20 teve publicação em canal próprio na semana anterior. O candidato PET 006 1.16 permaneceu como artefato de teste no registro. [Actions 49178531547](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49178531547) · [Build 49199693870](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/49199693870)
- **Pendências.** Validação física do candidato, preservação de vínculo, consultas de vendas e financeiro, QR local e pela Internet e retomada no Windows. Nenhuma implantação nova comprovada para Agenda da Fabiana, Speed Food ou app Angra nas fontes da semana. [Registro anterior dos aplicativos](../2026-12-07_a_2026-12-13/2026-12-07/CONSOLIDACAO-PROJETOS.md#aplicativos)

## LIA

- **Pedido e continuidade.** Preservar as decisões registradas para os modos Navegação e Conversa. Nenhuma mudança, teste ou publicação nova apareceu nas fontes consultadas. [Registro anterior](../2026-12-07_a_2026-12-13/2026-12-07/CONSOLIDACAO-PROJETOS.md#lia)

## Vidraçaria e Angra Vidros

- **Ação anterior.** Revisão Plus do 005 emitida em 09/12; o painel confirmou o plano ativo.
- **Teste e publicação.** A evidência confirma a emissão no painel. A importação no PC, a abertura dos módulos e o teste app–PDV continuam sem confirmação nas fontes da rodada. [Revisão Angra 005](../2026-12-07_a_2026-12-13/2026-12-09/ANGRA-005-REVISAO-PLUS.md)

## Cozinha

- **Pedido.** Preservar Cozinha Premium, mesas, estados de preparo e pagamentos parciais no transbordo.
- **Ação anterior e teste.** O instalador R4 registrou a aprovação do bloqueio de Cozinha e Motoboy no Standard. Isso documenta a regra de plano; o fluxo completo de cozinha e a integridade dos dados no PC Angra ainda requerem confirmação física. Nenhuma publicação própria de Cozinha apareceu na consulta. [Actions 48412203575](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48412203575) · [Revisão Angra 005](../2026-12-07_a_2026-12-13/2026-12-09/ANGRA-005-REVISAO-PLUS.md)

## ALERTA e Cloudflare

- **ALERTA.** O acervo anterior registra a aprovação de um teste. A consulta de commits, execuções e issues do repositório ALERTA não encontrou nova evidência no recorte consultado. [Histórico ALERTA](../2026-12-07_a_2026-12-13/2026-12-07/CONSOLIDACAO-PROJETOS.md#alerta--cloudflare--speed-food)
- **Cloudflare.** O Worker do canal PET teve publicação confirmada em 14/12. O Worker Hotmart 37 tem histórico de implantação próprio, documentado no complemento semanal. Nenhum desses registros confirma implantação do ALERTA. [Actions 49214152243](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49214152243) · [Histórico Hotmart](./CONTINUIDADE-07-A-13-DEZEMBRO.md)

## Hotmart

- **Pedido.** Entrega automática da licença e do instalador, com validação de ponta a ponta. A diretriz posterior é substituir a linha Universal pela GLOBAL no fluxo de distribuição.
- **Ação, teste e publicação anteriores.** O registro de 08/12 documenta liberação autorizada do Standard após dois testes por compra no R3. Em 09/12 as entregas passaram por R4 e R5. Em 11/12 foi preparado um EXE GLOBAL 10.470 para envio manual, com teste de instalação, reinstalação, desinstalação e preservação de dados no Actions. [Cronologia e fontes](./CONTINUIDADE-07-A-13-DEZEMBRO.md)
- **Pendências.** O registro de 11/12 confirma a entrega do EXE em rascunho. Nas fontes desta revisão não há confirmação de que o webhook já passou a entregar a GLOBAL 10.470, nem de uma nova compra de ponta a ponta com esse instalador. [Setup oficial em rascunho](../2026-12-07_a_2026-12-13/2026-12-11/GLOBAL-10470-SETUP-OFICIAL-HOTMART.md)

## iFood

- **Pedido e teste anteriores.** Refazer evidências conforme checklist de separação, alteração parcial e indisponibilidade. O histórico registra resposta HTTP 202 de reativação, recebimento assíncrono que por si só não confirma item ativo.
- **Publicação e pendências.** Nenhuma aprovação final ou mudança nova encontrada no recorte. Permanecem em aberto o retorno do suporte e a conferência de evidências coerentes de pedido, polling/ACK e separação. [Logs e relatórios](../LOGS-IFOOD.md) · [Inventário de vídeos](../VIDEOS-HOMOLOGACAO-IFOOD/README.md)

[Semana](./README.md) · [Índice geral](../README.md)
