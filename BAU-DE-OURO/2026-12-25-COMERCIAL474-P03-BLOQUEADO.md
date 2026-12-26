# Comercial 474 — checkpoint privado / P03 bloqueado

Data local: 25/12/2026. Proprietário autorizou catálogo próprio revisado e determinou que P03 permaneça assinatura separada, sem publicação até integração comercial aprovada.

## Base preservada
- QA Windows 10.474.0.32 + Android 0.474.18: confirmação física do proprietário e [run 51869591435](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51869591435) concluído com sucesso; estado fechado (`GATEWAY_ENABLED=false`, `PROBE_ENABLED=false`) e dois segredos transitórios removidos pela execução. Nenhuma prova física repetida.
- Canal atual Hotmart/R4, checkout, preços, clientes, PETs e GLOBAL preservados. Nenhum candidato publicado.

## Candidato privado
- Branch `private/hotmart474-commercial`, repositório `leal-info-apps-clientes`. Código do relay com P03 separado e ativação fail-closed: commit `5ce3d2137aa3e26fc3db1b400a11b909490cf099`. Não houve deploy/abertura do serviço.
- Android 0.474.18 comercial candidato: [run 51882968707](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51882968707), SHA-256 `5c8dd04d05741f85e02afc798e9b4d53a533cd42eba6bce08bdebed0482fb3df`; certificado original R4 `c9477b4a0a4155f718f9ab052d8df2858c5fb84b897fa2ccb9c089beaedacae5`.
- Catálogo próprio: oito segmentos, 800 referências base e 801 na revisão 2 (Papelaria 101), assinatura comercial ECDSA P-256 verificada no [run 51886696418](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51886696418). SHA-256 base `8bce7d9b9a4370501641ee20c81656beae5d6551c8c382da9a22c78052cc2577`; revisão `20a4359bc91ab70a32cd0b650e13b0e3a596e4feba945dd766f01e1441af8b89`.
- Assinatura comercial do catálogo independente da chave do manifesto. Windows conserva opção B (sem Authenticode).
- Integração comercial P03 ainda não aprovada: não derivar direito pago da licença Plus/Pro, não simular compra real, não alterar preço/checkout, não liberar serviço. Necessário provedor comercial verificado com confirmação de pagamento e vínculo de titular/licença, expiração/revogação e teste privado aprovado.

## Execução de composição
- [Run 51887432362](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51887432362), reusa APK e catálogo já assinados. concluído com sucesso (Windows e manifesto).
- Windows: `LEAL.INFO.PDV.STANDART.CANDIDATO.exe`, versão 10.474.0.32, SHA-256 `a0fcc47962f7592536cc980d8a26af6b47ed77c95f6ee8ae35e9f88a4391b370`. Instalação no runner descartável da base R4 e composição preservaram AppId, caminhos de dados/PET; candidato ainda não passou atualização comercial real.
- Manifesto: `manifesto-comercial474-candidato.json`, ECDSA P-256 (P1363), SHA-256 `1d3b2d55f06811a86ee05afe5371a26ed2395f0f9d944ce7755ad5e6c2aecc23`, chave pública SHA-256 `26f0c8b197aa79cdffa1e3a802139cb5246c5347acf543e576ddbe2e20c47782`. Assinatura verificada no runner. Flag `CANDIDATO_PRIVADO_NAO_PUBLICAR`. Relay SHA-256 `9ebec970f9c2492c8f3619ae807ccea224854d42f2a3962528e6dcf913bde0a0`, não implantado.
- Artefatos privados: [Windows](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51887432362/artifacts/17888580846), [manifesto](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51887432362/artifacts/17888611235), [catálogo](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51886696418/artifacts/17887364299). Retenção: binários/catálogo 1 dia, manifesto 7 dias; fontes e receitas preservadas na branch privada.
- GitHub Free: painel de cobrança consultado, uso faturável US$ 0,00, franquia de compute US$ 7,72 de US$ 12,00. Sem serviços pagos ativados.

**PRÓXIMA ETAPA PERMITIDA:** elaborar integração P03 comercial separada, aprovar pagamento/identificação/revogação e validar o relay e a atualização R4 comercial em privado. Não publicar antes disso.
