# GLOBAL 10.470 e PET 007

## Homologação informada pelo proprietário

A GLOBAL 10.470 foi instalada limpa em Program Files com licença E-mail + serial do 007. O PET 1.4 entrou na primeira instalação. Os PETs 1.5, 1.6 e 1.7 chegaram pela bandeirinha e foram instalados. O 1.6 mostrou LOGOUT azul. O 1.7 voltou à cor padrão do LOGOUT e exibiu TESTE PET. [Instalador homologado](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48671381782)

O catálogo de homologação informado é `petProdHomologation/007` na versão 1.7, asset `862903652`. O proprietário também confirmou a revisão do commit `eab7d9f`, que vincula a política de clientes à licença ativa e trata `InvalidDataException`. [Run do catálogo](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48677400430)

Segundo o relato da homologação, o Worker passou a verificar licença RSA-PSS por WebCrypto, gravar por commit com precondições, verificar o manifesto ECDSA com PEM em texto e registrar rejeições com observabilidade. O ruleset `84646cb9` autorizou o GET exato de `activationKeys/{id}` para o UID do Worker.

## Rodada GLOBAL 10.470

O proprietário confirmou que o 006 Hotmart ativou em instalação limpa como Standard, sem PET. No 007, a revisão Standard → Pro do painel foi importada com sucesso e o PET seguiu autorizado. [Painel de licenças](https://github.com/lealinfopdvnovo/leal-info-pdv/commit/5d549cd)

| Item | Alteração na candidata |
| --- | --- |
| A | Bandeirinha repete a oferta pendente após três minutos. O PDV renova a oferta a cada dois minutos. |
| B | HTTP 409 conclui o recibo pendente. O resultado é lembrado para a mesma instalação. Falhas transitórias de recibo têm intervalo de dez minutos. Company-sync evita chamadas sem pendências e tem intervalo de recuperação. |
| C | PET 007 1.8 para teste, com LOGOUT padrão e sem TESTE PET. O catálogo permanece na versão homologada anterior. |
| D | Código e evidências reunidos nesta entrada. |
| E | Consulta exata de activationKeys da mesma ativação ao abrir o PDV e a cada dez minutos. Exige assinatura do vendedor, mesmo código e revisão superior. Mantém o cadastro e o PET. Reabrir o PDV depois do atendimento atualiza o menu do novo plano. |
| F | Setup encerra somente processos da instalação. Desinstalador remove a pasta do programa e preserva os dados do cliente em %LOCALAPPDATA%\\LealInfoPDV. |
| G | A animação de AJUDA vem da implementação Angra e roda para todos os planos quando AJUDA está visível e a janela está ativa. A GLOBAL evita executar um segundo coach se o PET legado já estiver autorizado a exibi-lo. |

[Código para revisão](https://github.com/lealinfopdvnovo/leal-info-pdv/compare/76d6232eb76fbce2b02e8c267cb739cf4b0d36b1...93120b3f62b5eb70dbbf9d30f359bd44b85329c8) · [Composição e testes Windows](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48687129495)

O Windows executou o autoteste da bandeirinha, a conferência dos estados HTTP do recibo, os testes de sessão legada e de autorização do 006 e 007, além da compilação e conferência dos pacotes PET. O teste instalou a GLOBAL em Program Files, reinstalou sobre uma instalação existente preservando um PET de teste e os dados locais, encerrou um processo de teste do notificador e removeu a pasta do programa incluindo os estados de instalação inicial e atualização do PET.

[Instalador GLOBAL 10.470 para teste](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48687129495/artifacts/16475771427). O ZIP inclui o SHA-256 do EXE. A ativação real do 006, a atualização de uma instalação real e a conferência da animação no 005 ficam para o proprietário. A entrega desta rodada ficou nos commits e artefatos do GitHub Actions.
