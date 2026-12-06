# Ativação por e-mail e serial — candidata do modelo 37

Decisão do proprietário em 05/12/2026: instalação limpa; informar E-MAIL e SERIAL DA LICENÇA; conferir o par no cadastro de licenças; preservar a abertura e o primeiro acesso já existentes (NOVO CADASTRO / RECUPERAR BACKUP). O vínculo não é o nome da empresa, o Windows ou o computador.

## Implementação isolada

- `prepare_email.py` reutiliza a receita modular 37, primeiro acesso e proteção de restauração existentes. A integração do servidor é pontual; o método `BlockForRestore` é preservado.
- `src/EmailSerialActivation.cs`: normalização do e-mail/serial, consulta HTTPS exata, limite de resposta e validação da licença assinada. A instalação nova não calcula um serial de hardware para ativar.
- `src/NetworkLicense.cs`: mantém o construtor binário original de `LicenseTerms`, os planos, limites, assinatura RSA-PSS e licenças antigas. A identidade da nova licença é o resumo do e-mail e de um serial aleatório de 128 bits; a identidade técnica local da rede continua separada.
- A ativação protege o estado com DPAPI e escrita atômica. Não substitui o cliente de uma instalação já licenciada, não aceita revisão anterior e não altera banco, backup ou PET.
- `cloud/public`: candidata do painel do vendedor; emite e-mail/serial e licença assinada. A chave privada permanece cifrada no cadastro protegido do vendedor e somente é usada em memória no painel desbloqueado. Não há chave privada no PDV.
- `cloud/firestore.rules`: somente leitura exata de um identificador imprevisível de ativação. Clientes não podem listar chaves, emitir licenças, ler a carteira de clientes ou a chave de assinatura. Os dados de ativação não são enviados a serviços de e-mail automaticamente.

## Publicação ainda não realizada

Os arquivos do painel e regras estão neste diretório QA; não substituem os arquivos operacionais em `tools/licensing-cloud`. A existência de credencial de publicação no GitHub Actions foi verificada sem expor seu conteúdo; isso não equivale a publicar ou validar a licença real do proprietário.

Para colocar o modelo em uso é necessário promover/publicar o painel e as regras revisadas e emitir uma licença real pelo vendedor autorizado. Licenças antigas permanecem válidas; não podem ser convertidas para outro vínculo adulterando a assinatura. A validação de laboratório usa exclusivamente chave e cliente sintéticos.

Esta candidata não é a conclusão do instalador universal comercial. Os feeds independentes `clients/001/pet/version.json` e `clients/005/pet/version.json` consultados estavam ausentes. O primeiro provisionamento do PET numa instalação nova e o ciclo completo de atualização do setup continuam sem homologação. Não entregar um instalador neutro como se esse ciclo estivesse pronto, nem substituir feeds por pacotes de outro cliente.

GLOBAL oficial, Loja 10.468, canais publicados e instalações de clientes não foram alterados. A promoção está sujeita ao teste, apresentação e aprovação previstos no `AGENTS.md` do repositório.
