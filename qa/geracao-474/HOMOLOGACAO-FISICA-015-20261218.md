# Homologação física parcial — 015 LEAL INFO LOJA — 18/12/2026

Escopo: instalação existente 10.474, PET 015; não é migração do ambiente 474.

## Evidências físicas da loja

- Proprietário informou reinício do Windows e consulta do APK em 5G com PDV fechado, funcionando. Teste relatado pelo operador, não reproduzido pelo agente.
- Bandeirinha inicialmente não visível. Configurações da barra de tarefas mostraram entradas do notificador e sincronizador ativadas após ajuste de visibilidade; imagem 20261218-123823.webp (SHA256 9fe5ae246d477a0e56023d20418cfad31eb033dc82dc50ffa4b782c9847910f6).
- Ícone visível com tooltip “LEAL INFO PDV • Atualizações”; imagem 20261218-123903.webp (SHA256 365ca06c00c88500bc9382eb098e26c4d2ee1179dca196258448b6f4ac092516).
- Gerenciador de Tarefas, aba Inicializar: LealInfoPDV.Notificador, LealInfoPDV.PetOfferUniversal e LealInfoSync, todos habilitados; imagem 20261218-123938.png (SHA256 394210e73085416f7c7db5275d6df08168e061bdc58bf69c5a70983d8c11e15e). Habilitado não equivale a prova de recebimento de oferta.
- Capturas mantidas no histórico privado do proprietário; hashes acima identificam os arquivos consultados.

## Pendente

Receber uma oferta nova exclusiva 015 com PDV fechado, verificar notificação espontânea, instalação assinada, reabertura/versionamento e continuidade do APK. Confirmar reinício após ajuste de visibilidade, Wi-Fi, senha, digital, dados/licença/vínculo preservados. Oferta de teste no transporte atual depende de autorização específica; não publicar por este registro. O ambiente independente 474 ainda não está migrado; ver PREFLIGHT-015.md para bloqueios de rota, IAM e integração.

Nenhuma alteração de código, GLOBAL, PET produtivo, APK, Hotmart, Firebase, Cloudflare, licença, serial ou cliente reservado nesta etapa. Não aprovar 49675781108.

## Complemento — publicação e teste físico PET 015 v1.2

- QA Windows: [50299165058](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50299165058), commit c2b55cb34965db89d1519d5dfb87c1408bccf624, aprovado; carregamento 015 1.2, ausência de PET, recusa cruzada 010/014/016/017/001, host e fade em fixtures.
- ZIP aprovado SHA256 db6a2d78217bdcf1ae8861f5e7b7981b148dde069471690e650eb0ff29c6f573. DLL SHA256 1ef2908219449cc9a5dcfd143caf2cdd43e59500c14cb73c930c544cf7680ee7. Pacote inspecionado localmente com exatamente Pet.dll e manifest.json.
- Publicação autorizada [50300517677](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50300517677), commit 32b99db0f60ecbaa3e68883028a9fb4372a011eb, SUCCESS. Log: licença 015 e catálogo anterior 1.1 conferidos; catálogo 015 1.2 confirmado para 10.474. Aprovação obrigatória mantida e regra temporária da branch removida; política original pet-prod restaurada. Apenas registro de oferta 015 alterado, não licenças, GLOBAL, APK ou demais clientes.
- Proprietário relatou “chegou” após instrução de manter o PDV fechado e “redondinho” após instalar. Captura 20261218-130409.webp mostra GLOBAL 10.474 e PET 015 1.2 instalados, sem atualização disponível. Evidência física do recebimento/aplicação da oferta por bandeirinha, não migração do ambiente 474 independente.
- Proprietário informou que ainda há exposição momentânea do desktop na transição abertura/login. Fade físico não aprovado; teste sintético anterior não reproduziu o defeito observado. Não declarar correção dessa transição ou homologação integral. APK em 5G fechado já testado antes da oferta; repetir após instalação; Wi-Fi, senha, digital e dados restantes não confirmados nesta rodada.

## Encerramento da correção visual — PET 015 1.4 (18/12/2026)

- PET 1.3 GOLD: QA Windows [50305955260](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50305955260), pacote SHA-256 `79427e20cd2c7cce2644a7d0f3613ee0a349001b43e4bd0eac97804b166400e7`; publicação autorizada [50307131188](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50307131188), commit b0a9d9c9dac8a8c6ace6820727ffe173052b23f3, SUCCESS. Proprietário confirmou visualmente o botão dourado SINCRONIZAR CELULAR; relatou ainda uma piscada do desktop ao trocar para o login.
- PET 1.4: correção exclusiva em Profile.cs; preserva Gold e SyncPatch. QA Windows [50309084284](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50309084284), commit 10967cd2ad94d8e69f4d1d12861aaf4b63058187, SUCCESS. Log confirma abertura e login modais reais do núcleo de referência 10.474, janela de desktop sintética atrás da imagem, crossfade, liberação após login opaco, timeout e isolamento. Usuário/licença de QA sintéticos.
- Artefato 17231588420: ZIP SHA-256 `642aec2672b45c6398c1ac15179b5e971ad68ecec6349c7036d4fe10e85dbbf4`; DLL SHA-256 `73f82086f058ac51e49159824c8a8d9d665c6bbe73fb205d1a5781452774b6dc`. Inspeção local confirmou exatamente Pet.dll + manifest.json, 015, versão 1.4, API 1, faixa [10.474,10.475).
- Publicação expressamente autorizada [50310326909](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50310326909), commit 918d21bf8d0bdecf6735cd1679851bf315e4c1ca, SUCCESS. Catálogo 015 1.4 confirmado após conferir licença ativa e oferta anterior 1.3. Aprovação obrigatória mantida; remoção da regra temporária v1.4 comprovada. Sem alteração GLOBAL, APK, licenças ou outros clientes.
- Teste físico do proprietário: resposta “100%, QUAL O PROX PASSO” após instrução específica de verificar fade, com captura image(20261218-140241).webp mostrando GLOBAL 10.474, PET 015 1.4, ambas sem oferta. Registrar **fade e instalação 1.4 aprovados pelo operador**; o botão Gold havia sido confirmado na rodada 1.3. A tela mantém aviso “GLOBAL: Feed ainda não migrado ao contrato independente v2”.
- Homologação física do conjunto visual e da entrega PET 015 no transporte existente encerrada. Isso NÃO prova integração do ambiente novo 474, canal GLOBAL v2, rollback físico, nem repetição de testes APK Wi-Fi/5G/senha/digital após v1.4. Os testes anteriores do operador permanecem registrados, e a revalidação antes de migração é obrigatória.

**Marco:** 015 LEAL INFO LOJA é a referência física de apresentação e atualização PET da base 10.474; base congelada. 016 GELAMAQ e 017 ANGRA VIDROS permanecem apenas reservas. Não replicar DLL 015 em outras licenças: identidade e personalização são específicas.
