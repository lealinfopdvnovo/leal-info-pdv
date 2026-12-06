> **Revisão substituída pela R2.** O link persistente agora entrega R2 (revisão 1). Os hashes e testes abaixo descrevem R1, preservados como histórico. [Correção e hashes atuais R2](./INSTALADOR-UNIVERSAL-R2-CORRECAO-PET.md).

# Instalador universal — entrega e evidências Windows

## Retificação expressa de escopo

Adriano esclareceu que o setup é um produto universal limpo para venda. Não é direcionado a Loja Leal Info, Casa do Adriano, Gelamaq ou Angra Vidros. As migrações dos PETs desses clientes **não são pré-requisitos** deste instalador. A afirmação anterior que condicionou a etapa 3 à separação do PET da Casa foi corrigida; não retomar essas migrações por causa desta entrega.

## Ações concluídas

Mantido o projeto 37 e a branch `qa/licenca-email-serial-37-20261205` (PR41 em rascunho). Receitas operacionais originais do repositório não foram publicadas ou substituídas. Implementação em `qa/universal-stage3/universal/`; empacotamento normal em `qa/universal-release/`.

O setup normal instala o produto limpo e usa e-mail/serial assinados. `universal.profile` identifica o produto instalado, sem conceder plano ou licença. Licenças de e-mail/serial existentes podem ser utilizadas sem reemissão; os novos fluxos de compra também incluem perfil universal assinado. Um PET já presente, inclusive incompleto, continua protegido pela validação original. O instalador recusa sobrescrever uma instalação existente.

Mantidas as opções NOVO CADASTRO e RECUPERAR BACKUP. O produto sem PET usa o canal comum, sem solicitar arquivos dos clientes atuais. Leitura compatível com o catálogo GLOBAL legado e bloqueio de downgrade. Pacote que não preserve a ativação universal é recusado antes de substituir o núcleo.

## Entrega preservada

[Leal_Info_PDV_Setup_Universal.zip](https://chatgpt.com/library?file_id=libfile_b1b5c70f546c8191bc12976bac45bb82&account_id=personal)

Caminho: `/LEAL INFO PDV/Instalador universal/2026-12-06/Leal_Info_PDV_Setup_Universal.zip`.

Conteúdo: somente `Leal_Info_PDV_Setup_Universal.exe`, dependências indispensáveis incluídas no instalador. 85.695.416 bytes no ZIP. Binário normal, sem isolamento QA embutido, banco, licença, segredo ou PET de cliente.

- Versão do instalador/núcleo incluído: **10.469**, produto universal candidato do projeto 37. Não representa atualização enviada aos clientes existentes.
- SHA-256 ZIP: `82fbf15bfcd48add8dafcc8dbdebe2741a7bd89689b65f7962550f66a790f661`.
- SHA-256 EXE: `a763118bbd715fb3ea85d9633b4435a1cf49e8dbe83a4e2a56dbe1224d7d2030`.
- [Artefato GitHub 15996483236](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47670268050/artifacts/15996483236).

## Testes comprovados

[Execução Windows 47670268050 — SUCCESS](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47670268050). Código testado `69f4cf7de0e3e333c9a6df0c7ece8bba6d2a5f13`; documentação posterior `b8f7ec6236a4077c6dfec83f9bae54488023c9ff`.

| Verificação | Resultado e limite |
|---|---|
| Instalação limpa real | EXE instalado no diretório normal Windows; hashes de todos os arquivos conferidos; tela real de ativação aberta |
| Proteção da reinstalação | Recusou sobrescrever a instalação; executável e backup sentinela preservados |
| Primeiro acesso | Telas reais exibidas/capturadas; NOVO CADASTRO e RECUPERAR BACKUP preservados; banco sem administrador predefinido |
| Restauração | SQLite real restaurado pela implementação existente; produto conferido; backup original inalterado |
| Autenticação | Administrador de teste criado e autenticado, inclusive após logout; não é cobertura integral das telas de operação |
| Contrato universal | 23 verificações: Standard/Plus/Pro, assinatura JavaScript/DPAPI, licença existente, proteção de PET, catálogo GLOBAL real, bloqueio de downgrade e de atualização incompatível |
| Licença real | Licença do proprietário lida sob autorização, somente para Windows descartável, sem reemissão, alteração de cadastro ou exposição; assinatura/chave pública originais |
| Atualização local completa | Worker real aplicou o pacote de ensaio, reiniciou o aplicativo real e confirmou saúde; licença e dados restaurados preservados |
| Recuperação externa | Interrupção no ponto de cópia do DLL; recuperação confirmada por diário e hashes; backup sentinela preservado |

A versão **10.470** aparece somente no ensaio local do runner; não foi publicada, reservada ou aplicada aos clientes. O canal GLOBAL público consultado continua 10.463 e não foi alterado. A atualização local ensaiada não deve ser descrita como download/aplicação de uma nova versão remota em produção.

[Evidências 15996398567](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47670268050/artifacts/15996398567), ZIP SHA-256 `940d4ff58b83f3c8a4cc9b555124d80e96825e9825d75ec98fd049d98fda6fc6`. Relatórios JSON essenciais preservados em `qa/universal-release/evidence-approved/`.

## Publicação e continuidade

Somente arquivos e testes na branch QA, este registro documental e o ZIP disponibilizado ao proprietário. Nenhuma atualização publicada em produção; GLOBAL oficial, instalações e dados dos clientes preservados. Credenciais e licença privada de homologação removidas do runner antes de exportar evidências.

A integração automática Hotmart/Gmail permanece serviço candidato não implantado; não foi feita compra, envio real de e-mail ou emissão de nova licença comercial nesta execução. A entrega do instalador não equivale a ativar essa automação. Não se declara ensaio de nova atualização remota publicada nem cobertura de todas as telas do PDV.
