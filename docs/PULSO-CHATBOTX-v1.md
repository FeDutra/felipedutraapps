# ChatbotX Community no VÍNCULO · v1

05/12/2026. Tarefa EIXO cce82fe9-3b89-880d-9c93-4cea285e9ba8, BACKLOG 836f6a0a-a880-89dc-a326-ff80037cea16. Mandato: incorporar capacidade à plataforma, não escolher aplicativo isolado.

## Fonte e fronteiras

Upstream ChatbotXIO/ChatbotX c9e9476d2d04f5a2c53f2ceca923ecd052429108. API documentada e implementação em `apps/builder/src/features/flows/api/public.ts`, schema `action.ts`, route `/api/[[...rest]]`, workspace-token-auth e channel-integrations. Community MIT, exceto árvore Enterprise comercial. Nenhum código Enterprise copiado.

ChatbotX governa fluxos/rascunhos/canais do seu workspace. PULSO governa titular, contexto, superfície, referências exatas, journal e autonomia. CRM Twenty, Mautic, Postiz e seus dados não foram substituídos nem copiados. Contrato reaproveitável em Business/Self/Home/Out por binding explícito; um workspace por contexto, sem cruzamento implícito. Studio não recebe ofício de relação por inferência.

## Capacidade deste corte

- Criar fluxo com sequência de mensagens de texto em **rascunho não publicado**.
- Listar/abrir fluxo real; editar texto dos nós preservando IDs, condições e conexões existentes.
- Consultar canais e contatos do motor, sem importá-los para CRM.
- Entrega exata da mesma fonte no VÍNCULO e na MESA interativa pelo contrato compartilhado.
- Preservar edição por aba/conta/contexto/objeto; conflito de revisão não sobrescreve a fonte nem texto local. Recuperação explícita da edição anterior.
- Journal durável antes do efeito, identidade do pedido e chave idempotente upstream; resultado incerto não é reenviado. Consulta de recibo explícita.

Não implementados neste corte: edição visual de condições/ramificações; publicação/ativação de fluxo; conexão OAuth de canais; envio a terceiros; importação/sincronização CRM; publicação social. APIs de escrita são whitelist de rascunhos, não proxy genérico. O motor contém capacidades mais amplas que a superfície integrada.

Skill operacional: `pulso-miniapp-workflows`; interface: `pulso-minimalismo`. Fonte factual permanece neste documento e no recibo da missão.

## Contrato de operação

Adaptador `scripts/chatbotx-api.cjs`, export `createChatbotxEngine().execute(payload)` para agente e `createChatbotxApi()` para runner. HTTP POST `/api/pulso/vinculo/chatbotx`, Firebase ID token validado, titular Fe e e-mail verificado. Ações: status/list/get/create/save/channels/contacts/receipt.

Config protegida `0600`, somente servidor: `/root/.openclaw/private/pulso-chatbotx/config.json`; `{baseUrl:"http://127.0.0.1:3432",contexts:{pulso_business:{workspaceId,token,ownerEmail}}}`. Não incluir valores de token em fonte, recibo, console ou frontend. Endpoint restrito a loopback; redirecionamento recusado. API upstream usa `Authorization: Bearer` e `x-workspace-id`.

Criação: `{action:"create",contextId,name,messages:["texto"],requestId}`. Salvar: `{action:"save",contextId,flowId,revision,messages:[{nodeId,stepId,text}],requestId}`. O adaptador relê a fonte antes de salvar; revision é SHA256 da resposta canônica. Persistência do motor é pela API, nunca acesso SQL.

Journal de comandos é auxiliar e não replica fluxos: `commands.sqlite` no mesmo diretório protegido. Estado pending exige reconciliação da fonte; rejected prova resposta de recusa sem efeito da mutação; done carrega recibo. Erro de releitura depois de mutação mantém pending, nunca é tratado como ausência de efeito.

Concurrency: serialização de gravação por workspace no processo PULSO + revisão na leitura. Upstream não oferece compare-and-swap atômico nesta API; edição direta simultânea na interface do fornecedor entre GET e PUT ainda pode disputar escrita. Portanto, um escritor por objeto e operação pela superfície PULSO são parte do contrato; não declarar prevenção universal de corrida com cliente externo.

## Entrega exata

`<pulso-chatbotx context-id="pulso_business" flow-id="ID_NUMERICO" revision="SHA256" />` é interpretado por PulsoMessageContent compartilhado (chat/split/acompanhamento) e promovido como navegação em Presença. Os dois botões resolvem o mesmo contexto/objeto. MESA recebe artefato via `exactDeliveryArtifact`, renderiza ChatbotxWorkspace compacto e mantém abrir VÍNCULO no cabeçalho. VÍNCULO seleciona app e fluxo. Revisão mais nova é informada; não afirma renderizar snapshot histórico.

## Provas e promoção

Testes focados em `scripts/test-chatbotx-api.cjs`; contrato comum em `scripts/test-oss-exact-delivery.cjs`. Teste com engine fixture não prova integração real. Lótus provisiona o motor, cria canária via API, valida UI autenticada e anexa recibo real. Não promover oficialmente, instalar em Macs nem afirmar aceite humano por este código.

Baseline incorporado: candidata vigente 9e36dd4c. O runner preserva AutoClip, Corvo, Meetily, auth, voz e origem privada. Promotion coordenada pela Lótus; novo módulo deve ser carregado no runner. ROLLBACK granular a seguir.

## Achados da prova real

Na imagem oficial usada, `create publish:false` cria `active:true` e `enableInInbox:true` por default, **sem versão publicada**; o adaptador agora desativa ambos por PATCH oficial antes de confirmar o rascunho. O ID é persistido no journal imediatamente após POST para eventual reconciliação. A primeira canária foi reconciliada, sem criação duplicada e sem canal conectado.

A descrição de list active=false diverge da implementação: filtra apenas inativos. O adaptador consulta os dois valores e deduplica por ID. `draftVersionId` pode ser null apesar de existir `flowVersions[].isDraft`; o resolver usa a única versão draft do workspace autorizado, sem inventar IDs. Esses fatos têm regressão nos testes.

Prova de motor: objeto `11811416890850931`, 2 mensagens, 1 aresta, leitura/edição/releitura confirmadas; `active=false`, `currentVersionId=null`, zero canais e contatos. Recibo `proof/chatbotx-v1/real-engine.json`. Lótus ainda valida apresentação nos dois caminhos e promove candidata; não é certificado de instalação em apps nem aceite de Fe.

## Continuação · v2

O editor visual de mensagens, condições, ramificações, espera e conexões, além dos gatilhos inativos reais, foi implementado em `docs/PULSO-CHATBOTX-v2.md`. Esta v1 permanece como registro do primeiro corte; as pendências nela citadas devem ser lidas junto da capacidade e das limitações atuais da v2.
