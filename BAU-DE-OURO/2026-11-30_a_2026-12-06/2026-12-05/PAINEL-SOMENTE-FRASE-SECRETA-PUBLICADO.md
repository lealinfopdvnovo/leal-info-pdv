# Painel do vendedor — somente frase secreta

Data: 2026-12-05, America/Sao_Paulo (execução UTC 2026-12-06).

Pedido do proprietário: retirar a exigência de arquivo de chave no painel e usar apenas a frase secreta.

Ação publicada no painel existente https://novo-91da7436.web.app/licencas/index.html:
- Removidos o seletor de arquivo .pem e o botão de proteger/importar chave.
- Agora a emissão é liberada pela frase secreta com o botão LIBERAR EMISSÃO.
- Confirmada previamente a existência da chave cifrada no Firestore protegido. A mesma chave e os mesmos parâmetros cifrados foram conferidos antes/depois e permaneceram iguais.
- Não houve geração/troca de chave de assinatura, alteração das licenças existentes, mudança de regras de acesso, GLOBAL/PET ou instalação de clientes.
- Login de vendedor, bloqueio por inatividade e verificação da chave de assinatura continuam ativos.

Publicação e verificações: https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47585556897 — SUCCESS.
Código: 075f6076bb45f10d4c53b7d71957a297103763aa.
Hosting: sites/novo-91da7436/versions/8996ca013a774094; anterior preservado: sites/novo-91da7436/versions/01729981c884a72e.
Somente /licencas/app.js e /licencas/index.html alterados; demais sete caminhos mantidos por hash, inclusive /track.html.
JavaScript validado; todos os controles referenciados existem; arquivos publicados conferidos byte a byte. Artefato 15960341622, SHA-256 95502f3dab54af8017b80719c5a6c9538a2bebaebe793876163cacee35415e86.

A etapa 1 segue pendente da emissão e validação de uma licença real para o e-mail informado pelo proprietário. Não confundir esta simplificação publicada com a conclusão do setup. Autenticação/desbloqueio do vendedor ainda dependem da interação segura do proprietário; nunca solicitar a frase no chat. Etapas 2 e 3 continuam aguardando autorizações separadas.
