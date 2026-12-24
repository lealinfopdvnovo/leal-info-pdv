# QA 474 • Espelho privado .23/.13 • 24/12/2026

Resultado parcial. Sem aceite físico. [Execução privada 51607224881](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51607224881), commit 99543f119f388ae5b2cc7c4d60043820e11937b6. Horários de Brasília.

- 11h44min40s. Início do limite da janela única. Implantação concluída às 11h44min45s.
- O GET Standard devolveu o catálogo esperado com correspondência byte a byte. A primeira consulta de situação da Aurora, POST /474/v1/p03/status, devolveu HTTP 404 às 11h44min58s. A causa desse 404 ainda não foi demonstrada. O verificador esperava a disponibilidade do catálogo e fazia uma única tentativa da consulta P03.
- Não houve confirmação de saldo inicial, importação Standard pelo verificador, reserva, baixa, contratação, renovação ou prova física de direitos anteriores. O cenário comercial completo Standard segue pendente, mesmo após eventual êxito do verificador.
- Restauração do Worker fechado e retirada dos três recursos temporários concluídas às 11h45min08s. Às 11h45min27s, seis verificações com os acessos da janela retornaram 404. O token QA474-Espelho23-2412 foi revogado na Cloudflare.
- Proposta para nova autorização específica: verificar a prontidão de todas as rotas antes de liberar a prova física. Repetir somente as consultas de leitura por tempo limitado, sem repetir transações, registrar a etapa exata da resposta e encerrar automaticamente em caso de falha. Preservar o par e as provas anteriores. Não abrir outra janela com esta autorização.

Após aprovação do proprietário no GitHub Mobile, o segredo CF_474_MIRROR23_TEMP_DEPLOY foi excluído. A ausência foi verificada após recarregar o ambiente qa474-alert-build. Sem reabertura ou recompilação do par.
