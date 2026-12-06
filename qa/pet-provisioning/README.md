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

Testes planejados em Windows: download com transporte de teste, rejeições, módulo original Loja 1.3 preservado byte a byte, carregamento pelo loader real com PET sintético 999, dados preservados, interrupção de processo e recuperação. O PET sintético nunca integra um instalador comercial. Teste em processo não equivale a instalação final/UAC/login completo no computador do cliente.

Workflow: `.github/workflows/pet_first_provisioning_qa.yml`. Sem credenciais de publicação e com permissões somente de leitura.
