> **Escopo retificado pelo proprietário após este registro:** o produto é universal e não depende das migrações dos clientes Casa, Loja, Gelamaq ou Angra. As pendências de clientes descritas abaixo são históricas, não bloqueios deste setup. [Entrega posterior e evidências](./INSTALADOR-UNIVERSAL-ENTREGUE.md).

# Etapa 3 — setup universal candidato testado em Windows

## Pedido e autorização

Adriano autorizou preparar canais de homologação e executar a etapa 3 do instalador, sem publicar em produção. Continuidade dentro do projeto 37, mesma branch QA do PR41. As etapas 1 e 2 aprovadas foram reaproveitadas.

## Ação realizada

Fontes e workflow em `qa/universal-stage3/`, branch `qa/licenca-email-serial-37-20261205`. Commit de código testado: `1634e018fe22be573f65b68431f0462de5733324`.

Instalador Windows Inno Setup de homologação com diretório/AppId exclusivos, raízes de dados isoladas e produção bloqueada. Payload sem PET, licença, banco ou configuração de cliente. A ausência de apresentação de cliente embutida foi verificada no assembly. O PET Loja 001/1.3 foi compilado separadamente pela receita aprovada; hash `bf4cac2ac1050ec272d04b4dffa507e37ec910a5c3f005e364affe0b8d491ffc`.

## Testes comprovados

[Execução 47601422361 — SUCCESS](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47601422361).

- Instalação limpa real do EXE em Windows; arquivos conferidos por SHA-256; executável instalado iniciou o diagnóstico de isolamento.
- Reinstalação recusada, preservando executável e backup sentinela. Nenhuma pasta operacional criada.
- Telas Windows reais de e-mail/serial e NOVO CADASTRO/RECUPERAR BACKUP exibidas e capturadas; botão NOVO CADASTRO validado.
- Banco novo sem clientes/administrador predefinidos.
- Restauração real de SQLite pela implementação existente do primeiro acesso; produto restaurado conferido; arquivo original do backup preservado byte a byte.
- Administrador de teste criado, login e segundo login após logout aprovados na camada de autenticação.

A ativação real já aprovada na etapa 1 não foi repetida neste instalador. Não foi validado o fluxo completo de animação/logon nem a atualização por canais reais neste setup. Não confundir tela de ativação exibida com licença real ativada nesta execução.

## Artefatos e integridade

| Artefato | Identificação | SHA-256 do ZIP |
|---|---|---|
| EXE de homologação, não comercial | [15967203494](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47601422361/artifacts/15967203494) | `78b49d588cb070203d68451035a608fd79c86e2320d44fdcbf212d077ed33c79` |
| Evidências e capturas | [15967138688](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47601422361/artifacts/15967138688) | `f8e2cafefb403ccc5039a1af0ef0e8d09255fff7fa5a7272994684e568116f72` |
| Candidatos offline, não publicados | [15967188570](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47601422361/artifacts/15967188570) | `83d96343c799314da7363d8cd49cc06d542767264a471a6246ab32889167a0d8` |

Relatórios JSON essenciais também preservados junto ao fonte QA, em `qa/universal-stage3/evidence-approved/`. Os artefatos do Actions têm retenção própria e exigem acesso ao repositório privado.

## Publicação

Somente commits na branch QA e documentação neste Baú. Nenhum feed de produção, licença, instalação, banco, backup de cliente, GLOBAL oficial ou Loja foi alterado. O setup comercial final não foi liberado. PR41 permanece rascunho.

## Pendências técnicas — etapa 3 integral não concluída

| Canal | Situação verificada | Continuidade necessária |
|---|---|---|
| Loja 001 | PET 1.3 candidato offline, receita preservada | Disponibilizar no canal de homologação e validar obtenção completa pelo setup |
| Casa 003 | Distribuição atual 10.468 ainda monolítica; feed antigo 10.444 não representa a instalação atual | Extrair/preservar o PET atual em módulo independente e testar; não usar template antigo |
| Angra 005 | PET QA 1.22 preservado com hash `e14ef5b1cbf887d074b6205a51cc7e5cf11d65d4820255ff8124e56042055176`; declara GLOBAL >=10.468 e <10.469 | Validar o módulo na base candidata antes de ampliar compatibilidade; não forçar só o manifesto |
| Novo comprador | Serviço candidato reserva identidade própria, com provisionamento PET pendente | Gerar PET próprio sem atribuir personalizações/identidade de cliente existente |

Canais independentes de produção 001/003/005 permaneceram ausentes na verificação da etapa 2 (HTTP404). Os pacotes desta etapa são offline, não feeds ativos. Hotmart/Gmail continuam candidatos não implantados. Nenhum destes pendentes foi declarado aprovado ou publicado.
