# QA 474 — homologação física final e encerramento

**Data local:** 25/12/2026 (BRT). **Resultado:** APROVADO — prova física final concluída; limpeza verificada. Ambiente privado de homologação, sem publicação comercial.

## Par congelado aprovado

- Windows **10.474.0.32**, Piloto temporário já instalado: [build 51805239069](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51805239069), sucesso; artefato RC474-Windows 17855588193 (SHA-256 do arquivo de artefato: d84216d8c3db8ed067ad42c7893c94921b05dae544304b85bcc19a00068ec72c).
- Android **0.474.18**, atualização do .17 mantendo pacote br.com.lealinfo.pdv.homologacao.qa474 e identidade de assinatura QA: [build 51867791064](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51867791064), sucesso; artefato RC474-Android18 17880028771 (SHA-256 do arquivo de artefato: 8a4198d7ebb5285ac2320a707984b0f692bd70ca5db8add746a05fedffa96d41). Certificado original verificado: c9477b4a0a4155f718f9ab052d8df2858c5fb84b897fa2ccb9c089beaedacae5.
- Não gerar substitutos ou nova compilação para esta homologação. Artefatos de CI têm retenção temporária; referências e digests acima identificam o par, não significam cópia permanente dos binários.

## Evidência final

[Execução 51869591435](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51869591435), [job 160363302070](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51869591435/job/160363302070), commit a66a23b79d6636d8091e2d8e6ed56e85bdcd503b: **Success**.

- Licença fictícia original verificada por assinatura e SHA-256; HTTPS 200, terminal registrado.
- Após vínculo novo do APK .18, o relay recuperou a comunicação: room 200, host 101, tunnel 200, tunnelRead 200, tunnelWrite 204, roundTrip true, hosts=1, rooms=1, frames=4. A recusa inicial 403 foi superada na própria sessão.
- ticket 200, native 200, push 200, list 200, registered=true.
- Um único envio sintético de prova: NOTIFY474 accepted 200, sem novo fechamento físico de caixa.
- 21:33:43 BRT (00:33:43 UTC do dia 26): ack=true, ACK HTTP 200. Proprietário confirmou no chat: **“chegou”**. Notificação física aprovada. O APK .18 possui recuperação por consulta autenticada sem cache; o log não distingue se o alerta físico foi exibido pelo callback FCM ou pela recuperação limitada, portanto não declarar prova separada de entrega exclusiva pelo callback.
- Vínculo, 5G, reconexão, fechamento de caixa e demais provas aprovadas anteriormente preservados; nenhuma nova sequência de homologação.

## Limpeza confirmada

- Job final: CLOSED474 e CLEAN474; Worker exclusivo leal-pdv-474 conferido no painel com GATEWAY_ENABLED=false. Rotas/estado temporários encerrados pelo workflow; segredos temporários do Worker removidos.
- GitHub ambiente qa474-alert-build: LI474_DOC32NEW e LI474_FCM_NEW ausentes após exclusão; QA474_GOOGLE_SERVICES_B64 preservado.
- Cloudflare: token descartável QA474-FCM-18-FINAL revogado; tokens de Hotmart preservados.
- Google Cloud projeto leal-info-pdv-474: concessões condicionais QA474-final-worker-18 e QA474-final-envio-18 removidas; demais permissões preservadas.
- GLOBAL, clientes reais, Hotmart e produção intocados; nenhuma compra, upgrade ou recurso pago contratado.
- Encerrar QA 474 como homologação privada. Não autoriza transbordo, publicação, instalação comercial ou alteração da GLOBAL. Qualquer etapa posterior requer procedimento e autorização própria.
