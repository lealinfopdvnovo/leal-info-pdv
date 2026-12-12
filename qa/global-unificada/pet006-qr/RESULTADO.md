# PET 006 v1.8 / APK 0.2.10 — QR Code

Autorizado pelo proprietário em 12/12/2026 para evitar digitação do acesso e PIN.
Escopo: somente homologação 006 Plus ativo em GLOBAL 10.470; catálogo anterior 1.7, CAS obrigatório.

- Fonte privada apps-clientes: 728e994f045d74b9f4d1a6b7f938b20de88698f1.
- Build APK: 48938148775, versionCode 21, certificado fixo preservado, assinatura v2/v3 validada.
- Build PET: 48938148753, identidade 006, versão 1.8, APK incorporado conferido por SHA-256.
- Teste QR: 48938148791, 16 round trips C#→ZXing/Java, quatro rotações, zeros iniciais, 15 payloads inválidos rejeitados.
- Regressão relay: 48938148845, 7 testes unitários e workerd real incluindo HTTP service binding, WebSocket, TCP C#/Java, reconexão e revogação aprovados.
- ZIP imutável SHA-256: ed1f04157a1e7ea2e18e71c02f639e0b81560ec711f5ddc83f2f62206547ee07; blob privado 15193d9736abf52e08a0cea70b39b46be9abac27.

QR local em memória: LEALPDV|1|006|R ou L|acesso ou IP privado|PIN. Sem licença, serial ou bearer.
Validade de cinco minutos continua imposta pelo PC/relay. Confirmação da referência ECDH no PC preservada.
Scanner nativo não exportado; câmera apenas ao abrir leitor; frames não são salvos nem enviados.
Conexão manual permanece como alternativa. QR removido ao vincular, expirar ou encerrar.

Pendente de homologação física: leitura com a câmera do celular do proprietário e consulta de produtos/vendas após o vínculo. Não confundir compilação/teste de QR com sincronização real já confirmada.
