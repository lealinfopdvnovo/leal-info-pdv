# APK 0.2.26 — origem confirmada e impacto da geração 474

17/12/2026. Consulta somente leitura. O commit Android anteriormente não encontrado foi localizado em outro repositório: lealinfopdvnovo/leal-info-apps-clientes, branch qa/apk-licenca-20261216, commit 1d88eccf2e304e7c2eaa674f7cb84133bf152aa7 (Run all APK 0.2.26 tests after UI version fix). Ver https://github.com/lealinfopdvnovo/leal-info-apps-clientes/commit/1d88eccf2e304e7c2eaa674f7cb84133bf152aa7.

Arquivos verificados nesse SHA, em app/src/br/com/lealinfo/pdv/homologacao/:
- MainActivity.java: app inicia verificação de atualização via onResume e timer de 60s. Login, QR, biometria e atualizador têm controladores distintos.
- Auth.java: origin fixa leal-pdv-apk-auth-006.../auth/v3/; resposta confere clientCode, binding e token; biometria guarda sessão vinculada. Não substituir por Firebase email isolado.
- Link.java: preferências separadas por código + binding (exceção legado 006); QR divergente rejeitado. Vínculo existente precisa permanecer na migração 015.
- RelayConnection.java: origin legado 006 e universal leal-pdv-mobile.../clients/{client}; roteamento atual não distingue geração.
- AppUpdates.java: origin fixa leal-pdv-apk-updates-006; GET /version.json sem identidade, GET /apk/{version}.apk; verifica SHA, tamanho, package, versão e assinatura do APK instalado. Não tem mecanismo de seleção individual no catálogo atual.
- UpdateDownload.java, PairingQr.java, BiometricVault.java e app/AndroidManifest.xml consultados. Manifesto confirma versionCode 37, versionName 0.2.26. Package br.com.lealinfo.pdv.homologacao; manter chave Android correspondente, nunca criar assinatura substituta.
- Workflow Android original preservado e nenhuma alteração no repositório Android.

## Consequência para entrega exclusivamente pelo próprio aplicativo
O APK 0.2.26 só conhece o canal antigo e consulta oferta sem enviar identidade. Não é tecnicamente possível selecionar 015 individualmente usando a consulta existente sem mecanismo adicional. Não alterar o canal atual nesta etapa. Antes da migração, preparar versão-ponte compatível universal (mesmo package e certificado), com rotas antigas como padrão conservado e seleção de ambiente autorizada pela licença assinada do servidor, não pelo código digitado; manter sessões e dados antigos e permitir transição do 015 apenas com vínculo autenticado. A publicação dessa ponte no canal existente afetaria potencialmente qualquer instalação que consulte o catálogo, mesmo mantendo compatibilidade, e exige homologação e aprovação explícita própria. Alternativa para futuros 016+ é canal inicial específico 474 de fábrica, sem interferir em instalações existentes; não resolve sozinha o 015. Não publicar, desativar, migrar, reinstalar ou alterar canal sem aprovação.

Testes físicos: digital/senha, QR Wi-Fi/4G/5G, PDV fechado, reiniciar Windows, atualização in-app e rejeição cruzada devem ser realizados após integração. A homologação 015 fica para 18/12/2026 na loja (conforme proprietário). Nenhum APK compilado nesta rodada.
