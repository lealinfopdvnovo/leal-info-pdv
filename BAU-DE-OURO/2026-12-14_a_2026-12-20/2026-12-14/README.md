# Segunda-feira — 14/12/2026

## PDV, GLOBAL/PET, aplicativos e Cloudflare

| Tipo | Registro |
| --- | --- |
| Pedido | Criar perfil de atualização automaticamente para licenças válidas e ativas, sem cadastro manual, Worker por cliente ou serviço pago. Preservar a GLOBAL instalada e entregar a integração com o APK pelo PET. |
| Ação feita | Foi preparado o PET 009 2.1 com botão dourado **SINCRONIZAR COM APK** e publicada a correção do servidor para autorizar pela licença ativa, sem lista fixa de códigos. O emissor passou a incluir o perfil de distribuição nas novas emissões e mudanças de plano. Depois, o proprietário autorizou a emissão de nova revisão assinada do 009, preservando os dados da licença e o plano. [Correção e revisão](../../2026-12-14/APK-GLOBAL-PETS/CORRECAO-ACESSO-PET-E-DIFERENCAS.md) |
| Teste | A sessão, a oferta e o download do PET 009 retornaram HTTP 200 no executor, com hash igual ao do manifesto assinado. Licenças de cadastros aposentados e acesso cruzado foram recusados com HTTP 403. O reparo do manifesto passou em fixture Windows, incluindo preservação do arquivo de teste e recusa da reinstalação. [Actions 49214347433](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49214347433) · [Actions 49216076187](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49216076187) |
| Publicação | PET 009 2.1 no catálogo de homologação exclusivo do 009. Nova versão do canal PET e correção do painel publicadas pelas respectivas pipelines. O instalador de reparo ficou como artefato de teste. [Actions 49212568737](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49212568737) · [Actions 49214152243](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49214152243) · [Actions 49214091512](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/49214091512) |
| Pendências | A instalação no PC 009 estava sem o manifesto local. Confirmar o reparo no Windows, a atualização da licença local e a bandeirinha. Depois, verificar o botão, QR em rede local e pela Internet, consultas no celular, ícone da bandeja e retomada após reiniciar o Windows. [Nota do reparo](../../2026-12-14/APK-GLOBAL-PETS/REPARO-MANIFESTO-009.md) |

## Referência do aplicativo

A auditoria arquivada neste dia registra **PET 006 1.15 + APK 0.2.20** como o conjunto homologado segundo o proprietário. O candidato 006 1.16 compilou e passou nos testes automatizados descritos no relatório. Assinatura, entrega do candidato e homologação física seguem pendentes no registro. [Auditoria](../../2026-12-14/APK-GLOBAL-PETS/AUDITORIA.md) · [Relatório da Fase 2](../../2026-12-14/APK-GLOBAL-PETS/RELATORIO-FASE-2.md)

[Semana](../README.md) · [Consolidação dos projetos](../CONSOLIDACAO-PROJETOS.md)

## Complemento registrado em 21/12

- **Teste posterior.** O carregador original da GLOBAL rejeitou o PET 2.1 por incompatibilidade de contrato e aceitou a revisão 1.20. O teste incluiu isolamento por licença, backup e leitura do vínculo. **Publicação.** PET 1.20 no catálogo exclusivo do 009, com download e hash confirmados. A bandeirinha e o QR no PC físico 009 continuavam pendentes no relatório. [Evidência e publicação](../../2026-12-14/APK-GLOBAL-PETS/PET-1.20-CAUSA-REPARO-E-TESTES.md)
- **Ação e análise.** A comparação estática detectou diferenças entre binários 10.470 no acesso por licença e no tratamento de erros da instalação PET. Uma terceira variante instalada ainda precisava ser identificada naquele momento. A comparação não era autorização para usar qualquer uma como base. [Comparação de base](../../2026-12-14/GLOBAL-10.471/BASE-E-BLOQUEIO.md)
