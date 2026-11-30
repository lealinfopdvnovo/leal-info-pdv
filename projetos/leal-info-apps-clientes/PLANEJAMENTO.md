# Leal Info Apps — planejamento de aplicativos para clientes
Data: 29/11/2026. Status: proposta em estudo, sem implementação ou preço de infraestrutura homologados.

## Objetivo comercial
Criar aplicativo Android personalizável (marca, logotipo, módulos) para pequenos negócios, entregue como APK. Modelo inicial: **R$ 250 pagamento único para uso em um celular**, sem servidor obrigatório; versão de **dois celulares sincronizados por R$ 100/mês** é hipótese comercial a validar com testes de custo. Serviços adicionais de marketing ou múltiplos aparelhos exigem orçamento específico. Não confundir mensalidade comercial com tarifa do Firebase.

## Funções previstas
- Clientes, fornecedores, produtos, estoque, vendas e financeiro (contas a pagar/receber, vencimentos, relatórios).
- Lembretes locais do Android para contas e compromissos; verificar permissões, reinício e confiabilidade de agendamento.
- Material publicitário JPEG e compartilhamento **manual** por WhatsApp; não prometer disparo automático ou seleção de destinatários sem validação no Android/WhatsApp.
- Backup exportável, protegido e restaurável após troca de aparelho; envio por compartilhamento/email, sem presumir armazenamento permanente no email.
- Licenciamento/ativação por aparelho: possibilidade a definir, não requisito fechado.

## Modalidade 1 — um celular
SQLite local, funcionamento offline, sem Firebase obrigatório, backup exportável/restauração. Sem mensalidade de infraestrutura prevista. Capacidade limitada pelo armazenamento disponível no aparelho, não pela franquia de 1 GiB do Firestore.

## Modalidade 2 — dois celulares
- Celular 1: administrador, acesso completo, único com autorização de iniciar backup/restauração.
- Celular 2: operador, consulta e cadastro de clientes, fornecedores e produtos; sem acesso ao financeiro ou backup. Permissões impostas no backend/regras de segurança, não só pela interface.
- Firestore: base compartilhada na nuvem; SQLite em cada aparelho para dados locais/offline. Aparelhos podem estar em locais distintos, usando Wi-Fi ou dados móveis.
- Alteração salva com internet: envia à nuvem e propaga aos demais dispositivos; offline: salva localmente, indica **pendente**, e tenta reenviar quando houver conexão. Estados visíveis: sincronizado, aguardando internet, erro de sincronização.
- Evitar consultas repetitivas: listeners apenas para dados relevantes, paginação e consultas eficientes; leituras e gravações podem ser cobradas inclusive com listeners.
- Controlar conflitos de edição simultânea, transações de estoque, duplicidade/idempotência e exclusões; definir regras de autorização por usuário e cliente (isolamento multi-tenant).
- Backup diário separado da sincronização, iniciado apenas pelo administrador; precisa gerar cópia recuperável em destino seguro e registrar data/resultado. Backup do aparelho 1 pode não incluir alterações ainda offline no aparelho 2. A sincronização NÃO substitui backup, pois exclusões/erros também se propagam.
- Definir retenção de histórico, tratamento de falhas, criptografia, recuperação e testes de restauração.

## Custos e limites — estimativas, não contratação
Firestore Standard tem franquias gratuitas frequentemente citadas de 1 GiB armazenado, 50 mil leituras/dia, 20 mil gravações/dia, 20 mil exclusões/dia e 10 GiB/mês de saída; confirmar preços, limites e elegibilidade atuais no projeto/região antes de comercializar.
No Blaze, não se compra pacote fechado de 5/10/20/50/100 GiB: cobra-se consumo além das cotas aplicáveis. Exemplo **ilustrativo** usando US$ 0,15 por GiB-mês excedente e 1 GiB gratuito: 5 GiB total US$0,60; 10 GiB US$1,35; 20 GiB US$2,85; 50 GiB US$7,35; 100 GiB US$14,85 por mês **somente armazenamento**. A conversão discutida para US$14,85 foi ~R$82,56 na cotação consultada naquela ocasião, não cotação garantida. Operações, tráfego, backup gerenciado, impostos e região podem mudar o custo. **Dois aparelhos não exigem duplicar o banco**, mas podem aumentar operações.
Fontes de consulta: https://firebase.google.com/pricing/ e https://cloud.google.com/firestore/pricing?hl=pt-br

## Decisões pendentes / homologação
1. Validar requisitos reais do primeiro cliente, volume e quais operações o operador poderá realizar.
2. Definir esquema de dados, permissões e políticas de conflitos/offline.
3. Implementar protótipo isolado; testar dois celulares em redes distintas, desconexão, reconexão, alterações simultâneas e segurança.
4. Medir leituras/gravações, tráfego e custo; configurar alertas de orçamento (alerta não equivale a teto rígido).
5. Testar backup/restauração e retenção antes de vender mensalidade fixa.
6. Decidir hospedagem, licença, termos de serviço, privacidade/LGPD e suporte.
7. Não alterar o PDV em produção nem o app Salão MJ no ambiente 34 por causa deste planejamento.

## Organização
Este diretório é somente documentação de um **novo projeto de apps para clientes**; não contém alterações no código do PDV. Evoluir futuramente com especificações, protótipos, testes e decisões registradas.
