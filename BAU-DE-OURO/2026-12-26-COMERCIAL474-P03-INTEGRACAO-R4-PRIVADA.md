# Comercial 474 — checkpoint privado 26/12/2026

**Status: binários privados consolidados e migração validada, NÃO PUBLICAR. Relay comercial não implantado e confirmação de pagamento Hotmart real ainda não ativada.** Não repetir homologação física QA.

## Base e escopo
- QA congelado: Windows 10.474.0.32 + APK 0.474.18. Prova física FCM recebida, execução 51869591435. Preservados os binários e as provas homologadas.
- Mudança comercial isolada em `leal-info-apps-clientes`, branch `private/hotmart474-commercial`. GLOBAL, PETs, clientes, checkout/preço da oferta PDV, entrega R4 anterior para contingência e produção não alterados.
- P03 separada: R$ 100/30 dias, pagamento à vista, renovação manual, somente titular verificado. Produto Hotmart 9427965 e oferta 26alqaqv já cadastrados, em rascunho. Oferta PDV original 9163231/1sgkszfo, R$199,90, não alterada. Não houve pedido, compra, publicação ou cobrança.

## Evidências
- Sete testes P03 previamente aprovados preservados. Nova integração provider/relay/portal verificada por testes com mocks: [51953350295](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51953350295). Commit provider f77df1f, relay c3ec4fb/e16839a, portal 2cf6128, testes 777868e. Provedor projetado para verificar venda por API Hotmart independente do webhook, com autorização do titular, unicidade e estorno. Sem concessão fictícia em comercial; vendas desabilitadas.
- Firebase `leal-info-hotmart-474` (Spark gratuito): e-mail/senha habilitado, sem alterar projeto dos clientes. Proxy FCM `gcp-fcm.mjs` e receitas `wrangler.relay.toml` e `wrangler.fcm.toml` preparadas, desabilitadas, não implantadas. FCM somente serviço interno e projeto 474.
- Migração R4 baseline Windows .32: [51957338515](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51957338515) PASS.
- APK comercial privado .19: [51958196512](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51958196512) PASS, assinatura APK v2/v3; certificado original aprovado c9477b4a0a4155f718f9ab052d8df2858c5fb84b897fa2ccb9c089beaedacae5, pacote br.com.lealinfo.pdv.homologacao; sem tela de pagamento simulado, portal titular separado.
- Windows comercial privado .33, com APK .19 incorporado, e manifesto: [51958893417](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51958893417) PASS. Authenticode ausente conforme opção B aprovada; manifesto assinado com chave comercial e assinatura verificada. 
- Migração exata do novo Windows .33: [51959611461](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51959611461) PASS: mesmo diretório SQLite do R4, licença e PET fictícios preservados byte a byte, estoque, cliente, venda, item, configuração, integridade e chaves estrangeiras. Nenhum cliente/licença real modificado.

## SHA-256 dos arquivos, não dos ZIPs
- LEAL.INFO.PDV.10.474.0.33.PRIVADO.exe (89.410.859 bytes): `840d6070af3a500cc401c3b711eff557faa65bb12e2ae750378a03c4dc6298a9`.
- LEAL.INFO.PDV.0.474.19.PRIVADO.apk (2.836.514 bytes): `b91777151d29176c70b1272b921ccb97bd92799d10748653a6943c37deaedfc9`.
- Manifesto privado assinado: `5769fd7624f02ecc6c24b644ba6ed4231948b27b92ac02bdf49aaec6825914ed`; chave pública DER: `26f0c8b197aa79cdffa1e3a802139cb5246c5347acf543e576ddbe2e20c47782`. Manifesto indica relay deployed:false, realPaymentVerified:false, salesEnabled:false. Artefatos em runs privados, retenção Windows 1 dia e APK 2 dias.

## Próxima ação indispensável
A API Hotmart de produção oferece credencial abrangente read/write sem seleção de produto na tela; solicitar autorização específica do titular para criar UMA credencial nova separada, guardar somente como segredo de relay comercial 474, utilizar código de consulta somente de vendas P03. Não criar sem confirmação explícita. O webhook P03 dedicado e a implantação/configuração do relay e FCM comercial ainda faltam. Não usar credenciais de produção dos serviços existentes, não rotacionar HOTTOK existente, não publicar P03 nem substituir entrega Hotmart antes do teste e aceite do proprietário. A primeira confirmação de pagamento efetivo não foi realizada por restrição de custo e ausência de publicação. Não comunicar como entrega pronta. 

Custo observado GitHub Actions US$ 0,00; franquia de compute e armazenamento ainda disponível. Chrome conectado do PC exclusivamente. Nenhuma credencial Hotmart nova criada neste checkpoint.
