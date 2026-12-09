# Hotmart 37 — instalador R4 publicado

Em 09/12/2026, com autorização do proprietário, o e-mail de entrega das compras Hotmart passou a enviar o instalador **Universal R4 (10.469.0.9)**.

## O que entrou no R4 (testado e aprovado pelo proprietário)

- Standard: Cozinha e Motoboy/Entregas bloqueados, com janela "Disponível no Plano Plus" e botão do WhatsApp de migração.
- Fade de entrada de 4 s com logo/nome da empresa (ou "LEAL INFO PDV / Tudo pronto para o seu negócio crescer.").
- Tela principal do Standard sem a imagem "LealInfo Conectado PDV PRO", rodapé e título "LEAL INFO PDV".
- Pílula "⭐ Conheça o Plus" que abre o quadro preto e dourado do Plus (começa fechada).

## Verificação

- Release `hotmart-universal-r4`, arquivo `Leal_Info_PDV_Setup_Universal_R4.zip`.
- SHA-256 do ZIP: `c29be212faf0049fd0a8a1fc03b809e0f01f2aa41e7ec9f708073a1692dd67d8`.
- SHA-256 do instalador (igual ao pacote testado): `0ae9640603dea9e691681451bf707910089acdadc6464ed898ee01953bef4608`. Dentro do ZIP ele ainda se chama `Leal_Info_PDV_Setup_Universal_R3.exe` (só o nome).
- Chave pública de licença inalterada (SPKI `4cd30e83…bf16`), ativação `email-serial-v1`.
- `offer.json` → `downloadUrl` do R4 (commit b4c0171). QA run 48411288938 aprovado.
- Publicação autorizada (commit a234bd3, run 48412203575) com conferência do link R4 no pacote e saúde `configured/ready` aprovada.

## Como desfazer

Voltar o `downloadUrl` para `hotmart-universal-r3/Leal_Info_PDV_Setup_Universal_R3.zip` (R3 continua publicado), rodar o QA e publicar pelo pipeline autorizado. Compras já entregues mantêm o link recebido.

## Fora do escopo

GLOBAL 10.465, PETs, feeds, licenças e Firestore não foram alterados nesta entrega.
