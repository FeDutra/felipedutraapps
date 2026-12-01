# TRAMA v0.6 · perfis, visão geral e publicação

27/11/2026. Baseline09f351f9. Pedido de Fe: revisão de uso real, recuperação dos três perfis, último perfil persistido, abertura sempre em visão geral, remover “meu trabalho” e “projetos” ambíguos, ampliar dados e menus centrais, processo de publicação real.

- Entrada em trabalho real; demo separado, explícito e acessível. Perfil salvo por proprietário/contexto no navegador, restaurado antes de usar o acervo. Abrir/reabrir sempre em visão geral, inclusive após fechar no calendário. Rascunho não salvo continua recuperável e não é descartado por navegação.
- Perfil e conteúdos à esquerda, vistas no centro, ferramentas à direita, usando a mesma ProductionBench. Campanhas são filtros dos conteúdos, não projetos artificiais. Criar conteúdo herda perfil/campanha selecionados. Handles completos quebram linha, sem desaparecer em reticências.
- Visão geral: elaboração/revisão/aprovados, sem data, datas vencidas, imagem faltante, publicações confirmadas, pendências acionáveis, próximas datas e leituras disponíveis com fonte/período. Não mistura contagem editorial com alcance ou simula métricas ausentes. Snapshot existente carrega automaticamente.
- Publicação no centro: prévia → rascunho → verificação → confirmação da revisão/perfil → mesma identidade de post → recibo/permalink. Testada com motor controlado, não publicada na conta real. Serviço mantém idempotência e bloqueia repetição incerta, perfil divergente e revisão antiga.
- Leitura oficial mantém três canais ativos e dois canários DRAFT. Não reconectar ou recriar canários. A URL de mídia real responde404; plano restrito em proposals/TRAMA-PUBLIC-MEDIA-v1.md. Não abrir todos os uploads. Falta conteúdo autoral escolhido e autorização da imagem pública/reload. Sem gasto, alteração nativa ou publicação externa.

Reuso: contrato de retomada por titular/contexto, anatomia central de vistas e distinção produção/métricas serve aos demais Ambientes; dados/permissões não migram. Perfil persistido é local ao navegador, não sincronização entre dispositivos.

## Correção adicional de autenticação

Conferência física revelou sessão técnica no lugar da pessoal após reload. `ensurePrivatePreviewAuthReady` consultava `currentUser` antes da hidratação do Firebase; agora aguarda `authStateReady()` antes do fallback anônimo. Teste específico prova que a identidade pessoal persistida nunca é substituída durante a hidratação. Login pessoal também acessível diretamente na biblioteca quando necessário. Total17 testes domínio/API/autenticação +11cenáriosUI controlados. Candidata d0a21279.

## Piloto real autorizado e publicado · 27/11/2026, 12:19

Fe autorizou usar o post do demo no perfil vazio. Publicado um único post de imagem em @ladoesquerdodocerebro: “um detalhe muda a história”, arte “o olhar muda tudo”, legenda original do demo. Rodapé alterado de NÃO PUBLICAR para PUBLICAÇÃO DE TESTE. Demo original e dois canários técnicos preservados.

Fluxo real em bastidor: render JPEG1080, ARCA na conta pessoal/contexto pulso_business, pauta/revisão/aprovação, rascunho Postiz, URL pública exata/hash, confirmação autorizada, promoção do mesmo post, reconciliação. Nenhum clique humano manual simulado; a autorização veio do chat e a execução usou o adaptador real. Credenciais existentes usadas no processo, sem exposição, rotação ou nova permissão de conta.

Link: https://www.instagram.com/p/DgP_IT1m959/ . Postiz cmwz4lxnj0008ni76dgbd4p93, estado PUBLISHED. Meta18031138463697459, GET oficial200 confirmou username, legenda, tipo IMAGE, permalink e horário12:19:38. Recibo published persistido na TRAMA para o conteúdo f02d0a48-553c-4bef-8eeb-309a23e0c83d, revisão3.

Exposta somente a imagem /pulso-trama/uploads/2026/11/27/5df6821010b553d143a1b5ff2fadff761.jpg; GET200/image-jpeg/hashconfere. Painel, API e imagem alheia continuam404. Nginxvalidado e reloadexecutado combackup; Chatwoot e Postiznão reiniciados. Rollbackprivado em proof/trama-publication-pilot/ROLLBACK.md. Journal persistido antes de efeitos; não repetir upload, draft ou publish.

Homologado este piloto de imagem única/imediata pelo backend. Não amplia para carrossel, vídeo, agendamento futuro, outras contas ou publicação automática. Provas privadas não devem ser enviadas ao repositório público.
