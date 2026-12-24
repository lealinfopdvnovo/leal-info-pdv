# QA 474 • Etapa 07 • Aceite 02.6

Em 24/12/2026, Adriano aprovou as provas HTTPS de Aurora e Horizonte e a correção SQL Standard validada localmente.

## Evidência e limites do aceite

A [execução no Windows de QA](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51584679223) usou duas bandejas e bancos descartáveis com as janelas fechadas. Mesmo código, nomes distintos, acessos cruzados negados. Cada empresa reservou uma unidade e registrou uma única venda após reenvio, de 3 para 2. [Relatório e limpeza](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/blob/1777bb21503d1800aec22792f8a76a46384d7637/qa/474-loja26/PROVA-HTTPS-026.md). Sem instalação no PDV comercial. Gateway fechado, sessões recusadas, token revogado e segredo removido.

A execução conjunta terminou com falha na gravação Standard. O catálogo assinado chegou por HTTPS com 101 itens e a recusa preservou o banco. A .21 ainda contém a restrição antiga no INSERT. A [correção SQL](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/commit/a07395e99fa30ccff2511140dc7efc3ea11cfa2d) foi validada em SQLite local, fora do executável. Não houve nova prova HTTPS após a correção.

## Requisito do próximo candidato integrado

Preservar Windows 10.474.0.21 e APK 0.474.11-qa. Incorporar a correção acima e verificar a DLL efetivamente empacotada no espelho final isolado. Com Standard, conferir importação de um item novo, preço pendente, saldo zero, bloqueio de venda sem preço válido, deduplicação e preservação de ativos, inativos, preços e estoque. Manter permissões de operador e empresa, Plus e Pro. Anexar versão, hash e resultado antes da liberação. Validação ainda pendente.

Catálogos e Loja Virtual permanecem habilitados para Standard, Plus e Pro. A 02.7 autoriza somente avaliação de integrações externas. Sem implantação, contratação, alteração de GLOBAL, produção ou clientes.
