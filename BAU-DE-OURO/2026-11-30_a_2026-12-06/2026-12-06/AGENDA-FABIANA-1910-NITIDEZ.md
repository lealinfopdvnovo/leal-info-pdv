# Agenda da Fabiana 1.9.10 — opacidade do dourado

2026-12-06. Print do proprietário mostrou texto apagado na 1.9.9. Causa confirmada na fonte: Paint reutilizado herdava alpha 0x48 da moldura ao pintar as letras. O shader dourado agora restaura alpha 255 antes de desenhar. Sombra reduzida, mesma fonte e layout.

APK Agenda_da_Fabiana_1.9.10.apk, versionCode 30; Library ID libfile_1e718526435c819192d193d093ab7cbc. SHA256 0ff3a7e15926efce0683b7413059e2034373ba6beeea0f802e56c61d65131ca4. Download: https://chatgpt.com/library?file_id=libfile_1e718526435c819192d193d093ab7cbc&account_id=personal

Verificado: compilação, assinatura original v2/v3, alinhamento, redefinição de alpha no DEX efetivamente entregue e fonte/web idênticos à 1.9.9. Confirmação visual no celular pendente. Nenhuma nova prévia foi apresentada como prova de renderização Android.

Fonte privada completa: libfile_3d390f729a748191bd555d20a78695ff, versão 27. Instalar por cima sem desinstalar; package e assinatura preservados. Sem alteração em PDV ou Hotmart.
