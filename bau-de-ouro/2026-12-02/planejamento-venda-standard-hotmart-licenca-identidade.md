# Baú de Ouro — Planejamento comercial Standard / Hotmart
Data: 02/12/2026
Status: decisões de negócio registradas; implementação, testes e publicação pendentes. Não autoriza modificar código, GLOBAL, PET, licenciamento existente nem produção.

## Objetivo
Vender Leal Info PDV Standard em campanha com vídeo nas redes sociais (Facebook, Instagram, TikTok e Kwai), botão para checkout Hotmart, instalação e ativação autônomas.

## Fluxo planejado
1. Comprador paga uma única vez na Hotmart.
2. Após confirmação de pagamento, integração segura envia o evento ao backend de licenças; evento idempotente, uma licença por compra.
3. Gerar chave exclusiva e enviar automaticamente por e-mail ao comprador, antes da instalação, com link para download do instalador.
4. Cliente instala o Standard universal, informa a chave e ativa.
5. Registrar compra, titular, chave e identidade da empresa no servidor. Prever tratamento de reembolso/chargeback e falhas de entrega.

## Licença Standard
- Vitalícia, pagamento único, sem mensalidade; uma instalação ativa por vez.
- Chave pertence ao comprador e é entregue no e-mail; cliente responsável por conservá-la.
- Pode formatar e reinstalar no mesmo PC com a mesma chave, sem autorização e sem nova cobrança.
- Pode trocar de computador por quebra/substituição e reativar a mesma chave, mantendo apenas um computador ativo; transferência automática foi sugerida, sujeita a validação técnica para evitar uso simultâneo.
- Titularidade/identidade comercial não pode ser alterada para revender a licença a outra empresa.

## Identidade comercial fixa SOMENTE no login
- Instalador Standard vem sem nome de empresa personalizado.
- Na primeira configuração, cliente cadastra nome da empresa e CNPJ quando aplicável, revisa e confirma.
- No topo da tela de login, exatamente onde atualmente aparece 'LEAL INFO', exibir o nome cadastrado, por exemplo 'MERCADO UNIÃO'.
- Esse nome é fixo para aquela licença, persistido no backend e recuperado em reinstalação ou troca de PC.
- Dentro do PDV, cliente pode personalizar livremente as imagens, logomarcas e demais opções permitidas; não confundir com nome imutável do login.
- Se mudar para outra empresa, nome empresarial distinto ou outro CNPJ, precisa comprar outra licença, conforme regra comercial definida.
- Erros genuínos de digitação podem ser corrigidos por autorização administrativa do proprietário, com histórico/auditoria. Não permitir que correção vire transferência de empresa.

## Proteções e cuidados
- Logo/nome na interface, isoladamente, não são controle suficiente contra revenda: validar vínculo da identidade comercial com a licença no servidor.
- Prever confirmação explícita antes de fixar nome/CNPJ, segurança da licença, política de tratamento de dados e termos de uso.
- Garantir reativação pós-formatação e troca de PC sem bloquear comprador legítimo; definir política de concorrência/offline.
- Preservar GLOBAL, PETs, atualizador, instalações e clientes existentes. Qualquer desenvolvimento futuro deve ser isolado, testado e aprovado antes de publicar.

## Próximas etapas, ainda não executadas
Vídeo comercial; página/checkout Hotmart; integração de pagamentos; backend de licenças; e-mail automático; instalador universal; testes ponta a ponta; revisão dos termos comerciais.
