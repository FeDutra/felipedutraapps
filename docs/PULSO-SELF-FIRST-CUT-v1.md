# SELF · primeiro corte de cuidado e cartografia

## Escopo e identidade

Fonte-base: candidata `18ed2078`, preservando correções de casal e conexões Nati. CUIDADO (`◌`) é a bancada determinística no dock Self. Água, hábitos e cartografia são vistas/objetos do mesmo motor, não três agentes. ÂMAGO (`∴`, ID `amago`) é a mentora criada pela coordenação; autoria não equivale ao motor nem muda o destino das conversas. Identidades vivem em `assistantIdentity.ts`.

Casca `ProductionBench`: acervo à esquerda, trabalho ao centro, instrumentos à direita; `BenchTopMenu`, `MiniappHeader`, `AgentGlyph`, conexões e compositor global existentes preservados. Companion usa o mesmo workspace. Não há iframe de fornecedor, nova suíte, medicamentos, notificação, calendário executante, voz nova ou instalação Beaver neste corte.

Registro operacional: `BENCH_SKILLS.cuidado` vincula `self-care-records`, `pulso-miniapp-workflows`, `pulso-minimalismo`. A skill de mentoria é `self-inner-mentoring`. Licença/API Beaver foram estudadas anteriormente; este motor nativo pequeno guarda volume e proveniência que a conclusão booleana upstream não resolve. Não declarar Beaver instalado ou integrado.

## Fonte canônica e isolamento

Motor `scripts/self-care-engine.cjs`, SQLite `/root/.openclaw/private/pulso-self/care.sqlite`, diretório 0700/arquivo 0600, WAL e transação `BEGIN IMMEDIATE`. Fonte do cliente é API `/api/pulso/self-care`, nunca sessionStorage.

Chave composta `[ownerUid, profileId, contextId]`. Corte inicial apenas titular Fe/perfil Fe/contexto canônico com vínculo Self; outros perfis são recusados. Reaproveitar capacidade não compartilha diário nem dados. API valida identidade autenticada, perfil e sessão pela fonte oficial antes de abrir o motor. CLI também resolve titular e sessão oficiais, sem aceitar owner no payload.

Livro `pulso.self-care.v1`: `owner`, `profileId`, `contextId`, `revision`, `objects`. Objetos: `id`, `kind`, `title`, `demo`, `revision`, `createdAt`, `updatedAt`; água tem `amountMl` e `occurredAt`; hábito tem `checkins[{date,status}]`; cartografia tem `category` (declared/state/instrument/symbolic), `body`, `source`, `confirmation` (unconfirmed/confirmed/contested), `effectiveAt`.

## Operação por conversa e por agente

A Lótus não precisa da interface para gravar. Use o endpoint autenticado ou CLI oficial do próprio motor, com contexto da conversa correto. CLI: `node scripts/self-care-client.cjs`, JSON por stdin. Executar no checkout implantado, com ambiente protegido já configurado para Firebase Admin; não imprimir credenciais nem pedir chave nova. Falha de autorização do serviço não autoriza outra rota como contorno.

1. `{"action":"read","contextId":"ID_CANONICO_SELF"}` lê o livro/revisão.
2. Para novo copo, só após relato/mandato de registro real: `{"action":"save","contextId":"ID_CANONICO_SELF","requestId":"ID_ESTAVEL_DO_PEDIDO","baseRevision":0,"objectRevision":0,"value":{"kind":"water","title":"água","amountMl":300,"occurredAt":"ISO_COM_FUSO","demo":false}}`. Substituir revisão e horário pelos reais. Não supor 300 ml ou tomada pela existência deste exemplo.
3. Para corrigir, enviar `objectId`, `objectRevision` e `baseRevision` atuais; o valor completo passa pelo schema. Hábito usa datas locais São Paulo e estado done/skipped; não inferir atividade pessoal.
4. Resultado contém livro e IDs afetados. Repetir o mesmo requestId e payload após transporte incerto retorna o mesmo recibo, sem duplicar. Mesmo ID com outro payload é recusado. Conflito 409 exige ler e reconciliar, não trocar ID para forçar.
5. Releia `get` com `objectId` e `revision` antes de entregar. Emitir `<pulso-care context-id="CONTEXTO" object-id="OBJETO" revision="REVISAO" />` somente depois de disponível no cliente. Componente da mensagem oferece ver na MESA / abrir na bancada, ambos mesma referência. Para consumidor instalado anterior que ainda não entende a tag, gere links HTTP reais na candidata por `selfCareDeliveryUrl`, com client=fe, ambiente=self, bench=cuidado, context, care-object, care-revision e care-view=mesa|bench. O handler valida a mesma identidade/contexto/objeto/revisão antes de abrir; não é documento estático, não atualiza o app instalado e não cai em acervo genérico. Após SAVE próprio confirmado no mesmo objeto/contexto/perfilFe/origem aprovada, apenas care-revision da barra é atualizada por replaceState para permitir salvar e recarregar; links/mensagens originais permanecem imutáveis. Evento de outra superfície e leitura não atualizam a barra.
6. `receipt` consulta o requestId no mesmo contexto (completed/not_found), sem repetir mutação. `history` lê revisões do objeto; `export` retorna backup integral do contexto. `restore` recebe backup do mesmo titular/perfil/contexto e baseRevision; mescla, não remove registros atuais, e grava novas revisões auditáveis.

## Rascunhos, concorrência e entrega

Rascunhos em sessionStorage são exclusivos do owner/Fe/contexto/objeto, mantidos durante navegação e falha. Não são fonte compartilhada. Salvar é explícito. Dois editores não sobrescrevem revisões: livro e objeto usam CAS; fonte atualizada em outra superfície preserva edição divergente, snapshot limpo é atualizado. Mudança de conta ou perfil recusa resultado tardio; o endpoint usa workbenchFetch e a whitelist de transporte gerenciado, preservando origem e cabeçalho de perfil. Seleção/vista e rascunho são hidratados antes de persistir após recarga. Pedido incerto persiste com o mesmo requestId; a retomada consulta recibo e nunca cria outro ID por transporte incerto.

Tag `pulso-care` entra no parser comum exactDelivery, cartão da conversa e MESA real; MESA monta `SelfCareWorkspace`, não Markdown estático. Navegação verifica existência/revisão na API antes de abrir. Objeto/revisão/contexto inválidos não caem numa central. Revisão antiga oferece abrir revisão atual do mesmo objectId, preservando rascunho divergente e aviso; objeto ausente mantém apenas erro, sem botão de acervo genérico. Abrir CUIDADO não inicia voz; abrir destino CUIDADO não encerra voz existente. Bancada publica `pulso:bench-view` com objeto/revisão/dirty/snapshot para contexto do compositor.

A demonstração só nasce por ação explícita, tem IDs estáveis, `demo=true`, marca visível e separação do total real; não pré-registra consumo/hábito pessoal. Reabrir não recria exemplos. A cópia de recuperação exige confirmação após leitura/contagem na UI e jamais muda de titular.

## Provas e limites

`node --test scripts/test-self-care.cjs` cobre persistência/reabertura, idempotência, CAS concorrente, titular/contexto/perfil, demonstrações, fonte/confirmacão de cartografia, histórico, backup/recuperação e autenticação/contexto HTTP. `npm run check:agent-glyphs` inclui CUIDADO e ÂMAGO. Prova de build, navegador integrado, cliques dos dois destinos, edição/reload desktop/móvel e origem humana são recibos separados da implementação.

Não há promoção a Hosting/apps nem reinício pelo executor FORJA. Construção em branch não prova disponibilidade para Fe. Teste em navegador autenticado não equivale a Safari/iPhone físico ou aceite humano. Medicamentos, notificações, lembretes, motores externos, revisão semanal automatizada e busca GPT histórica continuam fora deste artefato.


## Correção de identidade · 17/12/2026

A frente e a bancada usam ÂMAGO (∴), a mesma identidade da agente amago. CUIDADO não é outra agente. O identificador de bancada cuidado permanece apenas como chave de compatibilidade para URLs, vínculos, revisões e rascunhos existentes; o dock resolve diretamente a identidade amago. Água, hábitos e cartografia continuam aplicativos/vistas da frente. O motor nativo continua sem integração Beaver/wger/Anki/BookLore; pesquisa e licença não constituem instalação. A conversa da agente permanece pendente de admissão oficial, independente desta correção visual.


## Motorização · 17/12/2026
Corte posterior autorizado: docs/PULSO-SELF-ENGINES-v1.md. Beaver/Ryot/wger ampliam ÂMAGO sem migrar os registros nativos. O glifo atual é SVG amago-core-v1 (identificador⟐,∴alias), documentado em docs/PULSO-AMAGO-GLYPH-v1.md. Estado implantado depende do recibo de promoção, não desta documentação.
