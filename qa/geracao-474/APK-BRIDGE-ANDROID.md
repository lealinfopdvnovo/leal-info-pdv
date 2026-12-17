# Integração da guarda de migração na fonte Android — 17/12/2026

- Repositório lealinfopdvnovo/leal-info-apps-clientes, branch nova qa/geracao-474-apk-bridge, base exata 1d88eccf2e304e7c2eaa674f7cb84133bf152aa7 (APK 0.2.26, versionCode 37). Nenhuma alteração na branch publicada.
- app/src/br/com/lealinfo/pdv/homologacao/Route474.java: verificador de prova assinada, copiado da branch QA PDV.
- Route474Bridge.java: guarda Android. Respostas legadas que não contenham route474 e sem marcador de migração continuam no fluxo original. Se houver prova 474 (inclusive inválida) ou marcador comprometido, proíbe uso de endpoint legado; não ativa rota 474 enquanto o transporte não estiver integrado. Não escreve preferências, não apaga vínculo, não modifica senha/digital, não tem chave real. Chave confiável futura deverá vir de asset público validado; ausência/incompatibilidade falha fechada.
- Auth.java: três pontos de guarda — login por senha (antes de atualizar Auth/vault), confirmação de sessão (antes de ação protegida), login biométrico (antes de alterar sessão). Ao bloquear, preserva credencial/vínculo em disco e limpa somente sessão/conexão em memória quando necessário. QR, Link.java, RelayConnection.java, AppUpdates.java, pacote e manifesto não modificados.
- testes route474 e compile Java Android (sem aapt, dex, apksigner, upload ou distribuição), workflow .github/workflows/geracao-474-android-bridge-qa.yml.
- Run 50178044887 SUCCESS, job 154743297127: logs confirmam 19/19 testes Java, quatro testes Node aprovados, validação estática do fluxo biométrico e atualização, e ANDROID_JAVA_COMPILE_OK_NO_APK. Compilação completa das fontes Java com SDK Android 35, sem APK, sem emulador ou homologação física.
- Limites: não existe transporte 474 de auth/relay/catalogue real conectado. A guarda é deliberadamente inerte para legado e bloqueia migração enquanto pendente. Ainda necessário IAM 474 (HTTP 403 antes), autenticação de migração, roteamento no Android completo, catálogo e pacote assinado; não publicar ponte no canal compartilhado sem aprovação específica. Não gerar outro instalador EXE ou distribuir APK.

Links: https://github.com/lealinfopdvnovo/leal-info-apps-clientes/tree/qa/geracao-474-apk-bridge e https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/50178044887

015 LEAL INFO LOJA: homologação física amanhã, 18/12/2026. 016 GELAMAQ e 017 ANGRA VIDROS apenas reservas. Ambiente 474 isolado; GLOBAL, ambiente legado, APK em produção, licenças e clientes não modificados.
