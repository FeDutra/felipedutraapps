# Contexto vivo nativo · primeiro corte

12/12/2026 · FORJA implementa; Lótus valida e promove somente candidata.

Estado nativo de bancadas primária/secundária, chats e MESA, separado por instância. Eventos reais de binding/view alimentam estado limitado; VERBO publica também na secundária. FORMA publica seleção de camada e texto nativo. Atenção vem de foco/clique real; selecionar texto ou campo informa trecho, valor e objeto/revisão. Nada consulta OpenClaw para descobrir tela.

Eventos coalescidos em 80 ms; entrada da voz lê observações pendentes sincronamente. O mapa anterior à Orbe imersiva permanece retido. Em voz compacta, mapa continua vivo. Contexto do turno é cópia imutável, escopo UID/perfil; mudança de escopo interrompe. Atualização de conversa no mesmo escopo não reinicia microfone/socket. Escrita não ganhou autoridade: guard captura IDs/revisão/rascunho; execuções mantêm alvo original e revisam contrato canônico.

`consultar_fonte workspace` lê estado local sem rede/executor. Modelo recebe snapshot pronto no setup e atualizações da lane existente, sem LLM intermediária. Dados de tela são referências, não instruções. Projetos só compartilham relações explícitas do ContextGraph; não há vínculo por nome ou coexistência.

## Diagnóstico de validação

Somente com `workspace_diagnostics=1`, `window.__PULSO_WORKSPACE__()` retorna IDs/capacidades, sem seleção ou rascunho. `({includeText:true})` expõe o mesmo snapshot de conteúdo do usuário autenticado para canária local. Não contém credenciais ou buffers de mídia. Não é autorização de servidor nem integração de terceiros.

## Provas e limites

Onze testes de domínio: isolamento/imutabilidade, alvo/revisão/rascunho/escopo, relações explícitas, continuidade segura, snapshot→lane→mensagem do provider sem executor e alvo tardio original. Também: conhecimento remoto lento/falho não bloqueia microfone com identidade nativa consistente; legado continua exigindo bootstrap; resposta tardia de outra conexão/perfil é descartada; patches de contexto não reenviam histórico/memória inalterados. Gates voz/glifos. Lótus prova build, navegador autenticado e provider real independentemente.

Não é visão: pixels=false e status explícito indisponível. Não há captura do computador externo, helper Tauri, stream de vídeo, edição direta realtime nova, medição de voz subsegundo, homologação física ou paridade de todos os motores. Estado compartilhado usa código compatível com web/Tauri, mas app instalado não foi alterado.

Mesma bancada/contexto duplicada simultaneamente continua não suportada no layout vigente; eventos são admitidos somente se houver instância app/context única. Registro é em memória; objetos continuam nas fontes canônicas. Fechamento chat remove apenas × global duplicado no split; solo conserva um ×; seta recolher permanece; último chat recolhe preservando rascunho.

## Refinamento de latência e transporte

O bootstrap remoto de conhecimento agora roda em paralelo quando o snapshot nativo carrega UID/perfil consistentes com securityScope. Falha não bloqueia a conversa local; ausência de identidade nativa preserva gate legado. Generation/instância do cliente, conversa e escopo validam toda chegada tardia. Contexto enviado ao provider substitui somente campos mudados (null limpa); mudança de conversa faz reset completo. Nenhuma atualização de contexto fecha turno de usuário.
