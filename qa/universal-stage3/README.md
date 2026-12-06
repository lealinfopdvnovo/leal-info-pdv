# Etapa 3 — instalador universal candidato, projeto 37

Esta pasta prepara exclusivamente homologação. Não é uma liberação comercial.

Reutiliza a receita e a ativação e-mail/serial aprovadas nas etapas 1 e 2. Compila o PET Loja antes de retirar do núcleo os recursos de apresentação específicos dos clientes. O payload universal não inclui PET, licença, banco ou configuração de cliente.

O instalador QA tem identidade e diretório exclusivos, raízes de dados isoladas, rotas de atualização de produção bloqueadas e recusa reinstalação sobre a pasta existente. A compilação comercial depende da homologação completa, incluindo ativação, restauração e atualização com os módulos corretos.

## Canais

- Loja 001: candidato offline PET 1.3, preservando a receita aprovada. Não foi publicado um feed.
- Casa 003: distribuição atual 10.468 monolítica; não converter automaticamente em PET antigo 1.1.
- Angra 005: preservar ZIP aprovado 1.22 e sua restrição de compatibilidade `<10.469`. Não editar apenas os limites para forçar aceitação.

As restrições são registradas em `channel-matrix.json`; um workflow verde comprova apenas os testes explicitamente registrados, e não aprovação dos canais bloqueados. O artefato QA não substitui o ZIP universal comercial solicitado.
