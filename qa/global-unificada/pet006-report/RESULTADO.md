# PET 006 v1.9 / APK 0.2.11

Proprietário confirmou em voz que o QR Code e a sincronização da versão 1.8/0.2.10 funcionaram, encerrando aquela homologação. Depois solicitou relatório de vendas por período e corrigir indicação de vínculo salvo enquanto o PC está desconectado.

Alterações: relatório abre calendários inicial/final, aceita um dia e permite Alterar período; servidor filtra limites inclusivos via intervalo SQL [início, dia após fim). Paginação/Atualizar mantêm o período. APK anterior continua recebendo relatório do dia se não informar período.

Estado conectado exige resposta autenticada recente do PDV, nunca apenas credenciais salvas. Sincronizar verifica ao abrir e a cada 10 segundos enquanto a tela está aberta; prova expira em 15 segundos. Retomar o app exige nova verificação. Falha temporária conserva vínculo e mostra desconectado; sessão explicitamente revogada/expirada (403/410 ao abrir túnel, modo novo pareamento local, rejeição autenticada do token) remove credenciais antigas e oferece novo QR. Timeout/503 não apaga vínculo. QR e confirmação ECDH preservados.

Fonte apps-clientes 441ae28332586b3b1adcc4ed07918108a1e3f63f.
CI APK 49048711968 e PET 49048711940 aprovados. Certificado APK fixo mantido; APK embutido validado por SHA-256.
CI SQL/estado 49048711989: SQLite real, primeiro/último dia, meia-noite seguinte excluída, pagamentos, período vazio e inválido; credencial salva não equivale a online, expiração de prova, reconexão e retorno ao app.
CI relay 49048711980: 7 testes, workerd real, binding, Java→C#→TCP, revogação reconhecida como SessionExpiredException. QR 49048711956 passou.
Pacote SHA-256 fbbde1a046f612696c58b1bd0facaec799f040231f2d90ef0dfaf53248771a1a; blob privado 46fd215e8051584a959c56e8e12e541d9550ff7b.

Escopo exclusivo homologação 006 Plus ativo / GLOBAL 10.470; catálogo origem 1.8 com compare-and-swap. Sem alteração de Worker, outros clientes, GLOBAL ou Hotmart.
Pendente: validar no aparelho do proprietário os dois ajustes novos.
