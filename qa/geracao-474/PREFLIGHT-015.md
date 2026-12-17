# 474 — preflight de migração do 015 (LEAL INFO LOJA)

Data: 17/12/2026. Escopo exclusivamente QA. 016 GELAMAQ e 017 ANGRA VIDROS são reservas, sem licença/ativação. Não liberar nenhum canal.

## Evidência da instalação de origem

- Receita 10.474: [09e61c748c7c50241607c95b4e8c11cf10302098](https://github.com/lealinfopdvnovo/leal-info-pdv/commit/09e61c748c7c50241607c95b4e8c11cf10302098), workflow `.github/workflows/universal-proximos-installer-qa.yml`. SHA-256 do EXE de QA já existente, lido localmente: `1c5f4568f2a917ca90d57fdaa8d622adda74852c8226dd233e298788d6d6ce4f`. Não foi executado, reconstruído ou distribuído nesta etapa.
- PET 015 1.1: [f8de304da6fcc5b1d02069a66d72f30e02b7ecdd](https://github.com/lealinfopdvnovo/leal-info-pdv/commit/f8de304da6fcc5b1d02069a66d72f30e02b7ecdd), [run 50133120478](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50133120478). ZIP real auditado somente leitura: `666c14a9de04e332169a1b02f72fe8cab04fe3616f7fee80ed59e5dc33c00d4c`; contém exclusivamente Extensions/PET/Pet.dll e manifest.json. SHA da DLL confere com manifesto `1f17190e271009afee6935d8df41e1ebdd03f816336291f56b09005b2ecf3ca8`; Identity e TargetClientCode 015, API 1, versão 1.1, faixa [10.474,10.475). Isso comprova identidade do artefato conhecido, não a versão instalada no PC ou assinatura de oferta atual.
- `qa/universal-proximos/helper/Program.cs` (receita acima), linhas 150–207: helper valida hash da DLL comum, licença assinada e notificador; a cada 30s, quando PDV fechado e bandeirinha ativa, chama por reflexão PetProductionSession.GetAsync e PetProductionOffers.QueryAsync do núcleo, usando chave pública e fingerprint embutidos. O PET individual não fornece a rota desse helper.
- `qa/global-unificada/prepare.py` linhas 129–148 e 215–219: compõe PetProductionRoute com origem leal-pdv-pet-prod e rota clients/{code}/pet/version.json; PetProductionOffers consome essa rota (arquivo homônimo na receita). Portanto o helper atual não consulta o novo contrato POST /474/v1/catalog/PET.
- `qa/clean10471/shared/MobileConfiguration.cs` linhas 9–12: origem leal-pdv-mobile, RelayOrigin por código. MobileSession.cs POST /host-session; RelayHost.cs conecta /host. Separadamente, APK 0.2.26 ainda usa auth/relay e feed de atualização legados.
- `qa/pet-015/profile/Profile.cs` e `SyncPatch.cs` do commit PET 1.1: patch exige licença 015 Plus/Pro + administrador + MainForm e núcleo assembly 10.474.0.0, verifica hash do host antigo e do núcleo, substitui exclusivamente LealInfoSync.dll no host local e faz backup/rollback em caso de falha. Não troca a rota do helper PET, nem a rota no núcleo, nem o APK. Esse patch não é migração 474 completa.

## Critério de bloqueio e proposta

Não confundir base numérica 10.474 já instalada com ambiente independente 474 em produção. Não há prova de uma transição completa apenas via PET atual. Não criar manifesto fictício, trocar chaves/URLs a quente ou redirecionar canal compartilhado. Preservar 015 operacional no legado durante QA.

Proposta a avaliar separadamente: preparar em branch QA um adaptador de transporte comum capaz de usar o novo contrato assinado, incluindo helper fechado, consulta/apply/rollback e desktop sync, sem distribuir alteração do núcleo protegido. Avaliar opção de entrega compatível com o binário existente e, se exigir novo núcleo, apresentar impacto e obter autorização específica antes disso. A API antiga não deve ser alterada sem autorização; qualquer ponte tem de ser limitada por licença/ativação assinada, não apenas código. APK precisa de auth, relay e catálogo novo integrados antes de emitir ticket de migração; jamais ativar só metade e deixar celular sem sincronização. IAM do Firebase 474 permanece pendente (403). Não emitir ticket, trocar licença, gravar dados produtivos ou mexer em 34/37.

## Testes

`preflight/pet015_audit.py`: auditoria somente leitura; tamanho, caminhos exatos, schema e hashes fixos do ZIP real; nunca extrai, executa, conecta ou grava em instalação. Saída deliberadamente migration_ready=false. Execução local com artefato real acima: aprovada. `test_pet015_audit.py`: 10 testes locais, incluindo 014/016/017 cruzados, arquivos inesperados, core, licença, traversal, link, duplicata, adulteração de DLL/manifesto e pacote não reconhecido; aprovação de fixture sintética nunca implica migração. Workflow QA [50184304394](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/50184304394) SUCCESS, commit bd6b8b42b3f5956f735b9a18ed2fe529c52ec7b4. Logs dos jobs Windows 154764943879 e Ubuntu 154764944502 confirmam 10 testes em cada, etapa e job aprovados. Sem EXE ou APK gerado; nenhum teste físico da migração.

## Homologação física 015 — 18/12/2026, loja

Primeiro registrar versão da GLOBAL, PET e APK realmente instaladas, e testar a base existente sem migrar:
1. PDV fechado, reiniciar Windows, verificar bandeirinha e aviso (quando houver oferta de QA autorizada) sem abrir PDV.
2. Confirmar login, fade e ESC, conferir versão pela tela de componentes.
3. APK: senha e digital, QR antes/depois, Wi-Fi e dados móveis, consulta com PDV fechado e após reinício. Não desvincular ou alterar senha/serial para mero teste.
4. Só após transporte 474 real disponível, aprovação separada e plano de rollback comprovado, homologar transição com 015. Recusa cruzada (016/017) em simulação, nunca ativar cliente reservado.
5. Confirmar banco, licença, vínculo e integridade da GLOBAL antes/depois; suspender se houver regressão. Não divulgar como homologado enquanto qualquer requisito estiver pendente.

GLOBAL 10.470/10.474, clientes reais, Hotmart, ambientes antigos, APK em produção e execução 49675781108 não foram alterados nesta etapa.
