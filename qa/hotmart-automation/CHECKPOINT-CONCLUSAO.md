# Hotmart 37 — checkpoint de conclusão comercial

## Entregas efetuadas
- Instalador R3 original publicado em distribuição separada, sem reconstruir:
  https://github.com/lealinfopdvnovo/leal-info-pdv/releases/tag/hotmart-universal-r3
- Download permanente:
  https://github.com/lealinfopdvnovo/leal-info-pdv/releases/download/hotmart-universal-r3/Leal_Info_PDV_Setup_Universal_R3.zip
- ZIP SHA256: f5143eee88476ad1359b811f3aa9c80ee579edbe238917167e0f734612356043.
- EXE SHA256: cd78169e013a45a31963c9b465b9e094405822360c3b0d8008a14eb74c6f253c.
- Execução 47795408157: SUCCESS. Baixou o URL público final e conferiu o SHA256 novamente. O primeiro relatório de rascunho tinha URL untagged; já corrigido no script e no novo relatório.
- Release marcada prerelease e make_latest=false; execução confirmou que o latest anterior permaneceu igual. Feeds de clientes não foram alterados.
- offer.json aponta para esse download, mantendo releaseValidated=false até configuração e validação final.
- Worker gratuito já publicado conforme cloudflare/IMPLANTACAO.md. Bundle publicado ainda contém configuração anterior; fazer um único deploy final quando todos os segredos e testes estiverem prontos.

## Bloqueio comprovado por API — não repetir diagnóstico sem mudança de acesso
Execução https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47794545586:
- testIamPermissions HTTP 200.
- Disponíveis: firebaseauth.configs.get, firebaseauth.configs.update, serviceusage.services.get.
- Ausentes entre as permissões testadas: serviceusage.services.enable, iam.serviceAccounts.create, resourcemanager.projects.setIamPolicy.
- Gmail API: DISABLED.
- IAM API: DISABLED.
- Identity Toolkit: ENABLED.
Não foram lidos segredos, habilitadas APIs ou alteradas permissões nessa verificação.

## Impedimento de acesso administrativo
console.cloud.google.com e a interface administrativa alternativa em docs.cloud.google.com retornaram HTTP 403 no navegador. Falhas registradas internamente; não trocar fingerprint, rede ou usar rotas indiretas para contornar uma restrição.
É indispensável acesso administrativo legítimo e funcional para habilitar Gmail/IAM e provisionar a identidade dedicada. A credencial atual não tem essa autoridade.

## Ainda pendente para declarar 100%
- Identidade dedicada do banco; segredo da assinatura; Hottok; token interno.
- OAuth Gmail permanente com gmail.send e remetente lealinfopdvnovo@gmail.com.
- Validação de CPU do fluxo completo no Worker gratuito.
- Compra oficial de teste, emissão, entrega por e-mail, download, ativação e restauração final.
- Agendamento protegido da fila e conexão do webhook.
- Revisão e submissão Hotmart com confirmação do acordo no ato.

A autorização ampla do proprietário não substitui credenciais nem validação real. Não declarar concluído, vendas liberadas ou e-mail automático funcionando.
