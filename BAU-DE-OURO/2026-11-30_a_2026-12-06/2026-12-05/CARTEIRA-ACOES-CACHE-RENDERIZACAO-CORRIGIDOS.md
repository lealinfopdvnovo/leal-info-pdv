# Carteira — correção do carregamento da coluna Ações

Relato do proprietário: após atualizar, o cabeçalho Ações aparecia, mas o botão EXCLUIR não.

Correção publicada: URL versionada de app.js e client-wallet.mjs e Cache-Control no-cache/must-revalidate restrito a /licencas/**, para impedir a combinação de HTML novo com JavaScript antigo. Cache é uma hipótese para o relato; o navegador do proprietário não foi inspecionado.

Verificação adicional: execução do módulo real do painel em DOM de laboratório com SDK e clientes descartáveis. Confirmados EXCLUIR na quinta célula de cada linha, exclusão/restauração pelos botões e preservação dos campos de licença. Três testes existentes da carteira também passaram. Não foram usados cadastros reais nesses testes.

Publicação/validação: https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47587193765 — SUCCESS. Código d7badf3bf8c47efea20f133d09fd6d285828435d. Arquivos publicados conferidos byte a byte e cabeçalho Cache-Control efetivo verificado por HTTP. Artefato 15960374720, digest sha256:bf14cd9857110774dca4b3ff5f5df8fc246f4b0a28bfc9428ee1efebc7e4c7cf.

Orientação: atualizar o painel e deixar Mostrar em Clientes na carteira. Clientes excluídos contém RESTAURAR apenas quando há cadastro excluído.

Chave cifrada e cadastros reais preservados; GLOBAL/PET e etapas 2/3 intocados. Etapa 1 ainda depende da assinatura/validação da licença real pelo vendedor autenticado.
