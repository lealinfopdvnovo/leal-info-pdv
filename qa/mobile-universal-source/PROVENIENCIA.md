# Origem do fonte recuperado

O fonte foi recuperado do workspace universal-work, commit local 19cd337cfbbcbe713162a61f647e3ad8d2750af9. Não foi reconstruído por descompilação. A correspondência binária com a DLL do instalador ainda está pendente. Esta cópia é para auditoria e não constitui uma compilação reproduzível completa. Faltam conferir dependências QR e o recurso background/host.zip.

Artefato de referência 16701569884, execução 49176813594.

SHA256 do ZIP conferido localmente: ab6c631217745ffbbe16535af64e055f77f2222b527235675bf6127a00918f2c.
SHA256 do instalador conferido localmente: 5175da1ea8b0c160213b9877f54dace4ea4ef227cc0c0e1a1abbfc97d167d168.

## Contrato observado

MobileSession.RelayBearer chama CompanySync.GetPetEnrollmentAsync por reflexão e envia JSON com email=Item1, serial=Item2 e clientCode=ClientCode(). O valor do serial é enviado como retornado pelo cadastro de ativação, sem normalização neste método. ClientCode é obtido por PetProductionSession.TryIdentity a partir da licença ativa. O código exige Plus ou Pro e administrador no processo interativo.

POST https://leal-pdv-mobile.lealinfopdvnovo.workers.dev/host-session, Content-Type application/json, timeout de 30 segundos. EnsureSuccessStatusCode transforma qualquer status HTTP sem sucesso em exceção. A janela captura Exception e mostra uma mensagem genérica, sem registrar a etapa. Em sucesso confere clientCode, activationId, formato do token e expiração antes de abrir a sala e WebSocket. O token é reutilizado até 30 segundos antes da expiração. Nenhuma credencial é incluída neste documento.
