# PET 006 1.10 / APK 0.2.12

Escopo: homologação 006, GLOBAL 10.470. Primeiro acesso e recuperação com código de quatro números por e-mail, senha numérica de 4 a 12 dígitos e atualização no aplicativo.

APK/PET compilados e testes automatizados aprovados no repositório privado apps-clientes, fonte 6edf1a28009f00410297684f9f964d82e160bd47. Backend final 84b5f4a3ed9eb00b883fb021dfd1e7d76de3ec24, testes de Durable Objects SQLite e RPC aprovados. Serviço /health confirmou enabled=true, ready=true após implantação run 49053657716. Gateway de e-mail reutiliza credenciais existentes, sem alteração das rotas HTTP públicas.

APK SHA256: fbb149567badb76655715560f3c4272c6d11c0ce8cf8fcb15efa89b36548c3c7. PET ZIP SHA256: 582cb1a4a55ff540d39747696fc1741364b63b0c8cc3e24eb55c9a954d427ae2.

Publicação condicionada a serviço pronto; catálogo compare-and-swap exclusivamente 006 de 1.9 para 1.10. Demais clientes preservados. Teste físico de primeiro acesso, recuperação e instalação Android ainda pendente; nenhum e-mail de teste foi enviado.
