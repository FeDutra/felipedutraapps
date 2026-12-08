# Consumidor real de controle — candidata isolada · 08/12/2026

**Implementado e testado no consumidor real copiado; não aplicado ao workspace, processos, config ou navegador.**

## Arquivos e uso revisável

- `scripts/runtime-request-authority.cjs`: ingresso HTTP real `/api/pulso/runtime-requests`, registrado no servidor oficial por duas linhas em `scripts/production-workbench-server.cjs`. Revalida Bearer Firebase com revogação e owner canônico por UID+e-mail. Lê sessão canônica; nega negócio mesmo para Fe; ignora ator/chave fornecidos no payload. Cria request e snapshot de autoridade atomicamente, sem salvar token. Repetição idêntica é idempotente, alteração com mesmo ID gera 409.
- `runtime-candidate/scripts/pulso_runtime_authority.mjs`: consumidor de autoridade. Sempre relê sessão por contextId. `profileId` de negócio nega toda execução genérica, incluindo request legado e contexto sem prefixo `client_`. Body dizendo `fe` não vence sessão Sara.
- `runtime-candidate/scripts/pulso_openclaw_runtime_adapter.mjs`: snapshot do adapter real com admissão ANTES de ações determinísticas, anexos, seleção/modelos, normal/steering e Gateway. Erro de admissão devolve texto humano e estado bloqueado, sem cancelar outra execução já em curso. Novo ingresso tem entrada/ator/chave restaurados do snapshot server-only após o worker. Não confia em actor/runtimeAuthority do JSON.
- `proof/runtime-adapter.patch`: diff mínimo sobre o adapter do workspace cujo hash está em `proof/base-hashes.txt`. Patch unificado sem contexto (`git apply --unidiff-zero` apenas após conferir hash base). Não aplicar com fuzz em outro baseline; reconciliar alterações concorrentes. O módulo de guarda precisa ser instalado ao lado dele. Não aplicar esta cópia inteira sobre um adapter que mudou.
- Worker Python não foi alterado: o `requestId/contextId` atravessa `build_payload`, e o adapter relê a fonte imutável por esse ID. Teste executa a função real via AST e prova restauração depois de adulterar a fila.

## Pré-requisito obrigatório das Rules

`authority-firestore.rules.fragment` contém match deny e a exclusão exata de `pulso_request_authorities` da regra genérica. **Ambos são necessários**: Firestore une permissões dos matches; um deny específico sozinho não vence allow genérico. Não registrar nem usar o ingresso como origem imutável antes de publicar e testar essa exclusão. Rules não foram editadas nesta branch; integração pertence à Lótus. Casos esperados estão em `authority-rule-cases.json`.

## Compatibilidade e limites deliberados

- LIVE de Fe em sessão canônica pessoal conserva texto/voz/Presença/intervenção. Sessões antigas sem profileId, exceto client/public, continuam no caminho **legacy_owner_only_queue_unattested**. Não inventa UID e não é prova de autenticação nova. Base de confiança continua a fila owner-only + ingressos de servidor já confiáveis. A auditoria deve manter lista desses produtores; APIs novas nunca ganham esse legado por default.
- A origem pública tem ramo próprio: precisa da sessão pública canônica (`bootstrapVersion=public-isolated-v1`, `fallbackAllowed=false`, chave exata `agent:lotus-conversa:pulso:<opaque>`) E request canônica com `source=fe_site_public`, mesmo contexto/chave/publicSurface. Flag no payload não concede o ramo. Conteúdo e rota vêm da fila canônica; nada retorna a main. Comando determinístico é pulado e comandos slash são suprimidos nas duas chamadas chat.send. **Não muda o funcionamento do chat público válido por bloqueio total.**
- Achado independente: registro instalado de lotus-conversa declara `tools.profile=full`. Isso sozinho não prova política efetiva irrestrita porque existem outras camadas; tampouco prova isolamento. `lotus-conversa-tools.proposed.json` propõe exclusivamente `tools.deny:["*"]` para esse agente, preservando modelo/chat e demais agentes. **Não usar `tools.allow:[]`: o matcher genérico instalado interpreta vazio como ausência de restrição.** Matcher/pipeline reais foram testados; config não foi aplicada, catálogo/harness e chat público end-to-end ainda não homologados. Logo não declarar proteção universal de produto via público.
- Contexto de negócio recusa generic tools até broker+agente dedicado homologados. Não habilita runtime de Sara/Gabi. Fe ainda pode consultar/editar conteúdo pelas APIs já permitidas. Negação do novo pedido não termina nem aborta turno que já estava executando antes do gate.
- Ingresso v1 suporta conversa textual, texto transcrito e Presença sem anexos. Anexos são rejeitados com `attachment_authority_not_integrated` (409), para não perder a extração existente. **Não migrar todos os envios de uma vez.** Preservar o caminho legado Fe de anexos até integração de proveniência da extração, metadata e estados; negócio é negado também nesse legado pelo guard canônico.
- Recuperação/rotação: autoridade vinculada à chave antiga bloqueia se a chave canônica mudar; não remapeia silenciosamente. É fail-closed, mas continuidade de requests novos após rotação ainda precisa de consumidor server-side que reemita binding autenticado. Legado Fe segue rotação canônica como antes.
- Não há prova de latência real de voz após novas leituras Firestore. Testes preservam modo e conteúdo, não homologam requisito de latência.

## Pontos exatos de substituição frontend — sem mudanças concorrentes na UI

Na base b2f6b5e7 e na worktree de UI lida:

1. `src/apps/pulso/services/lotusOpenClawClient.ts`, `queueRequest`, retorno `requestsService.createRequest(cleanPayload)` (~207): conversas passam por aqui, inclusive chamadas da página LIVE em texto/Presença. Obter `authService.getCurrentUser().getIdToken()`, POST autenticado para o novo ingresso, usando requestId/contextId/input/mode/originMode/profileId; preservar o ID retornado e reler a request existente para contrato atual de UI. **Não fazer fallback para setDoc se HTTP falhar.** Não migrar anexos antes do requisito anterior.
2. `src/apps/pulso/services/firestorePulsoRepository.ts`, `saveRequest` (~563), `setDoc` (~583): backend genérico atual de todas as requests. Não substituir indiscriminadamente: inclui tipos não conversacionais. Interceptar apenas conversation_command no novo transporte quando seu shape estiver integrado; resto tem regra própria. `requestsService.createRequest` (~16) é apenas wrapper.
3. `src/apps/pulso/pages/LivePage.tsx`: `lotusOpenClawClient.queueRequest` (~4434 e ~4840); grava metadata de anexos depois da admissão (~4900). Essa escrita não pode mudar o snapshot imutável; será necessário contrato de extração/documento derivado server-owned.
4. `switchSessionModel` no mesmo client (~94) continua rota própria protegida pelas Rules; não converter para conversation_command. Adapter canônico bloqueia perfil negócio antes de chegar ao switch.
5. Steering atual é classificado pelo worker depois de criar a request: `deliveryMode=steer` entra no adapter. Não é necessário confiar em um campo de frontend para autorizá-lo; o gate vem antes do branch normal/steer. Cada intervenção deve ter própria identidade imutável quando o frontend for migrado.
6. `functions/src/publicConversation/index.ts` (~284 e ~427) produz requests públicas por Admin SDK, com sessão própria (~325). Não migrar para ingresso owner nem permitir fallback Fe. `functions/src/requests.ts` e ingest usam `PULSO_INGEST_TOKEN`, não login Firebase; nenhum token foi consultado/exposto. `processMeeting.ts` autentica token e grava reuniões, mas não cria diretamente pulso_requests no código auditado; isso não comprova isolamento dos seus demais efeitos.

## Testes executados

- 35 casos: boundary anterior/backend; ingresso real; consumidor; ingresso → build_payload real → consumidor; matcher/pipeline instalados.
- 3 casos executam `main` real do snapshot do adapter com leitor de autoridade e ação determinística injetados: negócio normal/Presença/steer não chega à ação nem Gateway; Fe texto/Presença conserva chave e executa a ação; público inválido não cai em main.
- `node --check` adapter e módulos; `git diff --check`.

Loader de teste usa dependências **somente leitura** do workspace atual para imports não modificados. Não testa serviço implantado nem rede. O único executor runtime é a Lótus se/quando integrar; esta branch não iniciou executor, cron, hook ou serviço.

## Gate de promoção desta revisão

Pode afirmar: implementação do consumidor candidato e negativas locais; negação de negócio por sessão canônica sem main fallback na candidata. Não pode afirmar: UID imutável em todos os produtores enquanto frontend legado existe; isolamento host público; ferramentas de negócio disponíveis; latência de voz; publicação/aceite de cliente. Revisão e promoção precisam escolher esse corte explicitamente, com Rules first e recibo de destino.

## Integração no checkout da interface — 08/12/2026

O produtor `lotusOpenClawClient.queueRequest` agora envia texto/voz transcrita/Presença ao ingresso autenticado, pelo `workbenchTransport` já existente. Falha HTTP nunca volta à escrita direta. Anexos conservam o produtor de extração owner-only, e continuam sujeitos ao gate do adapter na candidata. Origem/modo, contexto do objeto, histórico, mensagem e alvo de execução são congelados no snapshot server-owned; campos de autoridade são derivados no servidor.

Rules do checkout incluem deny específico **e** exclusão do match genérico para `pulso_request_authorities`. A Rules API oficial validou 31 casos (15 regressões + 16 operações negadas na autoridade, para owner/Sara/Gabi/anônimo), sem publicação. Prova: `artifacts/pulso-sara-access-20261208/candidate-authority-rule-tests.json` no workspace operacional.

Continuam não aplicados: adapter live, Rules live, serviço oficial, Hosting, convites/grants. Nenhum resultado local prova latência de voz ou isolamento de ferramentas públicas. O negócio continua sem runtime genérico; não anunciar conversa de cliente disponível. O typecheck global mantém os erros preexistentes, comparados com o log baseline; build configurado para ignorá-los não é typecheck verde.
