# Carteira de clientes — EXCLUIR e RESTAURAR

Pedido: permitir excluir um cadastro da carteira do painel de licenças do projeto 37.

Publicado em https://novo-91da7436.web.app/licencas/index.html.

- Botão EXCLUIR em cada linha, com confirmação que informa a preservação da licença e do histórico.
- Exclusão lógica por walletArchived; não apaga clientes, não revoga licenças e não reutiliza código do cliente.
- Filtro Clientes excluídos e botão RESTAURAR.
- Apenas metadados da carteira são atualizados quando o proprietário usa o botão. Assinaturas, e-mail, serial, plano, revisões e histórico preservados.
- Nenhum cliente real foi excluído/restaurado pela automação para testar o recurso.

Testes: 3 aprovados (excluir/restaurar preservando dados de licença; clientes antigos/inativos visíveis; rejeição de cadastro inexistente ou código inválido), JavaScript/controles verificados e arquivos publicados conferidos byte a byte.

Execução: https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47586399421 — SUCCESS.
Código: 719079e7d8e02cc8c4339868018e4122275d15d7.
Hosting: sites/novo-91da7436/versions/2c749c6fea90aea1; versão anterior preservada sites/novo-91da7436/versions/8996ca013a774094.
Artefato 15959984296; digest sha256:9d1accc1394a776b02e5d4c6fb1c271c26dd261cb3d1e14e18c6e9a3eed0b668.

A chave cifrada de assinatura permaneceu idêntica. Páginas de fora do painel, regras Firestore, GLOBAL/PET, feeds, dados dos clientes e APKs não foram alterados. Uso da frase secreta preservado. Etapas 2 e 3 não iniciadas. Validação de licença real da etapa 1 continua pendente de autenticação/desbloqueio seguros pelo proprietário.
