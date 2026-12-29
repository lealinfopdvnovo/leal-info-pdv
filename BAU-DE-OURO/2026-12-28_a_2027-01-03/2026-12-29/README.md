# Terça-feira — 29/12/2026

## LEAL INFO PDV 474 — conclusão das provas físicas de QA e consolidação comercial privada

**Registro de continuidade de 28 a 29/12, horário de Brasília.** A homologação técnica de QA foi concluída nas provas descritas abaixo. A montagem comercial inicial Windows 10.474.0.45 + Android 0.474.20 está preservada e verificada; **não significa publicação nem homologação integral do fluxo comercial real**. Nenhuma autorização de execução decorre desta documentação.

### 1. Regra principal e escopo preservado

- Aplicada a diretriz do [diário de 28/12](../2026-12-28/README.md): usar a bandeirinha original e o comportamento funcional de referência 34/37, sem levar configurações ou licenças de clientes para o 474.
- Preservar os recursos anteriormente homologados. Confirmar o PET efetivamente carregado e funcionando no arranque normal, não apenas o hash gravado.
- As provas ocorreram no PC de homologação, com empresas e identidades fictícias, instalações separadas e emissores de QA. A GLOBAL, ambientes 34 e 37, clientes reais, dados empresariais e serviços de produção foram preservados.

### 2. Provas físicas aprovadas — bandeirinha, PET e núcleo

| Candidato/fluxo | Evidência física | Estado |
|---|---|---|
| Windows 10.474.0.36 | Instalação limpa de QA, ativação fictícia, cadastro inicial, provisionamento automático PET 1.0, botão Aurora efetivamente carregado | **Aprovado** |
| PET 1.0 → 1.1 | Oferta pela bandeirinha original; interrupção controlada de conexão, solicitação preservada, recuperação automática sem segundo clique, versão 1.1 efetivada e visível no PDV | **Aprovado** |
| PET 1.1 → 1.2 | Segunda atualização consecutiva pela mesma bandeirinha; versão 1.2 efetivada e confirmada após fechar/reabrir normalmente | **Aprovado** |
| Núcleo 10.474.0.39 → .40 → .39 | Troca e reversão acionadas pela bandeirinha original no PC; integridade do núcleo e PET preservadas e transações efetivadas | **Aprovado em QA** |
| Reabertura pós-atualização | A versão QA anterior reabria elevada, dificultando controle e reversão; correção demonstrada na sequência .43 → .44, processo sem elevação, registro de saúde efetivado, PET preservado | **Aprovado em QA** |

Produtos, Clientes, Fornecedores, Serviços, Histórico, Fluxo de Caixa, Ordens, Orçamentos, Relatórios, Vendas, Configurações, logout e saída tiveram a abertura/acionamento conferidos no teste físico da .36. Backup pediu configuração SMTP/Gmail, comportamento esperado sem e-mail configurado. Cozinha, Motoboy e sincronização/Lista de Falta em contexto sem sessão ou assinatura de teste foram bloqueados conforme proteção; não classificar como falha da bandeirinha. A abertura do botão Lista de Falta foi observada na licença Plus da .43. Não se repetiram importação de catálogo, exportação para Loja Virtual ou homologação completa de Minha Loja, já validadas em provas anteriores.

### 3. Clima e localização nacional — tela de Vendas

- .41: cidade/UF do cadastro e clima de Curitiba apareceram; ao trocar CEP para Angra dos Reis, localização atualizou e temperatura ficou indisponível. Identificada restrição inadequada da consulta QA a município fixo. O proprietário exigiu solução para o **Brasil inteiro**, não uma lista de cidades.
- .43: teste de bancada relatou oito cidades, cinco regiões e municípios homônimos em UFs diferentes; prova física no PC confirmou CEP preenchendo endereço, cidade e UF e clima na tela de Vendas em Angra dos Reis/RJ (31 °C), Duque de Caxias/RJ (30 °C) e São Paulo/SP (31 °C). As temperaturas eram observações daquela prova, não previsão permanente.
- .43 → .44 pela bandeirinha: execução efetivada, reabertura sem elevação, PET Aurora preservado e São Paulo/31 °C permanecendo na tela. Integridade dos componentes e registro final confirmados.
- **Aprovação do proprietário:** clima nacional no escopo comprovado, localização derivada da cidade/UF cadastrada pelo CEP e reabertura normal.

### 4. Consolidação privada do instalador inicial .45 + APK .20

- Work entregou receita de engenharia e complemento privado. Compilação local corrigida concluída com .NET SDK 8.0.424, MSVC e Inno Setup 6.7.3; 513/513 arquivos conferidos; DLL 10.474.0.45. Os avisos IL3000 e MSB3277 já existiam nas versões homologadas .36/.43 e foram considerados sem impacto comprovado na bandeirinha pelo Work.
- APK 0.474.20 preservado byte a byte, identidade e assinatura Android originais. Nenhuma recompilação Android necessária.
- Montagem inicial sem recompilar novamente, sem sobreposição de instalações. Ajustada somente a leitura local da versão do Inno (metadado 0.0.0.0, versão registrada 6.7.3 e assinatura do compilador conferida).
- Instalador e ZIP privados gerados localmente. **Sem Authenticode no EXE**, conforme opção de custo zero; manifesto comercial protegido por assinatura digital destacada. Não instalar sobre instalações existentes.
- Proprietário autorizou expressamente uma única execução Linux privada no GitHub para assinar exclusivamente o manifesto inicial com a autoridade R4 existente, sem nova chave, publicação ou cobrança adicional. [Execução de assinatura 52534175193](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/52534175193): 1/1, sucesso em 6 segundos, estimativa de 1 minuto Linux (US$ 0,006 da franquia), nenhum artefato armazenado e cobrança adicional US$ 0,00.
- Assinatura ECDSA P-256 verificada independentemente pelo Work (OpenSSL) e no computador de homologação, em formato P1363 e DER. Manifesto original permaneceu idêntico; SHA-256 e tamanho de EXE e APK foram recalculados no ZIP local. ZIP integrado de 157.238.824 bytes validado e preservado.

| Arquivo/evidência | SHA-256 |
|---|---|
| Instalador Windows .45 (154.338.387 bytes) | `42bd673bb53509be7f770a6d27eb81bc3ea70474d311bdfab2f8c4626e685c99` |
| APK .20 original (2.836.514 bytes) | `5bc26e43a88a4614316e12e3467de98ff92d2cf84798f8c86bc141d98331dfc8` |
| Manifesto dos 513 componentes locais | `8d4323975da7bdf041313106a4071b84aae9e326a1b0c15a17b35a4f6651d778` |
| Manifesto inicial comercial assinado, bytes exatos | `545eebdba80b6f11a774dd77ecf920fd62f7c75fa3bdb2cd7732d8adb2a72c69` |
| Complemento de assinatura R4 | `1d4e353c6f1d72c3d6a3febd20f654ec9c92b432a8bca205bf4b79518b6f4484` |
| ZIP integrado: LEAL-INFO-474-45-APK20-CANDIDATO-COMERCIAL-PRIVADO.zip | `446ad04c7a49d4f5528ed985f08532a94e9bfb3b24c4667dfdf1f63c9136323b` |

**Estado:** pacote privado inicial montado e assinatura do manifesto aprovada; não substituiu nenhum instalador comercial. A assinatura do manifesto **não é** uma ordem assinada de sucessão do núcleo nem prova instalação/ativação real da .45.

### 5. Limpeza GitHub e custo

O proprietário autorizou eliminar exclusivamente duplicatas comprovadamente desnecessárias, preservando código, provas únicas, instaladores e ambientes 34/37. Expiração automática liberou cerca de 83 MiB; exclusão de duplicata comprovada liberou cerca de 82 MiB (85.709.196 bytes). A franquia mensal de armazenamento ainda mostrava 91% consumidos (9% disponíveis); o indicador acumulado não é revertido retroativamente por exclusão. Orçamento de cobrança adicional permaneceu bloqueado em zero; artefatos com provas únicas foram protegidos. Expirações previstas reduzem ocupação futura; não apagar o projeto para reduzir o indicador. A compilação e empacotamento foram locais; a única execução adicional foi a assinatura expressamente autorizada acima.

### 6. Pendências e próxima autorização

1. **Oferta automática final:** proprietário definiu uma última prova observável: mudar somente a cor de um botão pelo PET, aguardar oferta automática da bandeirinha, aplicar e reverter. As provas anteriores de oferta/atualização QA passaram, mas essa prova visual adicional específica não foi executada; não marcar como concluída.
2. Instalação inicial e ativação do candidato comercial .45/.20 em ambiente limpo e conexão ao serviço comercial legítimo ainda não comprovadas. Confirmar a autorização individual, primeiro PET e oferta automática sem remendo. Não repetir módulos homologados.
3. Delegação comercial específica para sucessão futura do núcleo ainda não comprovada; a troca/reversão física em QA e a assinatura do manifesto comercial são evidências distintas. Não enfraquecer validações ou publicar sem decisão técnica fundamentada.
4. Antes de substituir a entrega real da Hotmart, confirmar destino de download e link de instalação nos e-mails de licença, alinhamento exe/APK/planos, integridade e reversão segura. Preservar preços, licenças e compradores existentes. A publicação depende de autorização específica do proprietário.
5. Depois da publicação autorizada, Adriano planeja fazer pessoalmente uma compra real como cliente comum em outro computador no Rio de Janeiro, validando compra → e-mail/licença → download → instalação → ativação. A compra não foi executada.

**Não chamar de 100% comercial:** QA físico homologado nas provas descritas; pacote privado inicial verificado; operação comercial ainda pendente. Aguardando conclusão do Work sobre a entrega comercial. Nenhuma publicação, implantação ou alteração adicional foi autorizada por este registro.

[Semana](../README.md)
