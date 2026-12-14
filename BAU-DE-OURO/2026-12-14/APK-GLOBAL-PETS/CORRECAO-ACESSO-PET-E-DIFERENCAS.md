# Correção do acesso PET por licença — 14/12/2026

## Publicado
- Canal PET: commit 9160aebb28786dd5c9162856c1a1f7fb4a417d02; run 49214152243; worker leal-pdv-pet-prod versão 52ba2c70-1bc5-467d-9cb2-846cf9749241.
- Removida lista fixa de clientes do roteamento. A sessão passa a depender da assinatura RSA-PSS válida, código e binding email/serial, revisão, plano, cadastro ativo, chave habilitada e ausência de aposentadoria.
- DistributionProfile deixa de ser requisito de autorização do servidor. Não é permissão de assinatura nem substitui os controles acima.
- Fluxo legado também consulta cadastro ativo/aposentadoria/revisão antes de aceitar licença.
- Emissor manual: commit 3f50bedaf2a8f2c3ef85926ce67699d9f92a5995; run 49214091512; Hosting sites/novo-91da7436/versions/2d5be0b87668a350.
- Novas emissões email/serial incluem DistributionProfile universal-v1; upgrades de plano também. Hotmart já emitia esse campo, fonte fulfillment.mjs verificada.
- Nenhuma conta paga, worker por cliente ou alteração de GLOBAL 10.470/APK 0.2.20.

## Evidência real
Run 49214347433 / job 151401179297:
- /host-session 200; /clients/009/pet/session/email 200.
- oferta PET 009 2.1 HTTP 200.
- download real HTTP 200 e SHA256 igual ao manifesto assinado.
- cadastro dos aposentados 004/006/008 inactive e retirementStatus aposentado; sessões recusadas 403.
- credenciais 009 contra rota 007 recusadas 403.
- Testes locais e CI usam assinatura RSA-PSS real com chave efêmera: códigos 009/010/011/014/123456789 sem allowlist, assinatura inválida, plano/revisão/serial divergentes, expiração e aposentadoria.

## Limitação no PC: ainda pendente
A licença 009 já emitida não tem DistributionProfile. CompanySync.GetPetEnrollmentAsync da GLOBAL instalada exige esse campo; portanto a prova HTTP do runner NÃO prova que a bandeirinha apareceu no Windows. O emissor corrigido está aberto no cadastro 009 mas a chave privada está bloqueada por inatividade. É necessário o proprietário desbloquear emissão para gerar revisão assinada preservando código/email/serial/plano. Não houve alteração de licença existente nesta rodada. Importar apenas a licença pode ainda exigir reativação com as mesmas credenciais para recriar o enrollment local; verificar no PC antes de prometer resultado. Nenhum banco deve ser apagado.

## Comparação PET 1.15 x PET 2.1
Base: aedfc1565e67fa511da4f31546784ee54fd9fa58/pet006.
Não são idênticos apenas com botão e código trocados:
1. Namespace/classes compartilhados; identidade/caminhos/registro Run/locks/pasta APK e título vêm de MobileConfiguration.
2. Plus-only passou a Plus ou Pro (Standard continua sem sincronização).
3. QR v1 virou v2. Formato: LEALPDV|2|codigo|modo|rota|PIN. Não transporta literalmente o envelope da licença nem serial; a checagem da licença é no PC/relay, e o email é conferido no pareamento.
4. Relay piloto006 virou leal-pdv-mobile/clients/codigo. PetProductionSession.GetAsync usado pelo piloto foi substituído no RelayBearer por POST /host-session email+serial+clientCode, token validado e cache com expiração.
5. Requisições do celular precisam trazer clientCode correspondente (QR v2).
6. Entropia de proteção local mudou de pairing/v1 para pairing/v2. Não há migração implementada do vínculo antigo; não aplicar no 006 como preservação de vínculo. 006 está aposentado.
7. APK embutido mudou de recurso update/25.apk para update/31.apk: bytes do APK 0.2.20 homologado, sem recompilação do APK. Essa diferença existe mesmo que o celular modelo já estivesse no 0.2.20.
8. Desenho do celular e gradiente amarelo/dourado, substituindo ícone informativo.
9. Log do tipo da exceção ao abrir sincronização; detalhe completo somente sob SYNC_TEST.
10. Empacotamento compartilhado, metadados de identidade/versão estampados, manifesto assinado vinculado ao destinatário; compilação não é por cliente. O pacote publicado 009 não deve ser enviado a outro código.
11. Arquivos auxiliares da biblioteca QR adicionados ao conjunto de compilação. A lógica de consultas/financeiro, bandeja, processo de segundo plano, retomada e heartbeat permanece derivada do 1.15; equivalência de execução física ainda não homologada.

## Rollback
- Servidor: versão anterior registrada no artefato pet-license-access-rollback (16717764388), arquivo before-deployments.json. Reimplantar versão anterior do mesmo worker se necessário.
- Emissor: Firebase Hosting permite voltar à release anterior; registro de origem é preservado no histórico do Hosting. Não restaura licenças já assinadas automaticamente.
- Oferta 009: suspender petProdHomologation/009 sem apagar pacote ou banco. Não apagar AppData do cliente.
- PENDENTE: bandeirinha real, instalação Windows, QR local/Internet, celular 4G/5G, consulta com PDV fechado, reinício do Windows.

## Atualização às 01:51 (Brasília)
Proprietário desbloqueou emissão. Gerada e registrada nova revisão assinada para 009 pelo painel corrigido, preservando email, serial e plano Plus. Run 49214347433 tentativa 2 / job 151403488361 confirmou DistributionProfile universal-v1, assinatura válida, revisão consistente, sessão/oferta HTTP 200 e download real com SHA256 correto. Aposentados e acesso cruzado continuam recusados. Não foi instalado nada remotamente no Windows. Atualização da licença local e eventual recriação do enrollment protegido continuam dependentes da instalação existente; não afirmar bandeirinha visível sem evidência do PC.
