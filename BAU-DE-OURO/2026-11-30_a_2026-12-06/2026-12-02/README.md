# 2026-12-02

## PDV Standard / Hotmart e instalador universal

- **Pedido:** venda com pagamento único, licença vitalícia, instalação limpa e entrega de licença e download por e-mail. O planejamento daquele dia previa identidade comercial fixa apenas no login e reativação após reinstalação. [Planejamento original](https://github.com/lealinfopdvnovo/leal-info-pdv/commit/68f1a174c3a4935c21f4fd6d130df3396ca8d2a0).
- **Ação e teste:** a execução [47016633215](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47016633215) passou em Windows com primeiro cadastro, restauração ZIP, licença e seleção de canal com dados de teste, instalação e proteção de reinstalação. Produziu um artefato de QA.
- **Teste do canal real:** a execução [47022435672](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47022435672) baixou o artefato, mas falhou na etapa conjunta de download do canal real, verificação do hash e contrato de primeira instalação. Os artefatos das duas execuções foram criados à noite no dia 02 em Brasília, já no dia 03 em UTC.
- **Publicação e pendências:** artefato de QA disponível no Actions. Liberação comercial, fluxo Hotmart ponta a ponta e atualização real GLOBAL/PET ainda sem aprovação naquele ponto.
