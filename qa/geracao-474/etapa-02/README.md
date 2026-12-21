# Etapa 02 — pacote candidato 474 — execução parcial (20/12/2026)

Branch dedicada derivada de qa/geracao-474-marco-zero. Sem alterar o ambiente implantado ou refazer a etapa 01. Não publicar no comercial.

## Resultado offline
- `node --test qa/geracao-474/etapa-02/segmented.test.mjs`: 6/6 aprovados localmente.
- GLOBAL e APK: cada um transferiu um fixture sintético de 34.603.025 bytes (33 MiB + 17), em 34 partes de até 1 MiB, sem acessar o método de carregamento integral do gateway v1.
- SHA-256 final idêntico ao fixture original (52bb504a68225852a81376d7481506adf9378dc78e8eb9d881c88d6249e37e36); a autenticação do gateway v1 é reaplicada a cada parte, incluindo licença, papel, plano e catálogo assinado. A lista de partes está dentro do próprio payload assinado. Corrupção, sessão inválida/revogada, identidade injetada, digest errado e índice inválido são recusados. O cliente limpa temporários em falhas e nunca substitui arquivo existente.
- Limite de projeto: 512 MiB por objeto, não uma capacidade comprovada do Cloudflare. Antes de uso real, conferir teto compartilhado de armazenamento/operações, CPU e tamanho de oferta assinada. Sem R2, upgrade, cobrança ou fallback. Manter v1 intocado. Route v2 ainda não está implantada; não há teste real de rede ou arquivo executável.

## Evidência da origem — não confundir com candidatos oficiais
- Windows: receita isolada 10.474.0.1, com dependências legadas detectadas em GLOBAL-474-PREFLIGHT.md. O run 50131113623 não possui artefatos disponíveis; não há EXE autenticado/assinado validado para entrega oficial. O QA antigo não é o candidato congelado.
- Android: 0.2.26 / code 37 é referência na fonte anterior, commit 1d88eccf2e304e7c2eaa674f7cb84133bf152aa7 do repo Android. A guarda QA do run 50178044887 compilou Java sem gerar APK; lista de artefatos vazia. Preservar package e o certificado aprovado, sem chave substituta. Transporte 474 completo não demonstrado no cliente. Não tratar APK comercial como candidato isolado.
- Nesta sessão não há os dois binários reais, não há verificação de acesso às chaves definitivas e não há acesso ao navegador conectado do proprietário para conferir o saldo Workers Free atual e efetuar o deploy isolado. Nenhuma compilação, assinatura, publicação, upload binário ou teste de gateway ao vivo efetuado.
- O repositório PDV é público: somente código e evidência não sensível; jamais colocar binários privados, credenciais ou tokens nele.

## Gates restantes da etapa 02 (não executados)
1. Fechar os transportes 474 nas cópias isoladas Windows e Android, sem dependência do canal legado. Reservar as versões reais nas respectivas branches QA após verificar versões existentes. Usar a assinatura definitiva já aprovada, sem emitir certificado de teste em substituição.
2. Gerar apenas uma vez um EXE Windows e um APK Android. Registrar fonte/commit, nome, versão e tamanho em bytes; verificar SHA-256 e assinaturas reais. Windows: SignTool verify /pa /all /v e identidade esperada do certificado; Android: apksigner verify --verbose --print-certs e aapt dump badging, conferindo package, versionName, versionCode e certificado aprovado. Falhar se qualquer verificação ou identidade for desconhecida/divergente.
3. Congelar os dois binários exatos em armazenamento privado, com manifesto assinado e digest dos bytes finais (após as assinaturas). Não recompilar para publicação nem entregar artefato público. A validação de entrega exige autenticação de teste; projeto/Worker exclusivos 474, cota grátis e ausência de cobrança verificadas, sem alterar a implantação comercial.
4. Provar a entrega real de cada binário, incluindo os maiores que 32 MiB, através do gateway 474. Comparar tamanho e SHA-256 do arquivo recebido com o congelado, repetir verificação das assinaturas, registrar logs/versão do Worker e acesso negado sem autorização; retirar credencial temporária e fechar a rota de prova conforme o contrato 474. Entregar somente links privados autorizados dos bytes congelados.

Estado: **ETAPA 02 INCOMPLETA / SEM CANDIDATOS CONGELADOS**. Não avançar à etapa 03.


## Retomada da etapa 02 — evidências de integração de fonte (20/12/2026 BRT)
- Branches exclusivas mantidas. Run 50699972188: compilação completa da fonte Windows de referência, com a inserção do atalho Lista de Falta, e 12/12 testes do domínio/transporte segmentado/HTTP local. Não é um instalador 474.
- Run 50700727013: compilação da fonte Windows com o botão distinto "Encerrar caixa do dia", verificação real do commit local SQLite, total em centavos, idempotência e bloqueio da duplicação quando há venda posterior. O botão original FECHAR apenas fechava a janela. O código não enviou alerta real. A fonte de referência é usada para verificar a composição, não para distribuição.
- Run 50699974549: compilação de todas as fontes Java Android, inclusive tela nativa Lista de Falta, transporte HTTP e NotificationManager, e verificação do JavaScript do menu. O menu depende da sessão nativa 474; o login dedicado ainda não está ligado. O polling em primeiro plano não equivale a push com o APK fechado. Nenhuma instalação Android física.
- Run 50696264879: chave Android existente verificada com assinatura de desafio, não de APK. A assinatura Authenticode Windows não está confirmada. Não substituir por chave QA ou entregar APK antigo.
- Gateway da etapa 01: configuração de encerramento permanece com rota desativada; a rota de features ainda não está implantada. O domínio HTTP foi testado em loopback sobre SQLite, não em Cloudflare/Firebase. A autorização real, armazenamento transacional 474, eventos, QR e transporte dos clientes permanecem gates obrigatórios. Não encaminhar o APK candidato à autenticação ou aos canais legados.
- Plugin Creator agora é acessível (consulta de plugins pessoais retornou com sucesso e lista vazia). O recurso de transferência de imagem depende de um MCP remoto 474 ativo e autenticado, com ferramenta de recepção de fileParams verificada e resolução segura de arquivo real; a criação de um pacote de plugin não implanta o servidor. Não foi criado plugin vazio nem repetida a simulação do retorno. A conexão ao navegador do PC retornou erro de contexto de origem.
- Sem pacote, sem upload binário, sem alteração comercial e sem avanço à etapa 03. Não iniciar a Prova dos Trinta.
