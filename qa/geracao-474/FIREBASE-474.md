# Firebase 474 — configuração confirmada em 17/12/2026

- Projeto exclusivo: leal-info-pdv-474, plano Spark (console confirmou US$ 0/mês, sem upgrade).
- Firestore edição Standard, banco (default), região southamerica-east1 (São Paulo). Escolhida para proximidade aos clientes brasileiros; a localização do banco não pode ser alterada diretamente após a criação.
- Banco criado no modo produção, sem coleções/documentos. Regra publicada conferida no console: rules_version = '2'; service cloud.firestore { match /databases/{database}/documents { match /{document=**} { allow read, write: if false; } } }. Nenhuma regra aberta.
- Laboratório de regras no console: get no caminho fictício qa-deny-test/synthetic sem autenticação → "Leitura negada no simulador"; create no mesmo caminho com campo sintético test=synthetic → "Gravação negada no simulador". Nenhuma escrita real. Isso valida a regra simulada, não substitui teste de integração IAM/API.
- Authentication inicializado. Único provedor configurado: E-mail/senha ativado. Link de e-mail sem senha não ativado. Lista de usuários verificada vazia. Nenhum usuário, licença, serial, chave de serviço ou vínculo criado.
- Backups automáticos do Firestore não habilitados: console exige plano Blaze. Não criar cobrança nem promover plano sem autorização.
- O provedor Auth não confere licença PDV por si só; criar conta não deve permitir acesso a dados nem autorizar APK. A implementação deve validar email verificado + licença/serial + identidade de ativação e vínculo no gateway. Não liberar acesso direto por usuário autenticado. Conta de serviço/IAM mínimo e adaptação de autenticação existentes ainda pendentes.
- 015 LEAL INFO LOJA segue ativo no ambiente anterior, não migrado. 016 GELAMAQ e 017 ANGRA VIDROS somente reservados. Nada alterado nos ambientes anteriores, GLOBAL, Hotmart, APK em produção ou Worker 474 nesta etapa. Nenhum PET publicado.
- Evidência anterior: run 50149125987, gateway QA 34/34 em Windows e 34/34 em Linux. Não confundir testes sintéticos e simulador com homologação física.

Links: https://console.firebase.google.com/project/leal-info-pdv-474/firestore e https://console.firebase.google.com/project/leal-info-pdv-474/authentication/users
