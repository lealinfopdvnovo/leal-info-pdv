# QA 474 • Etapa 07 • Aceite técnico da Prioridade 01

Em 23/12/2026 (Brasília), Adriano Leal dos Santos aprovou tecnicamente os catálogos por segmento no Windows 10.474.0.15, a atualização real por HTTPS sem recompilar, os testes automatizados e a limpeza confirmada. APK 0.474.11-qa preservado.

## Evidências e limites

- Na .14, o proprietário comprovou fisicamente a importação dos 100 produtos de Papelaria e a deduplicação na segunda tentativa. Restauração dos bancos confirmada por SHA-256.
- Na .15, o módulo C# recebeu por HTTPS a revisão assinada com 101 produtos de Papelaria, antes 100. O hash recebido coincidiu com a origem. A prova usou Aurora Plus no Worker temporário leal-pdv-474. Pro e Standard foram avaliados em ambiente controlado. Não houve nova prova física da interface da .15.
- No SQLite descartável, “Não” preservou o hash do banco. “Sim” inseriu somente LI000785, com preço pendente e saldo zero. Venda bloqueada e repetição sem duplicatas. Testados cache válido e rejeição de versão antiga, adulteração, acesso indevido e escrita remota.
- Janela encerrada, sessão anterior recusada, token revogado e segredo temporário excluído. Limpeza aceita pelo proprietário.

[Relatório técnico](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/blob/39b7115d9464afd49e039b17569e1714405c9147/qa/474-catalogos15/resultado.md) · [Compilação QA](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51479164772) · [Prova HTTPS](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51483081569)

## Arquivos privados preservados

| Arquivo | SHA-256 |
|---|---|
| Setup_LealInfo474_10.474.0.15_QA.exe | 95e49220ee71fc229b112a73b53e87e0994a62acb78604f0bd0246044ba65bff |
| LealInfo474_Windows_10.474.0.15_QA.zip | 39430e624e28c74e97a43bee56653c8f16044f7d2cf53a3caa843df24b19e030 |
| QA474_10.474.0.15_Evidencias.zip | 107b40887048de28a3a0493d96f39facd4398f914208fce6895a765778aca8d3 |
| LealInfo474_Integrado_0.474.11-qa.apk | 65e05a0fd193919ab9356ac7a8e1797f0e2f7d37152c4460a0a4838d0a5e9aa9 |

## Pendências obrigatórias antes da publicação comercial

1. Implantar e validar distribuição permanente autenticada e somente leitura dos catálogos. A janela temporária de QA foi encerrada.
2. Formalizar a custódia definitiva da chave privada de assinatura dos catálogos pelo proprietário, com recuperação segura e verificada. O instalador Windows mantém assinatura exclusiva de QA.

O aceite técnico não autoriza publicação, transbordo, alteração da GLOBAL, produção ou clientes. Prioridade 02 limitada à apresentação do plano para aprovação.
