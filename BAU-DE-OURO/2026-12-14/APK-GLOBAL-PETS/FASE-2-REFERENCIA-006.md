# Fase 2 — referência fixada antes da extração
Registro: 2026-12-14. Este documento comprova procedência dos artefatos; não aprova funcionamento físico.

O proprietário confirmou explicitamente: a homologação foi feita com **PET 006 1.15 + APK 0.2.20**. A hipótese de usar 0.2.19 foi descartada.

## PET 006 1.15
Fonte: [aedfc1565e67fa511da4f31546784ee54fd9fa58](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/tree/aedfc1565e67fa511da4f31546784ee54fd9fa58/pet006).
Build: [49165500411](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/49165500411), artefato 16697896234.
Publicação anterior: [49166557078](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49166557078), job 151247326335 confirma pacote, commit e build de origem. Catálogo utilizado: petProdHomologation/006. Não confundir o nome do catálogo com um teste físico executado nesta sessão.

| Objeto | SHA-256 recalculado |
|---|---|
| ZIP externo do artefato | d70f82f1f51dc50f7432cb604bb271d00788ea34d35d37f33c2f38f347f0dba1 |
| pet-006.zip interno | c576f97649676d82694a0b8cf2dc8e91da05b5f0503134e203217ca0209cdf3c |
| Extensions/PET/Pet.dll | f7e6bd6abbc91a12af8d40d3ec6c20407d3932157bcdd7a4f600ad7dadf72a29 |

Os três hashes conferem respectivamente com a API de artefatos, log de build/publicação e manifesto interno. O log de checkout confirma o commit aedfc156. Portanto foi comprovada a cadeia fonte → build → artefato → pacote publicado, sem depender de uma cópia local não versionada. Não foi executada recompilação reprodutível bit a bit.
A árvore temporária antiga startup-work tinha arquivos divergentes/ausentes; por isso as fontes usadas no candidato foram recuperadas diretamente do commit fixado.

## APK 0.2.20
Fonte: [5823303b6a3d26c2313b796894382867e1805580](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/tree/5823303b6a3d26c2313b796894382867e1805580).
Build: [49177009755](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/49177009755), artefato 16702301926, versionCode 31.
APK: 944596 bytes; SHA-256 d783df2c7e84d2bcb9b93c26a62fe7dd44effa41b60c5ebbf9be9f9cbc567f1c.
Certificado SHA-256 c9477b4a0a4155f718f9ab052d8df2858c5fb84b897fa2ccb9c089beaedacae5.
Hash do APK recalculado a partir do pacote do canal e conferido com o log de distribuição. Hash externo do artefato: 03b185850281ada5b5546bfa437e79c2651fef31babe4168c313b1001ea9ffa6.
A leitura direta do APK instalado no celular é PENDENTE; esta conferência é do artefato distribuído e da confirmação do proprietário.

### Caminho do 006 dentro do 0.2.20
- PairingQr.java aceita QR v1 somente para 006 e mantém universal=false.
- Link.java mantém alias pdv006-v1 e lê vínculo antigo sem os campos adicionais de cliente/binding quando a conta atual é 006.
- RelayConnection.java usa o endpoint legado quando universal=false e o código é 006.
- O transporte novo /clients/{code} do relay posterior não é usado como referência para a extração.
- Auth.java, Link.java, PairingQr.java e RelayConnection.java diferem do 0.2.19. Não apresentar essas versões como equivalentes.
- Fonte 0.2.19: fc85eba410eeeddfcbf7171792f49b3dffdf82eb; APK SHA-256 8fec9b3c0dea0c06bc3c9f657ed43b6a1e807db9e07c4ede470713ea1504bb08, apenas referência comparativa.

## Ícone da sincronização
O fonte comprovado do PET 1.15 já contém NotifyIcon com texto “LEAL INFO • Sincronização APK” em pet006/SyncTray.cs e no host background/Program.cs. A extração mantém esse comportamento. Isso comprova presença no código de referência; não comprova quando o ícone ficou visível no computador do proprietário. Não foi criado novo atalho nem alterado o notificador GLOBAL nesta tarefa.

## Limites de aprovação
A procedência dos binários está conferida. Compatibilidade de uma nova DLL, atualização pelo notificador, 4G/5G e retomada no PC real exigem os testes da Fase 2. Workers ativos e APK 0.2.20 não foram republicados. Nenhuma implantação no 007 ou demais PETs foi feita.
