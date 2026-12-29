# Segunda-feira — 28/12/2026

## Abertura do diário

- **Ação feita.** Consolidação dos resultados acessíveis de 21 a 27/12 nos dias correspondentes e atualização do índice geral.
- **Pendências trazidas de 27/12.** Aguardam confirmação física os fluxos do PET 018 no PC de homologação e as validações do candidato privado 474 .34/.20. Os registros de Actions criados até 02h49 UTC em 28/12 ainda correspondem a 27/12 em Brasília. [PET 018 e bancada de testes](../../2026-12-21_a_2026-12-27/2026-12-27/README.md) · [Consolidação por projeto](../CONSOLIDACAO-PROJETOS.md)

[Semana](../README.md)

## Registro do proprietário — Angra Vidros (37) e diretriz para a bandeirinha 474

**Origem:** conversa ChatGPT/Stefanni com Adriano e acompanhamento do Work em 28/12/2026, horário de Brasília. **Status: registro de experiência e planejamento; não é autorização para executar.**

### Experiência real na Angra Vidros
- Adriano confirmou que a instalação anterior funcionava no ambiente 34, inclusive a sincronização, e continuou funcionando após o transbordo para o 37. Preservar essa referência histórica; não tratar o ambiente como se nunca tivesse funcionado.
- Na visita de hoje, o acesso à internet por cabo do cliente não funcionou; Adriano precisou compartilhar a internet do celular. Há suspeita de cabo defeituoso, ainda não comprovada. A instabilidade da rede não está comprovada como causa da falha do PET.
- PET 005 PLUS, ambiente nativo 37, PDV 10.468: a oferta 1.23 chegou pela bandeirinha, mas o botão IMPORTAR não apareceu. A 1.24 chegou e foi aplicada; o hash da DLL instalada conferiu com o pacote aprovado. O botão permaneceu ausente. A bancada havia demonstrado o formulário real, os 248 produtos e zero duplicações, mas o RealProbe selecionava diretamente o PET 005, sem provar a seleção no arranque normal. Falta confirmar o carregamento efetivo e a base utilizada. [Prova Windows 1.24](https://github.com/lealinfopdvnovo/leal-info-pdv-pets/actions/runs/52409693405).
- **Decisão atual:** parar a Angra 37. Não publicar, reinstalar, forçar atualização ou alterar seus dados. Não confundir essa pendência com o ambiente 474.

### Diretriz expressa de Adriano para o QA 474

**REGRA PRINCIPAL E OBRIGATÓRIA PARA TODA ATUALIZAÇÃO DO 474:** confrontar previamente a proposta com o comportamento do modelo funcional 34/37 e com esta ocorrência real da Angra. A atualização não será considerada aprovada se apenas o arquivo chegar: é indispensável a prova de funcionamento pelo arranque normal e de recuperação após interrupção da conexão, preservando o que já funciona. Não avançar para publicação sem essa comprovação e autorização específica.
O foco exclusivo é aprimorar a bandeirinha original do 474, tomando como referência o modelo historicamente funcional dos ambientes 34/37, sem transferir configurações, licenças, feeds ou componentes específicos da Angra. Preservar os 95% já aprovados, aproveitar as correções e provas existentes e adaptar o comportamento ao contrato de segurança do 474.

Para a futura homologação, a bandeirinha deve:
1. Nascer funcional em instalação limpa, reconhecer a licença e provisionar o PET automaticamente, sem remendos, arquivos manuais ou reinstalação.
2. Buscar, baixar e retomar ofertas com conexão intermitente ou indisponível, preservando a solicitação e sem corromper a instalação que funciona; validar integridade antes de aplicar, recuperar ou reverter com segurança em caso de falha.
3. Confirmar a versão efetivamente carregada no PDV após reinício normal, não apenas o arquivo gravado ou o status da oferta. Testar a função real no aplicativo e o fluxo de duas atualizações consecutivas, sem seleção artificial do PET.
4. Preservar licenças, dados, personalizações, sincronização, APK aprovado, demais clientes e todo o funcionamento já homologado. Não reabrir provas aprovadas sem motivo técnico demonstrado.
5. Usar o instalador oficial e a bandeirinha original, sem custo adicional, com prova prática em Windows isolado antes de qualquer distribuição comercial.

A experiência deve orientar a consolidação final do 474, especialmente a integração do primeiro provisionamento, autorização por licença, recuperação de falhas de comunicação e sucessão autenticada. O instalador e o APK definitivos só poderão ser considerados prontos após a prova limpa de ponta a ponta e aceite do proprietário.

**Limites atuais:** registro documental somente. Nenhuma autorização de alteração operacional, compilação, instalação, publicação ou liberação de vendas. GLOBAL, ambiente 37, APK aprovado e produção permanecem intocados. Work deverá aguardar autorização específica para retomar a execução.
