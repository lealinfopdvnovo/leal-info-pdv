# Instalador enviado para análise do 001 — 2026-12-14

Estado observado na imagem: cliente 001 PRO ativo, GLOBAL 10.470 e PET 1.3, botões Cozinha e Vidraçaria.
Arquivo enviado: Setup_LEAL_INFO_PDV_V10_470_FINAL.exe.
SHA-256: 7da670a287892e9c4556714cf313035a3af6db598b5b7855926e1e88dcc3c0c5.

## Comparação binária
Extração estática Inno Setup 6.7, sem executar o instalador. LZMA2 e filtro de instruções restaurados; SHA-256 de cada arquivo abaixo corresponde ao checksum interno do instalador.
| Arquivo | Enviado | Referência run 48671381782 |
|---|---|---|
| LealInfoPDV.exe | 4edcf0fb08f9b663081e66f2a1a3a87bd68b36fe230fe51044f91a14fd03e1d3 | igual |
| LealInfoPDV.deps.json | 51f8008b7af69452e896054ed24ad83e67b896b89087156b610a5bdc4b3b5ef1 | igual |
| LealInfoPDV.dll | 844cc9e7be78cd933ec529287bff0dfbf9dc7005501931a7eb502addfdb7e1d8 | d18f0518a87fee4b24b8ef61f894823c4721c1c0d84060a1ec8e00160dd8ebdb |

O setup de referência tem SHA c599a9a9b61728356a21312c8935f1852aea3c23f62c8a9c2a3c3deb19f131d1, distinto do enviado.
Nenhum arquivo Extensions/PET foi identificado nas entradas dos dois instaladores. O setup não comprova os bytes atualmente instalados do PET 001.
O instalador comum 1.20 exige explicitamente o hash d18f... da GLOBAL; portanto recusaria o núcleo 844c... extraído deste setup. NÃO remover essa proteção sem testar esta base.

## PET original recuperado como referência
Artefato pet-001-input 16468100117 do run 48671381782, digest do artefato 08981eedf9df8bcad774b66072e82905f73e1506a7a16d09b7c32ac50d86a1ae.
Manifesto: Identity/TargetClientCode 001, Version 1.3, ApiVersion 1, MinGlobalVersion 10.470, MaxGlobalVersionExclusive 10.471.
Pet.dll SHA-256: 0fd2138532a6743aad9247f8001ec894c92b86ced7c412c2bde1230278dad3ad.
Esse é o artefato da compilação, não uma leitura do disco do cliente.

## Limites e próximo requisito técnico
Integração da sincronização com o PET da loja: PENDENTE.
Teste do carregador e personalizações contra a DLL 844c... enviada: PENDENTE.
Conferência do backup existente no e-mail: PENDENTE, sem necessidade de produzir backup duplicado se o existente for íntegro e atual.
Nenhum arquivo da máquina do usuário, licença, banco, GLOBAL ou catálogo 001 foi modificado.
Não reinstalar o setup nem aplicar o instalador PET padrão diretamente sobre a loja nesta etapa.
