# Fase 2 — PET 006
O candidato 1.16 foi compilado a partir da referência PET 1.15 para uso com o APK 0.2.20. Nenhuma versão foi aplicada no PC por esta execução. A GLOBAL não foi alterada. O 007 não recebeu atualização.

[Build e testes 49199693870](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/actions/runs/49199693870) · [Fontes](https://github.com/lealinfopdvnovo/leal-info-apps-clientes/tree/cd04830dfa3e32f8192c44f604b47204aa742e32/PETs)

| Arquivos | Mudança |
|---|---|
| PETs/Shared e background | Extração do código de desktop do 006, incluindo QR, vínculo protegido, consultas, transporte e retomada |
| PETs/006/apk.json | Configuração específica com identidade, versão e parâmetros compatíveis com o vínculo 1.15 |
| PETs/tests e .github/workflows/pets-shared-006.yml | Comparação com o original, isolamento por cliente e carregamento pela DLL original da GLOBAL |
| HASHES-FONTE-CANDIDATO.json | Inventário individual dos caminhos e hashes |
 
| SHA-256 | Referência | Candidato |
|---|---|---|
| Pacote PET interno | c576f97649676d82694a0b8cf2dc8e91da05b5f0503134e203217ca0209cdf3c | ad9b4f54ddc1dd8f2faa4e74ec81c3d5ce1c36a6526dfa47339d49eecf80e89f |
| Artefato externo | d70f82f1f51dc50f7432cb604bb271d00788ea34d35d37f33c2f38f347f0dba1 | 14adb73394b1fa4c8ed177485f5a093a4906ea7ec056439ac678f3bd456c00af |

O build gravou o hash da nova DLL em SHA256.txt no artefato 16712450933. A reconferência independente desse arquivo após download permanece pendente. A DLL anterior e o APK de referência estão documentados em FASE-2-REFERENCIA-006.md.

Passaram no Windows o carregamento pelo núcleo original, a recusa de identidade divergente, leitura de vínculo legado DPAPI sem regravação, formato dos dois QR, consulta criptografada de produto, bloqueio de plano com licenças de teste, retomada do processo e desvínculo. Houve uma falha anterior no prazo de 1,5 segundo para abertura do listener. A comparação subsequente entre as duas versões passou. A causa da variação de tempo permanece sem comprovação.

PENDENTE: assinatura e entrega pela bandeirinha PET, leitura do APK físico, uso do vínculo real preservado, consulta de vendas e financeiro no aparelho, Internet via relay e 4G/5G, reinício real do Windows e recusa cruzada com licenças reais. O fluxo de login com seleção de empresa e a configuração dos serviços para múltiplos clientes ainda não foram homologados. Workers e APK não foram republicados.

O candidato permanece sem assinatura no Actions. Não houve mudança de catálogo a reverter. Para uma futura implantação, preservar vínculo e pacote assinado anterior e seguir ROTEIRO-FASE-2-006.md para a reversão por versão corretiva. Fase 2 ainda não homologada de ponta a ponta.