# Backup protegido — Hotmart 37

Cópia criada em 07/12/2026 a pedido do proprietário. O repositório é público; somente o conteúdo criptografado foi enviado. Nenhum JSON de credencial em texto aberto ou senha de recuperação foi incluído.

- Arquivo: `hotmart37-20261207.json.asc`
- Formato: OpenPGP simétrico, AES-256, compatível com GnuPG.
- SHA-256 do arquivo criptografado: `4bd12fe572e846800b27d01210d19a6f31ae2eace91516cd09232bc2c8a958ed`
- Material de recuperação privado: `Hotmart37_Recuperacao_Privada.txt`, entregue separadamente ao proprietário entre seus arquivos salvos no ChatGPT. Não copiar esse documento para o GitHub.

## Recuperação autorizada

Obter o arquivo criptografado e o documento privado de recuperação. Usar uma ferramenta OpenPGP compatível e fornecer a senha privadamente. Exemplo local:

```sh
gpg --output hotmart37.json --decrypt hotmart37-20261207.json.asc
```

Não registrar a senha ou o JSON recuperado em logs, commits ou artifacts. Sem o material de recuperação, este arquivo não pode ser aberto. Se a credencial Google for revogada, restaurar o backup não a reativa.

O teste de recuperação local comparou o arquivo restaurado byte a byte com o original e passou. Este backup não significa que a credencial foi instalada no Cloudflare nem que a entrega automática Hotmart está pronta.
