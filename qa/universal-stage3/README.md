# Etapa 3 — instalador universal candidato, projeto 37

Esta pasta prepara exclusivamente homologação. Não é uma liberação comercial.

Reutiliza a receita e a ativação e-mail/serial aprovadas nas etapas 1 e 2. Compila o PET Loja separadamente e verifica que o núcleo não incorpora recursos de apresentação específicos de clientes. O payload universal não inclui PET, licença, banco ou configuração de cliente.

O instalador QA tem identidade e diretório exclusivos, raízes de dados isoladas, rotas de atualização de produção bloqueadas e recusa reinstalação sobre a pasta existente. A compilação comercial depende da homologação completa, incluindo ativação, restauração e atualização com os módulos corretos.

## Canais

- Loja 001: candidato offline PET 1.3, preservando a receita aprovada. Não foi publicado um feed.
- Casa 003: distribuição atual 10.468 monolítica; não converter automaticamente em PET antigo 1.1.
- Angra 005: preservar ZIP aprovado 1.22 e sua restrição de compatibilidade `<10.469`. Não editar apenas os limites para forçar aceitação.

As restrições são registradas em `channel-matrix.json`; um workflow verde comprova apenas os testes explicitamente registrados, e não aprovação dos canais bloqueados. O artefato QA não substitui o ZIP universal comercial solicitado.

## Windows comprovado

Execução [47601422361](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47601422361), commit `1634e018fe22be573f65b68431f0462de5733324`: **SUCCESS**.

- EXE Inno Setup compilado e instalado no Windows; todos os arquivos instalados conferidos pelo SHA-256.
- Executável instalado inicia o diagnóstico de isolamento; pastas operacionais não são criadas.
- Reinstalação recusada; executável e backup sentinela preservados.
- Telas reais de ativação (somente e-mail e serial) e primeiro acesso exibidas, com capturas.
- NOVO CADASTRO funciona; SQLite limpo sem administrador ou cliente predefinidos.
- Recuperação real pela implementação existente `FirstAccessSetup.RestoreLocalBackupAsync`; produto restaurado conferido e arquivo de backup original preservado.
- Administrador de teste criado e autenticado após a recuperação, inclusive novo login após logout. Isso não comprova o fluxo completo de animação/logon.
- A licença real aprovada na etapa 1 não foi reemitida nem alterada. A ativação real não foi repetida neste instalador.

### Artefatos

- [EXE de HOMOLOGAÇÃO](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47601422361/artifacts/15967203494), ZIP SHA-256 `78b49d588cb070203d68451035a608fd79c86e2320d44fdcbf212d077ed33c79`.
- [Evidências e capturas](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47601422361/artifacts/15967138688), ZIP SHA-256 `f8e2cafefb403ccc5039a1af0ef0e8d09255fff7fa5a7272994684e568116f72`.
- [Candidatos offline](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47601422361/artifacts/15967188570), ZIP SHA-256 `83d96343c799314da7363d8cd49cc06d542767264a471a6246ab32889167a0d8`.

**Etapa 3 integral ainda pendente:** os candidatos offline não são feeds ativos. Falta fornecer o PET independente atual da Casa, homologar a Angra 1.22 no núcleo candidato e validar obtenção/atualização pelo canal de homologação. Novos compradores também precisam de PET próprio, sem reaproveitar a identidade de cliente existente. O serviço Hotmart e envio de e-mail permanecem candidatos, sem implantação. Nenhuma publicação comercial/produção foi realizada.
