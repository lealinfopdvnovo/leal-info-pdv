# ETAPA 1 CONCLUÍDA — licenciamento e-mail + serial

Data do proprietário: 2026-12-05, America/Sao_Paulo. Execução Windows em 2026-12-06 UTC.

## Pedido e escopo autorizado

Publicar a ativação por e-mail + serial e validar uma licença real. Finalizar somente a etapa 1; pedir autorização separada para a etapa 2 e posteriormente para a etapa 3. Tudo permanece no projeto 37, repositório lealinfopdvnovo/leal-info-pdv.

## Ação feita

- Serviço publicado no painel existente https://novo-91da7436.web.app/licencas/index.html; uso diário somente com frase secreta, sem importar arquivo de chave.
- Proprietário autenticou e liberou a emissão pelo painel. A assinatura foi feita com a chave original já protegida na nuvem; o validador usa somente a chave pública original.
- Cadastro 001 atualizado do vínculo antigo por computador para e-mail + serial, conforme autorizado. Licença real emitida, preservando plano Pro e pagamento único vitalício. Licenças anteriores permanecem no histórico.
- Carteira com exclusão/restauração lógica publicada; proprietário confirmou o funcionamento. O cliente descontinuado continua sob controle do proprietário, sem exclusão física de histórico.

## Teste real aprovado

https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47588550011 — SUCCESS.
Código validado: d81c9f77dadb6d97e4c29056f045429b492f5169.
Artefato 15961861484, digest sha256:e5775250883d4954defa2095f7bce80cca5750df3bedbaa22e4b7ca7e19b0629.

O teste compilou os fontes reais NetworkLicense.cs e EmailSerialActivation.cs, sem modificar seus algoritmos, com a chave pública original do produto. Contexto de laboratório sem interface/banco de negócios; qualquer tentativa de obter identificação do hardware provoca falha no teste.

1. Consulta HTTPS real corresponde à licença assinada publicada para o proprietário 001.
2. Assinatura RSA-PSS original, plano Pro, modalidade único, licença ativa e sem vencimento conferidos.
3. Ativação em estado limpo Windows com proteção DPAPI aprovada.
4. Outro processo Windows abriu e aceitou o estado de ativação salvo.
5. Mesmo e-mail/serial reativou outro diretório limpo, sem solicitar identidade de hardware. Não foi feita formatação física do computador.
6. E-mail incorreto, serial incorreto e assinatura adulterada foram rejeitados.
7. Tentativas rejeitadas preservaram os bytes da licença válida.

Não foi usada chave sintética nesta validação. E-mail/serial, licença completa, capacidade de consulta e entrada privada do teste não foram gravados nos artefatos ou no Git. Entrada privada temporária removida do runner; evidência contém apenas resultados e hash da licença.

## Publicação e proteção

Licenciamento e emissão real concluídos. GLOBAL/PET, feeds, instalação e banco do PDV da Casa e dos demais clientes não foram alterados. O cadastro/emissão 001 no painel de licenças foi atualizado intencionalmente; isso não instala atualização no PDV.

Esta aprovação refere-se ao núcleo de licenciamento. Não é teste completo de instalação/execução do PDV com setup final. O primeiro acesso e recuperação de backup existentes continuam preservados.

## Decisão e pendências

**ETAPA 1 CONCLUÍDA no escopo autorizado de licenciamento.** Este registro substitui o estado de validação real pendente dos registros anteriores.

- Etapa 2: obtenção automática do PET correto — não iniciada; aguardar autorização expressa do proprietário.
- Etapa 3: gerar/homologar setup final — não iniciada; aguardar autorização após finalizar a etapa 2.
