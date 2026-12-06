# Etapa 2 — primeiro PET após ativação (candidata isolada do projeto 37)

Autorização do proprietário nesta conversa: executar a etapa 2 em teste isolado, sem alterar produção. A etapa 3 (instalador comercial final) e publicação continuam separadas.

## Implementação

Reutiliza exatamente a receita modular 37, ativação por e-mail/serial e primeiro acesso existentes. Só acrescenta na cópia descartável do núcleo o primeiro provisionamento. As fontes de todos os PETs existentes são comparadas antes/depois e precisam permanecer idênticas.

- Antes de obter PET, exige licença assinada, ativa, com cliente e validade conferidos.
- Consulta exclusivamente `clients/{cliente-da-licenca}/pet/version.json` na origem oficial, schema v2. Sem fallback para Loja, Casa ou outro cliente.
- Confere SHA-256 do pacote, limites, dois arquivos exatos, identidade/versão/compatibilidade do manifesto e metadados do DLL sem executar a biblioteca.
- Primeiro PET é ativado atomicamente em pasta protegida; personalização já existente nunca é substituída por esse caminho. A cápsula de migração legada continua sob seu mecanismo original.
- Confirmação de carregamento pelo processo original, nonce e horários identificam a primeira instalação. Interrupção deixa diário persistente; na próxima abertura, recuperação confere hashes e restaura o estado sem PET, arquivando o módulo pendente. Não altera banco/licença/backups.
- Helper elevado é o próprio executável instalado, com modo restrito, que revalida a assinatura e baixa novamente apenas do canal oficial. Não executa PET como administrador. A confirmação é gravada pelo processo normal.
- Clientes adicionais deixam de depender de uma lista fechada: a permissão depende da identidade da licença já validada. Clientes explicitamente inativos, incluindo 004, continuam recusados. Nenhum PET de cliente novo é inventado automaticamente.
- Licença aceita de servidor em rede fornece sua prova assinada ao primeiro provisionamento, sem alterar limites/regras de rede.

## Limites de entrega

Nenhum feed, release ou instalação real é modificado. O canal independente 001 consultado continuava 404. Sem um feed compatível disponibilizado pelo proprietário, o programa deve recusar a primeira instalação desse PET, preservando os demais; isso NÃO pode ser descrito como atualização publicada.

23 verificações aprovadas em Windows (execução 47599696378): download com transporte de teste, rejeições, módulo original Loja 1.3 preservado byte a byte, carregamento pelo loader real com PET sintético 999, dados preservados, interrupção de processo e recuperação. O PET sintético nunca integra um instalador comercial. Teste em processo não equivale a instalação final/UAC/login completo no computador do cliente.

Workflow: `.github/workflows/pet_first_provisioning_qa.yml`. Sem credenciais de publicação e com permissões somente de leitura.

## Resultado comprovado

- Commit testado: `6e6b1074f90cdcd66d440242739eb202b8c0faf6`.
- https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47599696378 — SUCCESS.
- Artifact 15966208257; ZIP SHA-256 `3b6458c6f896a614934c02562a579d611604c4f16f7f91b633414ea4320e0990`.
- Canais reais 001, 003 e 005 consultados: HTTP 404. Nenhum foi alterado.
- O DLL 001 foi recompilado pela receita já validada; teste verificou esse mesmo DLL byte a byte no estágio, e fontes personalizadas ficaram intactas. Isso não é comparação com uma instalação física atual.
- Os downloads dos testes usam transporte de teste com URLs HTTPS oficiais; não comprovam disponibilidade de um pacote no canal real nem instalação/UAC/login de um setup final.
- Conclusão: candidata de primeiro provisionamento validada em isolamento. Liberação comercial continua bloqueada pela ausência dos canais compatíveis e pela etapa 3 não executada.
