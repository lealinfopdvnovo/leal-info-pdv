# Loja 001 — habilitação legada controlada (GLOBAL 10.470)

Nenhuma licença é reemitida e nenhum cadastro de dispositivo é criado por estes workflows de preparação.

## Registro obrigatório da chave do PC

O aplicativo da Loja gera e mantém localmente a chave RSA do dispositivo. O registro remoto esperado pelo Worker é `petProdDevices/001/keys/<fingerprint>`, onde `fingerprint` é SHA-256 hexadecimal da chave pública RSA em DER/SPKI. Não é hash do serial, MAC ou identificador do hardware.

Campos exigidos pelo código atual `worker/legacy-sessions.mjs`:
- `active: true`
- `serial`: ServerSerial da licença legada assinada do cliente 001
- `licenseRevision`: Revision da mesma licença
- `publicKey`: chave pública RSA PEM correspondente ao fingerprint

A gravação deve ser feita **somente por fluxo administrativo específico**, com `LEAL_FIREBASE_SERVICE_ACCOUNT` e aprovação manual do proprietário no environment `pet-prod`. Não autorizar escrita pública ou pelo cliente na coleção `petProdDevices`. Antes da gravação, o operador deve comprovar posse da chave privada do PC por desafio assinado e validar a licença assinada (cliente 001, ativa, vínculo legado, revisão e serial). Registrar auditoria sem serial ou chave privada. Em caso de registro existente divergente, abortar, não sobrescrever.

O Worker **apenas lê** o registro para autorizar challenge e complete; não cadastra a chave. Sem registro aprovado, sessão legada é negada. O Worker permanece `ENABLED=false` até autorização separada.

## Ordem manual posterior

1. Conferir que o Firestore possui a licença legada assinada 001 no campo esperado pelo workflow. Se não existir, adaptar o leitor à fonte administrativa real, sem inventar serial.
2. Executar `pet_prod_homologation_input_001.yml` mediante aprovação no `pet-prod`.
3. Executar `pet_prod_homologation_sign_001.yml` com a tag da entrada.
4. Executar `pet_prod_homologation_catalog_001.yml` com a tag do rascunho assinado e aprovação no `pet-prod`.
5. Validar identidade, sessão, compatibilidade e atualização no PC da Loja em janela autorizada.

Não executar qualquer uma dessas etapas nesta preparação. O 007 continua independente.
