# R2 — corrigir primeira abertura do produto universal

## Relato e diagnóstico delimitado

Adriano informou instalação concluída, seguida de erro direto: “O PET autorizado ainda não foi disponibilizado no canal deste cliente”. Corrigiu a resposta anterior e confirmou que não chegou a preencher e-mail/serial. Não foi coletado hash da instalação física; não atribuir o caso a download antigo como fato confirmado.

O código anterior ainda permitia entrar no primeiro provisionamento PET se a identificação do produto não se aplicasse ou se um perfil/licença anterior fosse reutilizado. A R2 remove essa dependência do produto universal, identifica o SKU também no binário e mantém os dados antigos separados.

## Correção e proteção

- Pasta do programa: `Program Files/LEAL INFO PDV UNIVERSAL`; atalho **LEAL INFO PDV UNIVERSAL**. Não sobrescreve a pasta do programa antigo.
- Dados/licença do produto: `LocalAppData/LealInfoPDV-Universal`. O perfil anterior `LealInfoPDV` e seus arquivos permanecem intactos; a ativação antiga não é herdada silenciosamente.
- Personalizações de tema do produto usam espaço próprio, mantendo o espaço legado.
- Licença antiga de hardware não pode pular a ativação por e-mail/serial no produto universal.
- Primeiro provisionamento de PET não é executado no SKU universal; PET já presente é validado e preservado. A identificação compilada mantém o modo universal mesmo sem o arquivo auxiliar.
- Reparo permitido somente para universal reconhecido, sem PET e sem transação pendente; edição desconhecida e PET existente continuam protegidos.
- NOVO CADASTRO/RECUPERAR BACKUP preservados; seletor pode iniciar na pasta de backups anterior, sem importar dados automaticamente.

## Evidências

[Windows 47674761727 — SUCCESS](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47674761727), código `544caa42cd0a88b0823ba4d39c82a6738e052e51`.

Instalação limpa com perfil antigo propositalmente presente; tela real de ativação abriu sem usar a licença antiga. Hashes confirmaram que programa, licença e dados antigos ficaram intactos. Reparo do universal aprovado; edição desconhecida e PET existente não foram sobrescritos. Também aprovados SQLite/backup, contrato de licença, ausência de marcador auxiliar, licença real com chave pública original, atualização local com reinício/saúde e recuperação após interrupção. Nenhuma nova licença foi emitida.

Evidências: [15997284369](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47674761727/artifacts/15997284369), SHA-256 `636b0bb7ad9e59a713ddb302998eb3e7cbced37f3a0feffdc4a8c38fe07e76ea`. JSON preservados em `qa/universal-release/evidence-r2/`.

## Arquivo corrigido

[Download atual — R2](https://chatgpt.com/library?file_id=libfile_b1b5c70f546c8191bc12976bac45bb82&account_id=personal).

Mesmo arquivo persistente, agora revisão **1**, substituindo o conteúdo R1; a versão anterior foi preservada no histórico. ZIP contém somente **Leal_Info_PDV_Setup_Universal_R2.exe**.

- ZIP: 85.712.381 bytes; SHA-256 `660b3ffe7e26f560dcfdb0d379a28ba564f12e87dad9a37bb89b8367b1d476fb`.
- EXE: SHA-256 `4b29d21f85b3315979a520ca9e71af6feea94c79a34a3290e06e0545b1df646a`.
- [Artefato GitHub 15997514050](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47674761727/artifacts/15997514050).

A correção foi disponibilizada para Adriano repetir o teste físico. Não declarar confirmação do computador dele antes de seu retorno. Código e documentos somente na branch QA/Baú; GLOBAL, feeds, instalações e dados dos clientes não foram modificados. Atualização ensaiada com pacote local 10.470, sem publicação dessa versão; leitura do canal GLOBAL real mantida. Automação Hotmart/Gmail ainda não implantada.
