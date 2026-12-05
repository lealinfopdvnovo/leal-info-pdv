# Loja 001 — reparador do ciclo de licença 10.445 → 10.463

05/12/2026. Escopo: instalação específica enviada pelo proprietário; nenhum feed ou cliente existente alterado remotamente.

## Evidências recebidas
Setup enviado corresponde ao artefato de 04/12 com serial SMBIOS. DLL instalada 10.445: SHA256 dc806b744634d844d47cec65c4319bce22bcedfe1ba618bf25f40147a3ed6007. journal.json confirma Channel GLOBAL, Version 10.463, Phase Recovered, PackageSha256 4e9206eaf98cbdbdec01abfa30b4aa200aa0caebae65cb997fe38cc3b3656fcd; recovery-error.log: Updated PDV did not confirm real startup. Logo a atualização retornou à DLL original. Incompatibilidade hardware/MachineGuid reproduzida em QA.

## Implementação
Branch qa/loja-ativacao-apos-update-20261205. Commit d4a490ed9cb297226dd4698b3b67dd1eb2184d8b. Reutilizada receita histórica GLOBAL 10.463 com feeds imutáveis; correção de resolução de identidade licenciada, preservação da opção de primeiro cadastro/backup que já existia no setup e argumento de validação silenciosa --check-license-loja. Recursos nativos do notificador e worker transacional preservados byte a byte. Validada assinatura RSA, vínculo ao hardware ou algoritmo legado deste PC, cliente 001, plano Pro e pagamento único sem vencimento. Nenhuma licença é reemitida pelo reparador.

Reparar_Licenca_Loja_001.exe exige exatamente os três hashes da instalação 10.445 recebida e estado transacional concluído. Salva/verifica cópia dos três arquivos do programa em .reparo-licenca-backup-*; instala somente EXE/DLL/deps, valida como usuário original e restaura os três se a validação falhar. Não copia/apaga banco, backups, arquivos PET nem network.license. Recusa outra versão, incluindo Loja 10.468, antes de substituição. O core local passa a 10.463 corrigida; isso não é publicação GLOBAL nem alteração de feed.

## Testes e entrega
Windows: https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47530170996 — job 145705342526 success. Teste negativo no setup exato: licença inválida recusada, restauração byte a byte dos três arquivos, licença/banco/backup sentinelas intactos. Teste positivo usa cópia QA temporária com chave pública de teste; licença vitalícia Pro/001 emitida no runner, reparo aceito, arquivo de licença e banco preservados pelo reparador e processo real produziu health.json com nonce, PID e Version 10.463 corretos. Cópia QA/chave privada não são distribuídas; EXE entregue mantém chave pública original. A primeira execução de QA encontrou resultado de saída inadequado após recusa; corrigido e retestado antes da entrega.

EXE 10661303 bytes, SHA256 93e381cf22631f7d03ada61d285253069fba56181f24defb69bbcb50fedf6be9. Artefato 15936803243. Somente reparador da instalação identificada; não é setup universal comercial. Teste no PC físico da Loja e validação de sua licença real ainda dependem da execução/confirmação do proprietário. Nenhum feed GLOBAL/PET foi publicado e nenhuma instalação foi alterada remotamente.
