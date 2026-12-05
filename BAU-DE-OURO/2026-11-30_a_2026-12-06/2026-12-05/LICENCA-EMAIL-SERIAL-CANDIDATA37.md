# Validação — e-mail + serial no modelo 37

Data: 2026-12-05 (America/Sao_Paulo).

## Pedido

Ativação com e-mail e serial vitalício consultados no cadastro de licenças, sem vínculo com a numeração do Windows/hardware. Reaproveitar NOVO CADASTRO / RECUPERAR BACKUP do 37 e preservar GLOBAL/PET, dados e clientes existentes.

## Ação feita

Candidata em `qa/licenca-email-serial-37-20261205`; código validado `31aa371d2d81188aaca149dc454143a915cecb4b`. Receita 37 existente, sem substituir o servidor por arquivo antigo; proteção BlockForRestore, assinatura RSA-PSS e construtor binário original de LicenseTerms mantidos. Painel e regras de ativação são candidatos dentro de qa/email-license/cloud; nenhum segredo ou cadastro de cliente foi incluído.

## Teste

[Windows e Firestore — execução 47564097929](https://github.com/lealinfopdvnovo/leal-info-pdv/actions/runs/47564097929) — SUCCESS.

- Assinatura, e-mail/serial incorretos, licença inativa/vencida, revisão anterior e outro código de cliente rejeitados.
- Reativação em estado novo com identificação técnica diferente; mesma ativação lida em outro processo.
- Tela real renderizada com os dois campos, sem número gerado do computador.
- Backup existente: ZIP real restaurado e banco reaberto; ZIP inválido rejeitado; instalação com usuário exige restauração administrativa.
- Contratos modulares e PET original 001 v1.3 verificados; origens aprovadas 10.467 e 10.468 identificadas sem alterá-las.
- Dois processos reais do PDV modular confirmaram health.json com licença de e-mail/serial sintética e PET original.
- Emulador Firestore: leitura exata de chave permitida; listagem/escrita por clientes, carteira e chave privada negadas.
- Configuração de publicação do projeto esperado e credencial presentes; nenhum conteúdo da credencial exibido ou persistido como artefato.

Artefato de evidências: 15951008171, SHA-256 ZIP `0d741b889ac9c22bcf6b468a36026b520effbac6ab8acc61e703c94b3a94185e`.

## Publicação

NÃO PUBLICADO. Nenhum canal GLOBAL/PET, instalação real ou cadastro real de licença foi alterado. Testes usaram exclusivamente chave de assinatura sintética em memória do runner; chave pública QA somente em cópia temporária. Não equivalem à ativação real do proprietário.

## Pendências

- Aprovação após a apresentação dos testes, conforme AGENTS.md, antes da promoção do licenciamento.
- Publicar painel e regras revisadas e emitir licença real pelo vendedor autorizado.
- Instalador universal completo ainda não aprovado: primeiro provisionamento PET e atualização pelo canal real numa instalação nova continuam pendentes; os feeds independentes de PET consultados para 001/005 estavam ausentes. Esta implementação não corrige isso automaticamente e não deve ser entregue como setup comercial concluído.
