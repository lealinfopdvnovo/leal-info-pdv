# Próximos clientes — etapa 1 (QA isolado)
Escopo autorizado: transformar o piloto 014 em recepção comum para novas instalações. Não é GLOBAL 10.470, não é atualização da Hotmart, não é reparo de instalações R4 existentes.
 
- Referência física: 014 / núcleo 10.473 / PET 1.8; aviso novo após reinício e instalação confirmados pelo proprietário. Publicação: run 49939081392.
- O componente experimental não é um PET: será integrado exclusivamente numa futura base comum aprovada. Não transporta LIA, fade particular, arquivos de clientes, APK ou dados.
- Identidade lida da licença DPAPI assinada, código dinâmico vinculado à ativação e contrato e-mail + serial (universal-v1). A configuração local é apenas uma indicação, nunca autoridade de licença. Standard, Plus e Pro usam a mesma consulta. Ausência válida de PET é 0.0; pasta parcial, manifesto/hash/identidade/compatibilidade incorretos recusados. Versões de PET 1.x.
- Conserva notificador original e preferência de iniciar com Windows; não baixa/instala por conta própria, não cria licença, não muda banco, não altera catálogo. O helper experimental exige marcador explícito na futura DLL comum e por isso não inicia em nenhuma base existente.
- Testes com identidades sintéticas 015, 016 e 987654321, nenhuma licença real emitida. O workflow usa o binário de referência 10.473 e janela do notificador original. Sem segredos de produção ou artefato distribuído.
 
## Etapa seguinte
Integrar o helper à inicialização comum após ativação válida e antes do login, sem exigir PET nem interação de login; registrar exatamente um helper por instalação, conforme preferência do notificador e com verificação de integridade. Preservar a abertura Standard e aplicar a mesma abertura a Plus/Pro comuns; LIA somente PET privado. Preservar o APK e o host de sincronização originais. Testar primeira ativação e primeiro PET real em ambiente novo isolado, update 1.x, rejeição cruzada, rollback, reinício e Wi-Fi/4G/5G.
 
Não publicar, não criar instalador comercial e não trocar Hotmart até autorização específica. GLOBAL 10.470, 001,002,003,005,007,010,014 continuam protegidos. O R4 10.471 original tem bloqueio independente de manifesto/transação e não pode receber este helper simplesmente via feed. O caminho de migração das instalações existentes deverá ser decidido separadamente.
