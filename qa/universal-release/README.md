> **Revisão atual: R2.** Corrige a entrada indevida no provisionamento PET relatada na primeira abertura. Instala em `Program Files/LEAL INFO PDV UNIVERSAL`, usa perfil de dados próprio `LocalAppData/LealInfoPDV-Universal` e mantém o programa, o banco e a licença anteriores. O atalho correto é **LEAL INFO PDV UNIVERSAL**. A identificação do produto também está no binário; ausência do arquivo auxiliar não o transforma em cliente PET. Licença de hardware antiga não pode pular a ativação por e-mail/serial.
>
> [Windows R2 47674761727 — SUCCESS](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47674761727), código `544caa42cd0a88b0823ba4d39c82a6738e052e51`. ZIP SHA-256 `660b3ffe7e26f560dcfdb0d379a28ba564f12e87dad9a37bb89b8367b1d476fb`; EXE SHA-256 `4b29d21f85b3315979a520ca9e71af6feea94c79a34a3290e06e0545b1df646a`. [Download atualizado, revisão 1](https://chatgpt.com/library?file_id=libfile_b1b5c70f546c8191bc12976bac45bb82&account_id=personal). Contém `Leal_Info_PDV_Setup_Universal_R2.exe`.
>
> O ensaio confirmou abertura com perfil antigo presente, preservação dos arquivos antigos, reparo seguro do produto universal, proteção de PET/edição desconhecida, licença real, restauração SQLite, atualização local/reinício e recuperação externa. Resultados atuais em `evidence-r2/`; os registros abaixo referem-se também à primeira revisão e mantêm seu contexto histórico. Nada foi publicado nos feeds de produção.

# Instalador universal LEAL INFO PDV — projeto 37

Produto limpo para novos compradores, sem dependência dos PETs de Loja, Casa, Gelamaq ou Angra Vidros. As migrações desses clientes são trabalhos separados e não são pré-requisitos deste instalador.

## Comportamento

- Instalação normal em Program Files, sem código de isolamento QA no binário distribuído.
- Ativação por e-mail e serial, com chave pública original do vendedor. Nenhuma licença é incluída no pacote.
- Identificação do produto pelo arquivo público `universal.profile`, preservado nas atualizações. Isso permite usar licenças de e-mail/serial já emitidas, sem reemissão ou mudança da chave do proprietário. Os planos e limites continuam validados pela licença assinada.
- NOVO CADASTRO ou RECUPERAR BACKUP usa a implementação existente.
- Sem PET presente, o produto universal usa o canal comum; não baixa personalização de cliente existente. Um PET já presente continua sob as verificações originais e não é ignorado ou sobrescrito.
- O catálogo GLOBAL legado é lido apenas no produto universal; versões mais antigas não são instaladas. Uma atualização do núcleo sem suporte à ativação universal é recusada antes de substituir arquivos.
- Instalação preexistente é preservada: o setup recusa sobrescrevê-la e orienta o uso do ATUALIZAR.

## Proteções

Somente receitas e testes na branch QA. Não publica feeds, não modifica os PDVs instalados, não reemite licenças e não habilita vendas/envio de e-mail automaticamente. O ZIP contém somente o setup, sem bancos, cadastros, credenciais ou personalizações.

## Testes e evidências

O workflow `universal_release_candidate.yml` instala o EXE normal em Windows descartável, verifica hashes, abre a tela real de ativação e testa novo cadastro e restauração SQLite. Os testes de licenças sintéticas cobrem Standard/Plus/Pro, assinatura JavaScript, DPAPI, modo universal e preservação de PET existente.

O teste de atualização utiliza a licença real do proprietário, lida somente para homologação, com a assinatura original preservada. A versão 10.470 desse ensaio existe apenas no runner: não é uma versão publicada ou reservada em produção. O atualizador externo real aplica o pacote local, reinicia o programa, exige a confirmação de saúde e testa recuperação após interrupção. Credenciais e licença privada não entram nos artefatos.

A leitura do canal GLOBAL público é testada. O ensaio 10.470 usa pacote local, sem publicar ou aplicar uma atualização remota nova em produção. Consultar os JSON da execução aprovada para resultados e limites exatos; este documento sozinho não declara aprovação do workflow.

## Execução aprovada e pacote entregue

[Windows 47670268050 — SUCCESS](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47670268050), código `69f4cf7de0e3e333c9a6df0c7ece8bba6d2a5f13`.

- Instalador normal 10.469, `.exe` dentro de `Leal_Info_PDV_Setup_Universal.zip`.
- SHA-256 do ZIP: `82fbf15bfcd48add8dafcc8dbdebe2741a7bd89689b65f7962550f66a790f661`.
- SHA-256 do EXE: `a763118bbd715fb3ea85d9633b4435a1cf49e8dbe83a4e2a56dbe1224d7d2030`.
- [Pacote GitHub](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47670268050/artifacts/15996483236).
- [Evidências Windows](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47670268050/artifacts/15996398567), SHA-256 do ZIP de evidências `940d4ff58b83f3c8a4cc9b555124d80e96825e9825d75ec98fd049d98fda6fc6`.
- [Download preservado](https://chatgpt.com/library?file_id=libfile_b1b5c70f546c8191bc12976bac45bb82&account_id=personal).

A assinatura original da licença real foi aceita no fluxo do aplicativo, preservada após a atualização local/reinício; dados restaurados e backup sentinela também preservados. A recuperação por worker externo após interrupção foi confirmada por diário e hashes. O pacote foi conferido por SHA-256 e contém somente o instalador EXE.

Limites: o canal GLOBAL real foi consultado; não havia atualização nova para o produto. A aplicação 10.470 foi ensaio local isolado, sem publicar nova atualização remota. A autenticação do usuário foi testada na camada Auth; não se declara cobertura de todas as telas operacionais do PDV. Hotmart/Gmail permanecem serviço candidato, sem implantação ou envio real de licença nesta execução.
