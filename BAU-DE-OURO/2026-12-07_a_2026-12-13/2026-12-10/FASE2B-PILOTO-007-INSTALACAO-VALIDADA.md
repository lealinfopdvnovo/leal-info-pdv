# Fase 2B · piloto PET 007

## Resultado observado no PC do proprietário

- Cliente de QA 007, PDV 10.469.0.15 e PET 1.1. A Central habilitou ATUALIZAR PET e, depois da instalação e da reabertura, mostrou PET • 007 — Instalado: 1.1.
- O Worker de QA com a correção do download foi publicado no [run 48466726882](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48466726882). O proprietário confirmou o download no log das 00:46:25 de 10/12/2026, horário de Angra dos Reis.
- O recibo das 00:47:25 ainda retornou 503 com código genérico. Instalação local e confirmação no painel são marcos distintos. A confirmação no painel está pendente.

## Candidato para o recibo

- POST /qa/pet/007/report recebe a versão 1.1 e o resultado instalado, com sessão do 007. O Worker verifica o manifesto assinado antes de atualizar o documento de QA.
- A gravação usa GET exato e PATCH condicional por updateTime em petQaPhase2B/007. Atualiza estado e recibo sem substituir o manifesto. O teste cobre conflito concorrente e recibo duplicado.
- O EXE mantém o recibo em memória após falha HTTP e o recria a partir do PET confirmado na próxima abertura. A Central só mostra a confirmação remota depois de o Worker aceitar a gravação.
- Commit `271b9bb0e41140327260ef5c355940202e565292`, [run 48467409256](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48467409256), artefato `16362609759`, SHA-256 `5abde9d61e373165b361294e8afe4dc9b73a527f46aaa76dcce96756f01476a1`. O candidato aguarda deploy do Claude.

## Validação pendente e reversão

Após publicar somente no Worker de QA, reabrir o PDV e confirmar POST /report com HTTP 204 e estado instalado em petQaPhase2B/007. Para voltar ao Worker anterior, selecionar o candidato 7a3de975 ou desabilitar PET_QA_ENABLED no QA. Isso não remove o PET já instalado localmente. GLOBAL 10.465, PETs existentes, releases R3/R4/R5 e Worker de produção ficaram fora da mudança.
