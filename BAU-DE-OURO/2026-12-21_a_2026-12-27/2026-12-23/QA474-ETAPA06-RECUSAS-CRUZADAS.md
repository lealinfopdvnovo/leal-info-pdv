# QA 474 — Etapa 06 — 23/12/2026

**4 de 4 recusas físicas aprovadas pelo proprietário.** A etapa 06 continua aberta exclusivamente para a prova do botão **Criar Logotipo** no primeiro cadastro. Não repetir as provas aprovadas.

## Evidência física informada pelo proprietário

Windows 10.474.0.11 e APK 0.474.10-qa. Aurora 900000477 e Horizonte 900000478.

| Origem | Dados da outra empresa | Resultado |
|---|---|---|
| E-mail Aurora | Serial Horizonte | Windows recusou por divergência de licença |
| E-mail Horizonte | Serial Aurora | Windows recusou por divergência de licença |
| QR Aurora | E-mail e serial Horizonte | APK recusou |
| QR Horizonte | E-mail e serial Aurora | APK recusou |

O Windows recusou os dois cruzamentos com o gateway fechado. O APK exibiu nas duas tentativas “Confira o e-mail, o serial e o QR da mesma empresa”. Após fechar Aurora, o proprietário reabriu pelo atalho e ativou Horizonte corretamente.

## Evidência operacional e limpeza

Horários de Brasília. [Execução privada 51432024732](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/51432024732) concluída com sucesso. Conferência de assinaturas, manifesto e hashes dos candidatos preservados. HTTPS confirmado às 17h35min34s. [Sinal de encerramento antecipado](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/commit/38f4bf7db543f19a5879a5f61cb80abbbd3ee6f7).

- Às 17h50min11s, o gateway registrou as duas empresas sem vínculo, sem conexão e com zero túneis. A mensagem no aparelho foi confirmada pelo proprietário.
- Às 17h50min15s, a execução concluiu a retirada da classe SQLite temporária e a restauração do Worker fechado.
- Às 17h50min16s, o teste remoto confirmou a recusa da sondagem privada e da ativação. As credenciais locais temporárias foram removidas.
- A Cloudflare confirmou a retirada do token da janela e do anterior expirado. A ausência de CF_474_ETAPA06_TEMP_DEPLOY foi verificada no GitHub após recarregar o ambiente protegido.

Sem nova compilação, publicação, transbordo ou alteração de GLOBAL, produção ou clientes. Preservar bancos, licenças e resultados anteriores. Nenhuma nova janela autorizada por este registro.
