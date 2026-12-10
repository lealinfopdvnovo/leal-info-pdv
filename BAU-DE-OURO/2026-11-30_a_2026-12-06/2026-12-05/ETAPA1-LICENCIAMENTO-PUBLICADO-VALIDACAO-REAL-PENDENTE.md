# ETAPA 1 — licenciamento e-mail + serial publicado

Data: 2026-12-05 (America/Sao_Paulo).

## Autorização

O proprietário autorizou executar e finalizar somente a etapa 1. Etapas 2 (primeiro provisionamento PET) e 3 (setup final) não estão autorizadas nesta sequência; pedir autorização separada após concluir a anterior.

## Publicação feita

Painel existente: https://novo-91da7436.web.app/licencas/index.html

Execução: https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47582402097 — SUCCESS.
Código de publicação: c6f447a805c3d960eaa427d580e9953d16118e44.

- Hosting novo: `sites/novo-91da7436/versions/01729981c884a72e`.
- Regras novas: `projects/novo-91da7436/rulesets/23a39f53-edac-4a91-957c-84f48285551e`.
- Somente app.js, index.html e activation-model.mjs em /licencas foram alterados.
- Configuração Hosting e outros seis caminhos mantidos por hashes imutáveis, incluindo /track.html, página raiz, configuração Firebase e CSS.
- Regras anteriores preservadas; foi acrescentada somente a coleção de consulta exata activationKeys.
- GLOBAL/PET, canais, instalações de clientes e dados operacionais não foram modificados.
- Chaves RSA, cadastros existentes e emissão de licença antiga preservados.

## Testes reais do serviço publicado

Consulta exata: HTTP 200. Listagem pública, leitura da chave de assinatura e escrita pública: HTTP 403. A sonda descartável usou conteúdo deliberadamente inválido como licença e foi removida. Não declarar isso como licença real validada.

Bytes servidos dos três arquivos novos conferidos com os revisados. DOM do painel publicado contém E-mail + serial (novo PDV) e o campo e-mail.

Artefato 15958089957, SHA-256 `bdbc718da0d81bd369fd6aec85b190f639144a911e417d9d50a63c1ee75c72bc`.

## Reversão preservada

Hosting anterior: `sites/novo-91da7436/versions/d261d4c36c1a7961`.
Regras anteriores: `projects/novo-91da7436/rulesets/4eb519c7-b588-4a91-b2a8-5cc60a55ab78`.
Snapshots e nomes de versões estão no artefato privado. O publicador recupera as versões anteriores se a verificação da publicação falhar. Nenhuma reversão foi necessária na execução aprovada.

## Pendência que impede declarar a etapa 1 concluída

Emitir e validar licença real do proprietário. O painel está na tela normal de login do vendedor; é necessário entrar na conta e desbloquear a chave privada de assinatura com a frase secreta, sem enviá-la no chat. E-mail da licença real da Loja foi solicitado ao proprietário. Não foi emitida licença com chave sintética para uso real e não foi alterado cadastro de outro cliente.

Aguardar essa autenticação e a identificação do e-mail, concluir a validação real e somente então pedir autorização da etapa 2. Não iniciar PET/setup por causa da publicação do site.

## Continuidade

Fonte publicada encontra-se em `qa/email-license/cloud` do projeto 37, branch `qa/licenca-email-serial-37-20261205`, PR #41. O publicador conserva os arquivos do Hosting que não pertencem a /licencas. Não usar o antigo deploy de public/ na raiz sem preservar a página raiz e track.html.
