# GLOBAL 10.470 e PET 007

## Homologação informada pelo proprietário

A GLOBAL 10.470 foi instalada limpa em Program Files com licença E-mail + serial do 007. O PET 1.4 entrou na primeira instalação. Os PETs 1.5, 1.6 e 1.7 chegaram pela bandeirinha e foram instalados. O 1.6 mostrou LOGOUT azul. O 1.7 voltou à cor padrão do LOGOUT e exibiu TESTE PET. [Instalador homologado](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48671381782)

O catálogo de homologação informado é `petProdHomologation/007` na versão 1.7, asset `862903652`. O proprietário também confirmou a revisão do commit `eab7d9f`, que vincula a política de clientes à licença ativa e trata `InvalidDataException`. [Run do catálogo](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48677400430)

Segundo o relato da homologação, o Worker passou a verificar licença RSA-PSS por WebCrypto, gravar por commit com precondições, verificar o manifesto ECDSA com PEM em texto e registrar rejeições com observabilidade. O ruleset `84646cb9` autorizou o GET exato de `activationKeys/{id}` para o UID do Worker.

## Próxima rodada do PDV

| Item | Escopo |
| --- | --- |
| A | Reexibir o aviso da bandeirinha enquanto a oferta PET continuar pendente. |
| B | Descartar o recibo pendente quando o servidor responder HTTP 409. |
| C | Remover TESTE PET na próxima versão do PET 007. |
| D | Consolidar no Baú o resultado da rodada e as evidências de validação de A–C e E. |
| E | Buscar e aplicar automaticamente uma revisão superior da licença na mesma ativação, sem pedir serial de novo ou exigir importação. Validar assinatura, identidade e revisão antes de substituir a licença local. Preservar PET, cadastro e dados. |

## Painel de licenças

A mudança manual de plano para licenças E-mail + serial está preparada para revisão. O painel grava licença, cadastro e histórico em uma transação, mantém serial e `publishedActivationId` e bloqueia rebaixamentos. Até a implementação do item E, a entrega é pelo arquivo `.leallicenca` via **IMPORTAR LICENÇA DO VENDEDOR / RENOVAÇÃO**. O Hosting aguarda autorização para publicar. [Commit para revisão](https://github.com/lealinfopdvnovo/leal-info-pdv/commit/23be37489247a3394ed2496a668fdffd2a37e722)
