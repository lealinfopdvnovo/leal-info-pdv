# QA 474 — Etapa 06 — Prova dos 30

22/12/2026, Brasília. Prova física realizada em sequência no mesmo equipamento. Aceite pendente. Sem autorização de publicação ou transbordo.

Windows 10.474.0.10 e APK 0.474.10-qa. [Par privado](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51183383917) e [janela de prova](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51186740165/job/158095146579).

## Observação do proprietário

| Empresa | Produto 01 | PDV fechado, PC ligado |
|---|---|---|
| Aurora 900000477 | 10 → 50 no 5G | 52 no 5G. Também 52 no Wi-Fi após encerrar o sincronizador duplicado |
| Horizonte 900000478 | Nome distinto, 70 → 90 no Wi-Fi | 91 no Wi-Fi e 5G |

Ativação, vínculo por QR e desvínculo informados para ambas. A duplicidade de sincronizadores interferiu nas duas provas. Em uma reabertura da Horizonte houve erro genérico de sessão ou banco exclusivo. A abertura exige posse exclusiva do arquivo pdv-process.lock na pasta da empresa. Uma instância anterior é hipótese, sem diagnóstico confirmado. A mensagem vem de um tratamento genérico de exceções e não identifica recusa de credencial.

## Alcance da validação

O banco local usa pasta derivada de empresa e ativação. As salas remotas usam a ativação e o identificador aleatório da janela. As 39 amostras por cliente mostram vínculos separados, sem sobreposição observada. Às 19h44min28s a Aurora já estava sem vínculo ou conexão. A primeira conexão observada da Horizonte foi às 19h45min43s. Às 19h51min55s ambas estavam desconectadas e sem vínculo. As amostras não identificam rede, produto, conteúdo de consultas ou pares de credenciais recusados.

No [teste automatizado do serviço](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/blob/92a8494f781b02a021a808959e23e6c46c580ba7/qa/474-etapa06/test.mjs), e-mail A com serial B e inverso retornaram 403. As tentativas entre salas, chaves e túneis foram recusadas. O teste local Java aceitou 4 combinações válidas e rejeitou 12 cruzadas nos modos LAN e remoto. A recusa de serial inválido relatada não demonstra cruzamento intencional no Windows. Faltam evidências físicas de ambos os pares cruzados e do QR de outra empresa em ambos os sentidos, sem mudança de vínculo ou acesso a dados alheios. Também não houve inspeção direta dos bancos, comprovação de ausência dos itens exclusivos em ambas as empresas ou diagnóstico da duplicidade. Não repetir os saldos já observados.

## Limpeza

Às 19h54min14s foi excluída a classe SQLite temporária. Às 19h54min16s foram recusadas a sonda privada e a ativação após o fechamento. Token restrito revogado. Segredo CF_474_ETAPA06_TEMP_DEPLOY removido, cinco segredos anteriores mantidos. Sem reabertura ou recompilação.

<details><summary>Amostras do gateway em horário de Brasília</summary>

| Hora | Cliente | Vinculado | Conectado | Aberturas recentes de túnel |
|---|---|---|---|---|
| 19:30:49 | 900000477 | false | false | 0 |
| 19:30:49 | 900000478 | false | false | 0 |
| 19:31:27 | 900000477 | false | false | 0 |
| 19:31:27 | 900000478 | false | false | 0 |
| 19:32:04 | 900000477 | false | false | 0 |
| 19:32:04 | 900000478 | false | false | 0 |
| 19:32:41 | 900000477 | false | false | 0 |
| 19:32:41 | 900000478 | false | false | 0 |
| 19:33:18 | 900000477 | false | false | 0 |
| 19:33:18 | 900000478 | false | false | 0 |
| 19:33:55 | 900000477 | false | false | 0 |
| 19:33:55 | 900000478 | false | false | 0 |
| 19:34:33 | 900000477 | false | false | 0 |
| 19:34:33 | 900000478 | false | false | 0 |
| 19:35:10 | 900000477 | false | false | 0 |
| 19:35:10 | 900000478 | false | false | 0 |
| 19:35:47 | 900000477 | false | false | 0 |
| 19:35:47 | 900000478 | false | false | 0 |
| 19:36:25 | 900000477 | false | false | 0 |
| 19:36:25 | 900000478 | false | false | 0 |
| 19:37:02 | 900000477 | false | true | 0 |
| 19:37:02 | 900000478 | false | false | 0 |
| 19:37:39 | 900000477 | false | true | 0 |
| 19:37:39 | 900000478 | false | false | 0 |
| 19:38:16 | 900000477 | false | true | 1 |
| 19:38:16 | 900000478 | false | false | 0 |
| 19:38:53 | 900000477 | true | true | 1 |
| 19:38:53 | 900000478 | false | false | 0 |
| 19:39:30 | 900000477 | true | true | 0 |
| 19:39:30 | 900000478 | false | false | 0 |
| 19:40:07 | 900000477 | true | true | 2 |
| 19:40:07 | 900000478 | false | false | 0 |
| 19:40:45 | 900000477 | true | true | 0 |
| 19:40:45 | 900000478 | false | false | 0 |
| 19:41:22 | 900000477 | true | true | 0 |
| 19:41:22 | 900000478 | false | false | 0 |
| 19:41:59 | 900000477 | true | true | 2 |
| 19:41:59 | 900000478 | false | false | 0 |
| 19:42:37 | 900000477 | true | true | 0 |
| 19:42:37 | 900000478 | false | false | 0 |
| 19:43:14 | 900000477 | true | true | 0 |
| 19:43:14 | 900000478 | false | false | 0 |
| 19:43:51 | 900000477 | true | true | 1 |
| 19:43:51 | 900000478 | false | false | 0 |
| 19:44:28 | 900000477 | false | false | 0 |
| 19:44:28 | 900000478 | false | false | 0 |
| 19:45:06 | 900000477 | false | false | 0 |
| 19:45:06 | 900000478 | false | false | 0 |
| 19:45:43 | 900000477 | false | false | 0 |
| 19:45:43 | 900000478 | false | true | 0 |
| 19:46:20 | 900000477 | false | false | 0 |
| 19:46:20 | 900000478 | false | true | 0 |
| 19:46:57 | 900000477 | false | false | 0 |
| 19:46:57 | 900000478 | true | true | 2 |
| 19:47:35 | 900000477 | false | false | 0 |
| 19:47:35 | 900000478 | true | true | 0 |
| 19:48:12 | 900000477 | false | false | 0 |
| 19:48:12 | 900000478 | true | true | 0 |
| 19:48:49 | 900000477 | false | false | 0 |
| 19:48:49 | 900000478 | true | true | 0 |
| 19:49:26 | 900000477 | false | false | 0 |
| 19:49:26 | 900000478 | true | true | 2 |
| 19:50:03 | 900000477 | false | false | 0 |
| 19:50:03 | 900000478 | true | true | 0 |
| 19:50:40 | 900000477 | false | false | 0 |
| 19:50:40 | 900000478 | true | true | 0 |
| 19:51:17 | 900000477 | false | false | 0 |
| 19:51:17 | 900000478 | true | true | 0 |
| 19:51:55 | 900000477 | false | false | 0 |
| 19:51:55 | 900000478 | false | false | 0 |
| 19:52:32 | 900000477 | false | false | 0 |
| 19:52:32 | 900000478 | false | false | 0 |
| 19:53:09 | 900000477 | false | false | 0 |
| 19:53:09 | 900000478 | false | false | 0 |
| 19:53:46 | 900000477 | false | false | 0 |
| 19:53:46 | 900000478 | false | false | 0 |
| 19:54:11 | 900000477 | false | false | 0 |
| 19:54:11 | 900000478 | false | false | 0 |

</details>
