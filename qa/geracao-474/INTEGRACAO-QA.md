# Integração candidata 474 — 17/12/2026

## Escopo autorizado
015 = LEAL INFO LOJA, piloto único de migração. 016 = GELAMAQ e 017 = ANGRA VIDROS, reservas administrativas; não emitir licenças sem confirmação de disponibilidade. Outros clientes migram individualmente.

## Implementação offline
- gateway.mjs: handler de referência QA sobre Request/Response Node, isolado em /474/v1/catalog/{GLOBAL,PET,APK} e /474/v1/download/{GLOBAL,PET,APK}. Nenhuma rota de escrita/ativação. Token bearer opaco consultado pelo hash em armazenamento injetado. Licença ativa assinada vinculada à sessão, código e ativação, serial hash, escopo de componente. Oferta e hash verificados novamente no download. PET selecionado por identidade confiável, não pelo corpo. APK tem sessão independente do PDV, plano e catálogo próprios. Sem oferta legítima retorna available:false. O adaptador deve selecionar apenas ofertas superiores à versão informada e não revelar versões antigas. A validação da versão instalada no cliente continua obrigatória.
- gateway.test.mjs: 13 testes novos com identidades/chaves inteiramente sintéticas; reservas não equivalem a ativações.
- firestore.rules: bloqueio total por padrão, ainda não aplicado ao Firebase; não permite acesso direto de APK ou desktop.
- Teste local real em Node v24.24.0: node --test gateway.test.mjs policy.test.mjs, 34/34 (13 novos + 21 anteriores). Sem Windows/Android/Cloudflare/Firestore real. Não é homologação.

## Dependências ainda necessárias
1. Adaptadores reais 474-only de sessão, verificação de licença, catálogo imutável e armazenamento de artefatos. Emissão de sessão deve verificar prova da licença e autenticação APK, revogação, rate-limit e auditoria. Proteger serviço de emissão e download; não expor chaves privadas. O download em memória é apenas para QA e precisa ser substituído por fluxo com verificação apropriada e limites reais. O matcher de core congela 10.474 nesta etapa, deliberadamente; futuras GLOBALs exigem desenho de compatibilidade e aprovação própria.
2. Criar banco vazio no projeto separado após escolha de região e revisão de custos, aplicar regras fechadas, provisionar conta de serviço com IAM mínimo; regras Firestore não protegem acesso privilegiado de conta de serviço. Não reutilizar credenciais dos legados. Nenhum banco, conta ou licença criada nesta etapa.
3. Integrar ao desktop candidato os endpoints e assinaturas, sem mudar GLOBAL publicada. Aplicação deve verificar assinatura, hash, identidade ativa, estado local, versão, preservar rollback e garantir independência GLOBAL/PET. O protocolo QA não é o wire atual do R4 ou 10.474 existentes.
4. Encontrar fonte Android 0.2.26 e manter pacote/certificado de instalação para atualização in-app. Validar certificado real do APK (não basta claim assinado). QR, senha/biometria, autenticação por email+serial, 4G/5G, Wi-Fi e reconexão do host exigem homologação completa.
5. Migração 015: inventário somente leitura, plano de transição que mantém identidade, dados, licença, PET 1.1 e vínculo; prova de recuperação e rollback, sem revogar fonte antes de confirmação; publicar somente após testes reais e autorização. 016/017 não ativar nesta etapa.
6. Ambiente 474 permanece sem URL pública do Worker e sem deploy de aplicação. Nenhuma GLOBAL, APK, PET, Hotmart ou ambiente antigo alterados.

Nenhum resultado deste ensaio autoriza publicação ou migração efetiva.
