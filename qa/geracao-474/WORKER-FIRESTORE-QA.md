# Worker 474 — integração candidata, 17/12/2026

## Arquivos implementados (QA)
- firestore-adapter.mjs: API Firestore REST somente GET, endpoint fixo leal-info-pdv-474/(default), valida nome retornado e geração. IDs de sessão/ativação por SHA256; coleção generations/474/sessions474, licences474, catalog474. PET selecionado por código + hash de ativação; sem pesquisa por e-mail ou fallback. Oferta deve estar publicada no catálogo e ser mais nova; assinatura, escopo e hash são conferidos novamente pelo gateway. Não há emissão, revogação ou atualização de documentos neste adaptador.
- worker-474.mjs: entrypoint isolado, responde 503 sem GENERATION=474 e GATEWAY_ENABLED=true, chaves públicas distintas, identidade de APK e bindings exclusivos TOKEN_PROVIDER_474 e ARTIFACTS_474. Não foi implantado. O provedor de token precisa ser dedicado e retornar OAuth de curta duração autorizado apenas ao projeto 474. A identidade IAM, emissão de token e armazenamento de artefatos reais não existem ainda. Não reutilizar segredos, service bindings ou buckets legados.
- firestore-adapter.test.mjs: 11 novos testes em Node (transporte Firestore simulado, chaves sintéticas). 45/45 no teste local combinado. CI Windows/Linux solicitado. Não são teste de acesso real ao Firebase ou execução real do runtime Cloudflare.
- .github/workflows/geracao-474-gateway-qa.yml: apenas testes sintéticos, permissões contents:read, sem segredos ou deploy.

## Proposta para próxima fase, não executada
1. Criar identidade dedicada de leitura para o projeto 474, sem papéis Editor/Owner, sem acesso a outro projeto. Avaliar identidade federada/credencial de curta duração; caso seja necessária chave persistente, armazenar exclusivamente como segredo do serviço protegido, não em código, log ou chat. Revisar o papel mínimo para GET por documento, revogação e auditoria.
2. Provar conexão real ao Firestore inicialmente vazio, com consulta GET a um documento inexistente e um teste de negação de escrita (sem efetuar escrita). Manter as regras Firebase deny-all para clientes; identidade IAM autorizada é uma camada diferente.
3. Prover armazenamento privado de artefato exclusivo e limites de custo. Não ativar R2 ou serviço pago sem autorização. O buffer de 32 MiB do candidato serve apenas ao ensaio; arquivos maiores necessitam entrega por streaming com verificação segura e teste.
4. Preparar emissor de sessão e autenticação APK verificada por e-mail+serial/ativação. Não é suficiente uma conta Firebase Auth. Vincular sessão, revogação e licença do mesmo cliente. Localizar fonte Android real e preservar pacote/chave, QR e vínculo.
5. Executar testes end-to-end do Worker e do PDV/APK isolados antes de qualquer mudança no 015.

Sem deploy, sem migração, sem emissão de licença. GLOBAL 10.470/10.474 publicadas, APK comercial, Hotmart, ambientes 34/37 e clientes anteriores não alterados.
