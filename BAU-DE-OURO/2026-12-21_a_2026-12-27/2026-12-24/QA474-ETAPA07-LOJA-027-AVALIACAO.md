# QA 474 • Loja Virtual 02.7 • Avaliação de integrações externas

24/12/2026. Proposta para aceite. Nenhum conector foi ativado. Não houve criação de aplicativo, conexão a conta de vendedor, publicação, contratação, abertura de gateway ou cobrança.

## Escopo comercial

O aceite da 02.1 R1 mantém catálogos e Loja Virtual para Standard, Plus e Pro. Não acrescentar trava de plano. A autorização que cada comerciante concede ao canal e a elegibilidade de sua conta são independentes do plano do PDV. A P03 continua separada.

## Ordem recomendada

1. Mercado Livre. Começar com leitura de anúncios e pedidos, comparando os saldos em um espelho sem gravar no canal. Depois de conferir vínculos e divergências, propor atualização de saldo com limite por canal. Autorização do administrador via OAuth, aplicativo sujeito à validação. O ambiente de testes oficial utiliza produção com usuários de teste. Por isso, esta etapa ficou restrita à documentação. As tarifas de venda dependem de anúncio, categoria e logística. Excesso de chamadas pode gerar bloqueio ou cobrança.
2. Shopee. Avaliar um aplicativo de integração para múltiplos lojistas com autorização de cada loja. Só prometer recursos de produtos, estoque e pedidos após conferir o perfil aprovado e as permissões brasileiras na Open Platform. O guia brasileiro não pôde ser consultado diretamente. A tarifa por pedido e a eventual precificação de acesso do integrador devem ser verificadas separadamente. Não assumir taxa única ou gratuidade.
3. Facebook e Instagram. Compartilhar o catálogo da Meta e direcionar o comprador à loja própria. Publicar na Página e publicar mídia no Instagram profissional são operações distintas, com permissões específicas. Verificar elegibilidade, acesso aos ativos e análise do aplicativo. Não prometer integração com anúncios pessoais do Marketplace, recebimento de pedidos nativos ou campanhas pagas. A loja precisará de URLs estáveis para produtos, imagens e finalização no site.

## Condições para uma futura prova

- Primeiro usar respostas fictícias, sem autenticação externa. Só realizar testes reais mediante autorização específica, especialmente se o canal exigir produção.
- Vincular empresa, canal, conta vendedora, anúncio, SKU e variação. Não identificar um produto apenas pelo nome ou pelo código local. Manter tokens no servidor, separados por empresa e revogáveis.
- Tratar a notificação como aviso. Consultar o pedido oficial, conferir o vendedor e processar cada item uma vez, mesmo com eventos repetidos ou fora de ordem. Cancelamento libera a reserva antes da venda. Devolução após a venda exige conferência antes de repor o saldo.
- Reservar uma cota para cada canal. Se houver uma unidade livre, oferecê-la em um único canal. Não confiar em sincronização instantânea entre plataformas. Quando o PC cair, conservar a cota comprometida e suspender novas ofertas quando possível. Ao retornar, reconciliar pedidos e divergências antes de redistribuir saldo. Pedido já aceito externamente sem estoque deve gerar alerta ao operador.
- Testar expiração de autorização, indisponibilidade, duas empresas com mesmo SKU, última unidade, reenvio, cancelamento e recuperação. Não espelhar custos, preços ou promoções sem decisão do proprietário.
- Orçar hospedagem permanente, processamento e monitoramento antes de produção. A janela temporária do QA não sustenta uma loja comercial. Preservar as pendências de distribuição permanente e custódia da chave dos catálogos. A correção SQL Standard precisa entrar no próximo candidato e ser validada no espelho final.

## Referências para nova conferência

- Mercado Livre • [Aplicações](https://developers.mercadolivre.com.br/crie-uma-aplicacao-no-mercado-livre), [OAuth](https://developers.mercadolivre.com.br/autenticacao-e-autorizacao), [testes](https://developers.mercadolivre.com.br/pt_br/realizacao-de-testes), [notificações](https://developers.mercadolivre.com.br/pt_br/gerenciamento-de-pagamentos/produto-receba-notificacoes), [custos](https://developers.mercadolivre.com.br/pt_br/comissao-por-vender) e [termos](https://developers.mercadolivre.com.br/pt_br/termos-e-condicoes).
- Shopee • [Open Platform, guia Brasil a confirmar](https://open.shopee.com/developer-guide/736) e [termos do vendedor, seção 18](https://help.shopee.com.br/portal/4/article/77113).
- Meta • [Catálogos](https://developers.secure.facebook.com/docs/facebook-business-extension/fbe/guides/catalog), [Páginas](https://developers.facebook.com/docs/graph-api/reference/page/feed/), [Instagram](https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api) e [finalização no site](https://business-auth.facebook.com/business/shopping/shops-ads).
