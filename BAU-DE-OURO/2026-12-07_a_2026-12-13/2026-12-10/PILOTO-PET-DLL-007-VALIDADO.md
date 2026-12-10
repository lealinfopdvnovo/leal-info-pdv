# Piloto PET DLL 007 validado de ponta a ponta

Em 10/12/2026, o proprietário homologou na loja, com a licença real do cliente 007, a sequência **PET 1.0 → 1.3 → 1.4** pela bandeirinha do Windows. O PDV usou o mesmo EXE de QA **10.469.0.19**, sem reinstalação. A GLOBAL permaneceu em **10.469**.

| Atualização | Resultado confirmado na loja |
| --- | --- |
| PET 1.0 → 1.3 | A bandeirinha ofereceu a atualização. O PDV baixou, instalou e reabriu com o **LOGOUT** vermelho. O Worker registrou o recibo às **10:40:49**, horário de Angra dos Reis. A consulta seguinte informou `installed=1.3` e `core=10.469`. |
| PET 1.3 → 1.4 | A bandeirinha entregou a atualização no mesmo EXE. O PDV reabriu com o botão **TESTE PET**, com ícone e imediatamente antes do **LOGOUT**, que continuou vermelho. |

## Correções homologadas

- A receita do piloto removeu a lista fixa `'001','002','003'` do aplicador PowerShell embutido. O aplicador valida códigos de 3 a 9 dígitos e exige correspondência com o `TargetClientCode` do pacote. Pacotes assinados anteriores usam `Identity` como campo de destino. O build verificou o SHA-256 do recurso embutido e testou a aceitação do 007 e a rejeição do 006 para o mesmo pacote.
- O notificador original (`Notifier.exe` e `UpdateNotifierHost.cs`) voltou a funcionar no QA, com a bandeirinha e o aviso **Nova atualização**. O registro e a pasta do notificador do piloto têm identificação própria. A ação **Instalar** chama o fluxo PET de download, verificação, aplicação e reabertura.
- A mensagem de falha exibe o motivo retornado pelo aplicador, incluindo o detalhe do log de recuperação quando disponível. O fluxo trata também tempo limite e cancelamento da elevação do Windows.

## Evidências

- Build Windows e teste do aplicador no EXE 10.469.0.19. [GitHub Actions](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48556010096)
- Publicação privada do PET 1.3 para o 007. [GitHub Actions](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48476252733)
- Assinatura, publicação privada e registro do PET 1.4 no canal QA do 007. A publicação usou o EXE e o Worker já em operação. [GitHub Actions](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/48559590320)
- O teste desta página foi confirmado pelo proprietário na loja. O [registro anterior da Fase 2B](FASE2B-PILOTO-007-INSTALACAO-VALIDADA.md) documenta os testes preliminares com PET 1.1 e 1.2.

## Planejamento futuro para a GLOBAL unificada

**Status: planejamento registrado. Implementação e publicação dependem de autorização expressa do proprietário.**

1. Mapear no código da GLOBAL unificada os pontos de encaixe para incluir o aplicador genérico, a API de configuração dos botões e o notificador original.
2. Definir o provisionamento de PETs direcionados aos novos clientes Hotmart. A licença determina a identidade, e o pacote assinado deve corresponder ao cliente, à versão da GLOBAL e à API PET.
3. Preparar, quando autorizado, uma homologação isolada que cubra oferta pela bandeirinha, download, verificação, aplicação, reabertura, recibo e recuperação em falha. Incluir tentativa de pacote de outro cliente e regressão para os PETs 001 a 005 antes de propor publicação da GLOBAL.
