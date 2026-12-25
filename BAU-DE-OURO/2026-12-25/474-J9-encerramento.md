# QA 474 J9 — 25/12/2026, Brasília
Execução 51847639847, job 160292800117, revisão cfe4b408ac60f502aaccf650c5e1f9b5d0001c99. Assinatura e hash da licença confirmados. Consulta HTTPS da licença 404 e depois 200. GET autenticado lab/measure recebeu 404 às 18:04:01. A mensagem READY foi emitida antes desse GET e é inválida para atestar prontidão. Causa do HTTP 404 não determinada. Terminal, registro Android, envio sintético e ACK não executados. Sem alteração nos binários .32/.17 ou fechamento de caixa.
 
CLOSED474 18:04:05 e CLEAN474 18:04:07. Etapas de restauração e encerramento local concluídas. No Chrome, removidos token QA474-FCM-V9, segredos LI474_DOC32J9 e LI474_FCM_V9 e permissões condicionais QA474-v9-envio e QA474-v9-worker. Preservados papel original de leitura, conta QA e configuração Google original. Sem nova janela.
 
Correção offline fae0a288b8129f40717980851e0f60e2d0b88072 em qa/474-fcm/j9/preflight9.py. Apenas GET de inicialização com até quatro tentativas antes do READY, verificando estrutura e prazo. Quatro cenários sintéticos locais passaram. Sem implantação ou novo teste físico. Nova janela somente após novo PRONTO. Nenhuma alteração GLOBAL, produção ou Hotmart.
