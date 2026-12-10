# Fase 2B · piloto PET 007 concluído

## Resultado validado em QA

- Cliente de QA 007, PDV 10.469.0.15 e PET 1.1. A Central habilitou ATUALIZAR PET e, depois da instalação e da reabertura, mostrou PET • 007 — Instalado: 1.1.
- O Worker de QA com a correção do download foi publicado no [run 48466726882](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48466726882). O proprietário confirmou o download no log das 00:46:25 de 10/12/2026, horário de Angra dos Reis.
- A oferta apareceu apenas para o cliente 007. O pacote PET 1.1 foi baixado do repositório privado, passou pela verificação de assinatura e foi instalado pelo fluxo atômico. O rollback foi testado e preservou a versão anterior na falha de preparação.
- O recibo inicial das 00:47:25 retornou 503. Após o deploy da correção no [run 48468010120](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48468010120), o Claude confirmou nos logs que o POST das 00:55:58 aceitou o reenvio pendente e registrou o recibo de instalação. O POST das 00:59:17, após reabrir o PDV, foi aceito como duplicado sem nova gravação. Horários de Angra dos Reis.

## Correção do recibo publicada no QA

- POST /qa/pet/007/report recebe a versão 1.1 e o resultado instalado, com sessão do 007. O Worker verifica o manifesto assinado antes de atualizar o documento de QA.
- A gravação usa GET exato e PATCH condicional por updateTime em petQaPhase2B/007. Atualiza estado e recibo sem substituir o manifesto. O teste cobre conflito concorrente e recibo duplicado.
- O EXE mantém o recibo em memória após falha HTTP e o recria a partir do PET confirmado na próxima abertura. A Central só mostra a confirmação remota depois de o Worker aceitar a gravação.
- Commit `271b9bb0e41140327260ef5c355940202e565292`, [run 48467409256](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48467409256), artefato `16362609759`, SHA-256 `5abde9d61e373165b361294e8afe4dc9b73a527f46aaa76dcce96756f01476a1`. O Claude publicou este candidato no Worker de QA.

## Teste visual do PET 1.2 aprovado

- Em 10/12/2026, no EXE de QA `10.469.0.16` do cliente `007`, o proprietário confirmou o download pelo botão **ATUALIZAR PET** às **01:21:19** e a confirmação da instalação às **01:22:14**, no horário de Angra dos Reis.
- O botão **TESTE PET** apareceu no fim da barra superior, sem ícone. Ao clicar, mostrou “Botão de teste do PET 007 — instalado pelo canal PET.” O proprietário aprovou o teste visual.
- Evidências: [build do EXE de QA](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48470097975) e [release privado PET 1.2](https://github.com/lealinfopdvnovo/leal-info-pdv-pets/releases/tag/pet-qa-007-v1.2).

## Reversão

Para voltar ao Worker anterior, selecionar o candidato 7a3de975 ou desabilitar PET_QA_ENABLED no QA. Isso não remove o PET já instalado localmente. GLOBAL 10.465, PETs existentes, releases R3/R4/R5 e Worker de produção ficaram fora da mudança.

## Próximos passos

1. Levar a Fase 2B à produção com o Worker e o instalador R6, após revisão das mudanças e aprovação da publicação.
2. Conferir o fundo dourado do fade do Standard no pacote de QA 10.469.0.12 e encaminhar a inclusão no R6 após aprovação visual.
3. Evoluir o formato de PET de produção para aceitar um ícone declarativo no pacote assinado e uma posição configurável para o botão na barra superior.
