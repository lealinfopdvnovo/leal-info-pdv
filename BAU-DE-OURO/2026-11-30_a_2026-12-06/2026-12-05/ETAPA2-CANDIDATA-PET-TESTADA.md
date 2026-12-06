# Etapa 2 — primeiro PET após ativação, candidato testado

## Pedido e autorização
O proprietário autorizou executar a etapa 2 em ambiente isolado: obter o PET autorizado após a ativação e testar a instalação nova, preservando produção. A autorização não inclui publicar feeds ou avançar automaticamente à etapa 3.

## Ação feita
Candidata GLOBAL no modelo 37, ramo qa/licenca-email-serial-37-20261205, pasta qa/pet-provisioning. Reaproveitadas a receita modular validada, ativação por e-mail/serial, primeiro acesso e mecanismo de atualização existente. O código novo só é aplicado à cópia descartável do núcleo no runner.

Adicionado primeiro provisionamento estritamente ligado à licença assinada. Canal exclusivo do cliente, limites e hash de download, schema/compatibilidade, identidade/versão do manifesto e metadados do DLL são conferidos antes da ativação. PET existente nunca é substituído por este caminho. Novo cliente só ganha permissão para sua identidade assinada; inativos explícitos, inclusive 004, continuam negados. Sem fallback para PET da Loja/Casa.

Instalação atômica com helper no executável protegido, sem executar PET elevado. Diário e confirmação do processo original; recuperação na próxima abertura após interrupção arquiva o módulo pendente e retorna ao estado anterior sem PET. Banco/licença/backups não são substituídos. A migração por cápsula e os workers anteriores permanecem preservados.

## Testes e evidências
Execução final: https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47599696378 — SUCCESS. Commit de código: 6e6b1074f90cdcd66d440242739eb202b8c0faf6.

23 verificações: ordem compilada de ativação/primeiro acesso/provisionamento/loader; bloqueio antes da ativação; cliente novo vinculado somente à sua licença; proteção do inativo 004; feed ausente e de outro cliente; GLOBAL incompatível; hash adulterado; ZIP com caminhos ou dados proibidos; binário Loja disfarçado como outro cliente; estágio byte a byte do módulo 001 recompilado pela receita; carregamento pelo loader real de PET sintético 999; confirmação de saúde; preservação de arquivos; não sobrescrita do PET existente; crash de processo e recuperação com arquivo de evidência preservado.

Artifact: 15966208257. SHA-256 do ZIP: 3b6458c6f896a614934c02562a579d611604c4f16f7f91b633414ea4320e0990.

Limites: transporte de teste em processo, com formato de URLs HTTPS oficiais; não foi um download operacional dos canais reais. Testado loader real com módulo sintético; não é homologação completa de instalador/UAC/login no computador do proprietário. DLL Loja foi recompilado pela receita existente, sem alterações nas fontes personalizadas; não é comparação com o binário de uma instalação física atual.

## Publicação
Somente código candidato e documentação no Git. Nenhum servidor, feed, release, licença, banco ou instalação de cliente foi modificado. GLOBAL oficial e Loja 10.468 preservados. Nenhum setup comercial entregue nesta etapa.

## Bloqueio real e próximos passos
Os canais independentes consultados no Windows retornaram HTTP 404 para 001, 003 e 005. Sem canais compatíveis, o primeiro provisionamento operacional deve recusar o download; não usar o pacote de outro cliente. A implementação da candidata passou em isolamento, mas a distribuição comercial ainda não está liberada.

É necessário preparar os pacotes/canais corretos para homologação e executar a etapa 3 do instalador sob autorização separada. Publicação de produção permanece proibida nesta autorização. No caso de compradores novos, a entrega do backend continua com petProvisioning=pending até existir um PET próprio autorizado; não há geração automática de uma personalização inventada.
