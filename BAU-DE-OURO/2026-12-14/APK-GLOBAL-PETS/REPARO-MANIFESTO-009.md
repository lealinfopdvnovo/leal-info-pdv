# Reparo inicial do PET 009 — 14/12/2026

Evidência do PC: atualizador falha antes de oferecer atualização porque falta C:\Program Files\LEAL INFO PDV\Extensions\PET\manifest.json. A prova de download no servidor não prova instalação no PC.

Instalador Reparo_PET_009_2.1.exe contém somente Pet.dll e manifest.json extraídos do pacote 009 2.1 já publicado, sem recompilar a DLL. Não instala nem modifica GLOBAL, APK ou banco. Exige EXE local versão 10.470 e ausência tanto de manifest.json como de Pet.dll; não sobrescreve outro PET. Destino padrão C:\Program Files\LEAL INFO PDV. Fechar PDV antes de executar.

Build final 49216076187, commit 8087fc96a76570bf87133cdaa7ff49a322c298d6. SHA256 EXE fdd3e97d3431a5bb313285b4bab4c3101a0ab094a73097a55f3b341c03ea4ee6. Artefato 16718633699. SHA256 DLL 337abdb68dfacd0dcf46bcf3f89439e2c4f77bb30a7870f6d94c1e800d995f23.

Teste Windows com executável de fixture: primeira instalação passa, manifesto presente, DLL hash confere, segunda instalação recusada, arquivo canário de dados permanece idêntico. Isso não é teste do PDV real, SQLite real ou do APK.

Rollback: com PDV fechado, renomear somente Extensions/PET para Extensions/PET-desativado (se esse destino não existir). Retorna à ausência de PET; não alterar AppData nem banco.

PENDENTE no PC 009: instalação, carregamento do botão, atualização local da licença/enrollment, QR, consultas Wi-Fi/4G e autostart. Não afirmar sincronização 100% com base neste reparo.
