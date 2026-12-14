# Roteiro de homologação — Fase 2, somente PET 006
Estado: PENDENTE. Referência confirmada pelo proprietário: PET 006 1.15 + APK 0.2.20. Candidato proposto: PET 1.16, ainda não homologado nem autorizado como “pronto”.

Não instalar ZIP sem assinatura como atualização. A execução física começa somente com pacote verificado no canal PET 006. Nenhuma atualização GLOBAL faz parte deste roteiro.

## Antes da atualização
Registrar versão do PET e do APK; confirmar cliente 006 e plano Plus da licença ativa. Preservar o pacote anterior e o arquivo mobile-006-pairing.bin sem abrir/exibir seu conteúdo. Confirmar uma consulta com o vínculo já existente, em rede local e pela Internet. Não desvincular nesta etapa.

## Matriz
| Teste | Procedimento | Critério de aprovação | Estado |
|---|---|---|---|
| Instalação/atualização APK | Manter 0.2.20 instalado e verificar sua versão; testar instalação em aparelho de homologação separado quando disponível | Aplicativo abre, assinatura/pacote corretos | PENDENTE físico |
| Bandeirinha PET | Receber somente oferta 006 1.x e aplicar pelo notificador existente | GLOBAL mantém versão/hash; nenhuma oferta chega ao 007 ou aos demais | PENDENTE |
| Identidade | Abrir sincronização após aplicar o PET | Cliente 006; plano exclusivamente da licença assinada | PENDENTE físico |
| Vínculo existente | Consultar pelo celular já vinculado, sem novo QR | Mesma autorização, sem pedido inesperado de revínculo | PENDENTE físico |
| QR local | Depois de validar a preservação, realizar desvínculo deliberado e novo vínculo no ambiente de teste | QR local, confirmação de referência, consultas autenticadas | PENDENTE físico |
| QR Internet | Gerar com Internet marcada; celular em outra rede/4G/5G | QR visível, vínculo e consulta pelo relay legado do 006 | PENDENTE |
| Produtos | Consultar produto conhecido e comparar nome/preço/estoque | Dados correspondem ao PDV 006 | PENDENTE físico |
| Vendas | Consultar venda conhecida e período correspondente | Valor/data/itens correspondem ao PDV 006 | PENDENTE físico |
| Financeiro | Consultar períodos/caixa disponíveis no APK de referência | Totais/períodos correspondem ao PDV 006 | PENDENTE físico |
| Plano | Conferir Plus no 006 e negativos Standard em ambiente isolado; Pro 007 somente Fase 3 | Standard não libera APK/Cozinha/Motoboy; Plus/Pro conforme licença | PENDENTE produção |
| Retomada | Fechar/abrir PDV; reiniciar Windows e entrar no mesmo usuário | Vínculo preservado; host retoma; nenhum login de operador fabricado | PENDENTE físico |
| Acesso cruzado | Teste autenticado de código/ativação divergente, sem alterar dados de outro cliente | Sem retorno de dados de outro PET; sessão legítima continua funcionando | PENDENTE produção |
| Desvincular/revincular | Por último, desvincular explicitamente e vincular de novo | Autorização anterior deixa de funcionar; nova funciona | PENDENTE físico |

## Evidência exigida
Para cada linha: versão, transporte, resultado observado e referência de log sem e-mail completo, serial, chave ou token. Testes com fixtures devem ser identificados como tais; não equivalem a licenças reais nem a teste físico.
Fila offline e WhatsApp do fechamento: FORA DO ESCOPO. Não criar essas funções nesta rodada.

## Rollback
Antes de publicar, fixar o pacote assinado anterior e registrar o estado do catálogo/registro de autostart. Preservar endpoints e vínculo do 006. Não apagar banco, backup ou pastas pessoais.
Se for preciso voltar depois de instalada versão superior, respeitar a proteção contra downgrade: preparar um PET corretivo de versão 1.x superior que restaure os binários/contratos anteriores, assinar e testar antes da oferta. Retomar o host anterior de forma controlada, sem dois listeners simultâneos. O simples retorno do catálogo para 1.15 não garante rollback do PET já instalado.
APK 0.2.20 e workers permanecem iguais nesta extração; nenhuma reinstalação/downgrade do APK é prevista.

## Portões
Só declarar Fase 2 homologada após a matriz aplicável passar. Parar e entregar relatório antes do piloto 007. O 007 exige sua confirmação antes de seguir aos demais. 002 e 004 permanecem bloqueados até inventário.
