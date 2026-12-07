# 2026-12-04

## PDV — setup e licença vitalícia

- **Pedido:** permitir entrada manual da licença vitalícia e evitar mudança de identidade ao formatar o mesmo computador.
- **Ação comprovada:** o candidato QA trocou o identificador da instalação do Windows pelo UUID do firmware somente na cópia compilada do setup. [Registro técnico de 04/12](https://github.com/lealinfopdvnovo/leal-info-pdv/blob/a6474e770a4216cd7949f7569849024c6594f825/BAU-DE-OURO/2026-11-30_a_2026-12-06/2026-12-04/SETUP-LICENCA-VITALICIA-SERIAL-HARDWARE.md).
- **Testes:** a [execução Windows 47417495847](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47417495847) registrou leitura de firmware, estabilidade de identidade com o mesmo UUID, reimportação de licença de teste em estados limpos, rejeição de UUID ou assinatura incompatíveis, instalação limpa e proteção de instalação existente. Formatação física e ativação da licença real ficaram fora dessa execução.
- **Publicação:** artefato isolado de QA. A abordagem posterior de e-mail e serial está documentada no [registro da entrega de 06/12](../2026-12-06/INSTALADOR-UNIVERSAL-ENTREGUE.md).
- **Pendências naquele dia:** reemissão autorizada para licenças legadas ligadas ao identificador antigo, teste real de GLOBAL/PET e liberação comercial.
