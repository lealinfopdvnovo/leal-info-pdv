# Auditoria APK — GLOBAL / PETs
Data do registro: 2026-12-14. Fase 1 aprovada pelo proprietário com os ajustes abaixo. Fase 2 iniciada; homologação da migração PENDENTE.

## Regra de execução
A GLOBAL 10.47x não pode ser alterada nesta tarefa: nenhum arquivo de execução, versão, publicação ou bandeirinha GLOBAL. A expressão anterior “GLOBAL 10.47x com recursos comuns” está revogada. Código compartilhado fica em PETs/Shared, sem identidade fixa. Entregas somente PET 1.x, pela bandeirinha de cada PET. Qualquer necessidade de alterar a GLOBAL exige parada e aprovação expressa.

## Evidência e limites
O proprietário homologou o 006. Isso não prova o fluxo posterior universal. O piloto usa PetProductionSession / X-Host-Key e relay leal-pdv-mobile-006-qa com PET_VERIFY; a expansão posterior usa /host-session e outro relay. Não usar essa expansão como base sem aprovação.
Fonte candidata localizada em leal-info-apps-clientes, branch qa/mobile-persistent-link-20261213, pet006/. A correspondência com o binário será conferida antes de mover código.
Pacote 006 1.15 recuperado: SHA256 c576f97649676d82694a0b8cf2dc8e91da05b5f0503134e203217ca0209cdf3c. Manifesto declara Pet.dll SHA256 f7e6bd6abbc91a12af8d40d3ec6c20407d3932157bcdd7a4f600ad7dadf72a29. A conferência independente e a origem do workflow são parte da Fase 2.
Referência confirmada expressamente pelo proprietário nesta sessão: PET 006 1.15 + APK 0.2.20. O APK 0.2.19 NÃO é a referência homologada aprovada. Foi recuperada a fonte exata do APK 0.2.20 pelo workflow 49177009755, commit 5823303b6a3d26c2313b796894382867e1805580. A preservação do caminho legado do 006 nessa versão não autoriza reutilizar /host-session nem o relay posterior. Hash do arquivo instalado fisicamente ainda não lido; hash do artefato de distribuição conferido. Não confundir APK embarcado antigo com atualização independente.

## Inventário do modelo de referência
Caminhos relativos à árvore móvel; versões exatas ainda devem ser fixadas por commit na Fase 2. Lista de componentes identificados, não declaração de inventário completo de produção.

| Componente / arquivos | GENÉRICO | ESPECÍFICO DO 006 a parametrizar |
|---|---|---|
| app/src/br/com/lealinfo/pdv/homologacao/MainActivity.java, Auth.java, Link.java, ConnectionState.java | interface, autenticação e estado | alias pdv006-v1, migração de preferências, endpoints |
| PairingQr.java, QrScanActivity.java, RelayConnection.java | leitura QR, conexão local/relay | QR LEALPDV\|1\|006\|, mensagens 006, rota/sala |
| AppUpdates.java, UpdateDownload.java, UpdateProvider.java | atualização assinada | endereço leal-pdv-apk-updates-006 |
| AndroidManifest.xml, app/res, app/assets | aplicação e recursos | nomes/links de piloto devem ser inventariados por versão |
| pet006/Pet006.cs | integração PET, botão SINCRONIZAR COM APK | identidade, metadados, id pet.006.sync.apk |
| pet006/MobileSession.cs | consultas e validação de licença | código 006, filtro Plus, integração com sessão PET |
| pet006/PairingStore.cs | persistência DPAPI | mobile-006-pairing.bin; LealInfoPDV/006/pairing/v1 |
| pet006/PairingQr.cs, PairingQrImage.cs, vendor/qrcode | geração QR | prefixo e código |
| pet006/RelayHost.cs | transporte e retomada | relay 006, sala 006, cabeçalhos |
| pet006/SyncAutostart.cs, SyncProcessLease.cs, SyncTray.cs, BackgroundPolicy.cs | segundo plano, exclusão entre processos | registro Run 006, mobile-sync-006, nomes de locks |
| pet006/background/Program.cs, SyncHost.csproj | host de consulta | config/identidade |
| pet006/FinancePeriod.cs, Pet.csproj, package.py | consulta e empacotamento | versão, identidade e manifesto |
| relay/worker.mjs, wrangler.json | salas e autenticação | Room006, X-Verified-006, PET_VERIFY e rota 006 |
| auth/core.mjs, worker.mjs, mail-gateway.mjs, mail-entry.append.js, deploy-mail.py, wrangler.json | autenticação/consulta de licença | endpoint auth-006; contrato real por versão |
| updates/worker.mjs, wrangler.json | catálogo/entrega APK | nome/endereço updates-006 |
| .github/workflows/mobile-*.yml, android-homologacao.yml, pet006-candidate.yml | build e verificações | pins, hashes e publicação do cliente |

Não publicar valores de chaves, tokens, seriais ou binding. Referências identificadas: GOOGLE_SERVICE_ACCOUNT_JSON, LEAL_FIREBASE_SERVICE_ACCOUNT, HOTMART37_CLOUDFLARE_API_TOKEN, PET_PROD_CLOUDFLARE_API_TOKEN, PET_PROD_HOMOLOGATION_ASSET_TOKEN, GMAIL_CLIENT_ID/SECRET/REFRESH_TOKEN, LEAL_SIGNING_KEY_PEM. Existência de nomes em fontes não comprova configuração ativa.
Firebase: novo-91da7436. Coleções identificadas: clients, activationKeys, licenses por cliente, hotmartOrders, system/clientCounter, companySyncSessions, petProvisioning. Regras ativas e permissões completas: PENDENTE.
Workers identificados: leal-pdv-mobile-006-qa, leal-pdv-pet-prod, leal-pdv-apk-auth-006, leal-pdv-apk-updates-006, leal-pdv-hotmart37. O relay posterior leal-pdv-mobile não é referência aprovada.

## Situação por PET
| PET | Evidência disponível | Falta confirmar |
|---|---|---|
| 001 | Loja; histórico PET 1.3 e personalizações | identidade/plano/versão/binários instalados/vínculo atuais |
| 002 | Sem inventário comprovado | inventário completo antes de aplicar |
| 003 | Consulta anterior: ativo Pro; compartilha e-mail com 007 | versão/binários/APK/vínculo atuais |
| 004 | Sem inventário comprovado | inventário completo antes de aplicar |
| 005 | Angra Vidros; Vidraçaria e personalizações; histórico PET 1.12 | inventário atual; preservar todas as personalizações |
| 006 | Modelo homologado pelo proprietário; PET 1.15; Plus | fonte versus binário, APK físico e regressão da migração |
| 007 | Pro; mesmo e-mail do 003; QR local relatado funcionando | piloto somente na Fase 3; versão aplicada e testes físicos |

## Ajustes obrigatórios aprovados
1. Antes de mover código, vincular fonte exata do 006 aos artefatos e hashes da produção PET 1.15 e APK instalado. Se divergirem, recuperar a fonte correta; não basear na expansão posterior.
2. Identidade sempre código do cliente + licença/serial assinada. E-mail não identifica empresa. Para múltiplas empresas, listar e selecionar; QR/login/relay vinculam pelo código.
3. Fora do escopo: fila de envio offline e WhatsApp no fechamento de caixa. Replicar o que o 006 já faz.
4. Ler os identificadores legados do 006 até confirmar migração. Não exigir revínculo silencioso. Parametrizar QR, arquivo DPAPI, contexto, autostart, alias, cabeçalho, sala e URLs.
5. Manter workers do 006 até migração; serviços novos por código; sem Blaze ou serviços pagos.
6. Plano exclusivamente da licença assinada via módulo PET: Standard bloqueia Cozinha/Motoboy/APK; Plus e Pro liberam. Testar Plus no 006 e Pro no 007. Sem alterar GLOBAL para obter isso.
7. Inventário completo de 001–005 antes da Fase 4; 002/004 bloqueados até evidência; preservar Vidraçaria 005.
8. Fase 5 reaproveita código reservado na compra, grava clients.name = PET <nome da empresa> ao aceitar serial, e completa consumidor petProvisioning para pasta/config referenciando PETs/Shared. Sem build por cliente ou mudança GLOBAL.

## Fluxo Hotmart observado e alvo
Código de reserva observado no worker: transação system/clientCounter, sequência de clientes e idempotência da compra; fulfillment cria cliente, licença, activationKey e pedido. companySync produz petProvisioning pendente. Consumidor até PET pronto não comprovado.
Alvo da Fase 5: compra reserva código → ativação valida licença/serial → identidade da empresa confirmada e clients.name atualizado → consumidor idempotente gera pasta/config e marca pronto → cliente recebe PET compatível pelo canal próprio. Nenhuma dessas alterações está autorizada para execução na Fase 2.

## Ordem e testes
Fase 2: conferir referência → PETs/Shared e config 006 → testes equivalência → parar e entregar relatório/roteiro.
Fase 3: piloto 007 → parar e aguardar confirmação.
Fase 4: inventário e implantação individual dos demais.
Fase 5: automático Hotmart e cliente fictício de ponta a ponta.
Roteiro por cliente: instalação APK; identidade; QR local; QR Internet; consultas de vendas/produtos/financeiro; bloqueios de plano; reinício/retomada; desvincular/revincular; recusa cruzada; atualização pela bandeirinha PET.
Testes físicos, 4G/5G, reinício Windows e bandeirinha não observados permanecem PENDENTES. /health e build verde não aprovam ponta a ponta.

## Rollback
Preservar pacote assinado anterior, hashes, config e vínculo protegido; manter endpoints antigos. Evitar migração destrutiva. Se o atualizador recusar downgrade, preparar PET corretivo de versão superior com comportamento anterior. APK exige assinatura compatível e respeito ao versionCode; não prometer downgrade sem teste.
Cada entrega informa paths/diffs, razões, versões PET, hashes antes/depois, GLOBAL intocada, rollback e pendências.
