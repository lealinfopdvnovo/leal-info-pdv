# Abertura verificada R2 — 2026-12-06

## Relato
O proprietário informou que o mesmo aviso de PET indisponível persistiu ao usar o atalho solicitado. A causa no computador físico ainda não foi comprovada; não atribuir o problema ao usuário ou a arquivo antigo sem verificar.

## Ação executada
Acrescentada abertura `INICIAR_LEAL_INFO_PDV.exe` ao pacote, sem reconstruir ou alterar o núcleo R2. Confere SHA256 da DLL e do apphost no destino Universal; se necessário, executa somente o instalador R2 original conferido, sujeito às proteções já existentes. Corrige atalhos Universal da área de trabalho e do menu Iniciar e abre caminho absoluto. Produz `LEAL_INFO_ABERTURA_R2.txt` na área de trabalho com caminho, hashes e PID, sem consultar licença, serial, e-mail ou banco de dados.

Identificado que o instalador R2 criava apenas atalho de desktop. Esse fato é verificável; sua relação causal com o erro do proprietário permanece hipótese.

## Teste executado
Windows Actions: https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47677104124 — aprovado.
Instalação limpa pela abertura, tela real de ativação duas vezes, segunda abertura sem reinstalação, atalhos de desktop e menu Iniciar corretos e perfil anterior sintético preservado.
Reutilizados testes anteriores do núcleo R2; não repetida a compilação do PDV.

## Entrega e limites
Pacote `Leal_Info_PDV_Setup_Universal_Verificado.zip`, SHA256 `ce9105758e0fd1d58f52078e40986f10ee998ba39f41f09ed9b931cd302982c7`, contém a abertura e o instalador R2 original. Aprovação do computador físico permanece pendente. Nenhum feed, licença, instalação de cliente ou produção foi alterado; PR41 continua isolado.
