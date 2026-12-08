# Pessoa, negócio e controle de produto — revisão de 08/12/2026

**Estado: implementação isolada, testada em unidade; não integrada, não implantada.**
Base `b2f6b5e761307ca0d4aab286ac0dbd03ce5eaa66`. Não muda configurações, serviços, credenciais nem acessos reais.

## Resultado delimitado

`scripts/product-control-boundary.cjs` fornece um consumidor de autoridade mais estrito que um helper de e-mail/perfil:

- `authorizeProductControl(req, contextId)` revalida o Bearer token, lê sessão canônica e a identidade owner canônica (UID **e** e-mail). `fe` é perfil da sessão, não argumento de autoridade enviado pelo navegador. Campo ausente não vira `fe` por default.
- `admitRuntime(req, contextId)` separa pessoa/negócio; **Fe em Sara também não recebe controle do produto**. Só admite esse contexto em agente dedicado `pulso-business`, sessão nova e binding server-managed por UID/perfil/revisão, com verificação externa obrigatória da política efetiva. Ausência de runtime/prova bloqueia: nunca retorna a `main`.
- Sara/Gabi editor/viewer continuam sem runtime porque a matriz atual não lhes concede `runtime:conversation`. Este módulo não amplia papéis nem grants.
- `buildChatSend` usa somente agente/sessão da admissão, não repassa `toolBindings` do navegador e desliga interpretação de comandos para negócio. A fala continua sendo conteúdo, não autoridade.
- `checkToolCall` só aceita objetos de admissão emitidos pela mesma instância (WeakSet). No negócio, só permite entrar no broker `pulso_business_content` com contexto/perfil exatos. Nega genericamente execução, arquivos, navegador, gateway, delegação e quaisquer ferramentas novas. Não classifica comandos shell nem intenções por semântica.

**Nenhuma rota existente importa este módulo nesta revisão.** Os testes provam a decisão local e seus consumidores sintéticos; não provam enforcement do Gateway instalado. O helper existente `client-profiles-api.authorizeProductControl(req, effectiveProfileId)` permanece igual e ainda depende de o chamador fornecer escopo canônico; não é substituto deste consumidor.

## Fronteiras reais observadas — fontes somente leitura

| Fonte | Fato |
|---|---|
| workspace `scripts/pulso_firestore_worker.py`, `build_payload` (1052–1108) | Transporta `userId` com default `fe`, mas não a identidade autenticada autoritativa. `context.userName` não é pessoa comprovada. |
| workspace `scripts/pulso_client_profile_context.mjs`, `resolveClientProfileContext` | Resolve perfil/sessão no servidor, valida vínculos e agente, mas declara explicitamente não ser camada de autorização de tenant. Agente ausente continua `main`. |
| workspace `scripts/pulso_openclaw_runtime_adapter.mjs` (1625–1682, 1887, 1993) | Usa contexto canônico do perfil e envia conversa/steering por `chat.send`; não aplica isolamento de ferramentas por pessoa/perfil. Instrução no prompt não corrige esse limite. |
| backend `scripts/client-access-domain.cjs` | `deriveActorIdentity` verifica UID/e-mail/membership; `isProductController` existente recebe e-mail/perfil. |

## OpenClaw instalado: 2026.11.3

Fontes locais em `/usr/lib/node_modules/openclaw/`:

- `dist/sessions-row-Sp79G8RP.mjs:136`: `SessionToolOverridesSchema` aceita apenas `mcpServers`, `mcpToolsDeny`, `skills`, `webSearch`. **Não é allowlist de exec/terminal/nodes.**
- `dist/sessions-CVESrViJ.mjs:2475`: `chat.send` aceita `toolBindings`, `suppressCommandInterpretation` e expectativas CAS de configurações; não há parâmetro arbitrário de allowlist de ferramentas nessa rota. `toolBindings` é opaco, não autentica automaticamente Firebase.
- `docs/gateway/config-tools/tool-policy.md`: política por agente em `agents.entries.<id>.tools.allow` se combina com as demais camadas; limites não são ampliados por allowlist inferior.
- `docs/plugins/hooks/tool-policy.md`: `before_tool_call` recebe `ctx.agentId/sessionKey/runId/requester` host-derived e pode bloquear; native Codex PreToolUse tem suporte a bloqueio, não rewrite. Firebase UID/perfil **não surgem automaticamente** no requester desta ponte.
- `dist/hook-runner-global-DXmdP__z.mjs:101` e `dist/agent-tools.before-tool-call-3_pKbpQQ.mjs:1381`: `before_tool_call` configurado fail-closed e falha de hook bloqueia execução. Plugin ausente não é falha de hook: a admissão precisa comprovar plugin/política presente.
- `dist/zod-schema.gateway-DYzs4yT2.mjs:108`: roles de operador podem exigir sandbox para sessões novas. Configuração de role não faz mapeamento Firebase automaticamente.
- `dist/conversation-tool-policy-pipeline-DNbcwb7L.mjs`: pipeline de políticas de conversa inclui agente, sender, sandbox, subagent/runtime e herdadas.
- `dist/src-pLJQA6J5.mjs:6380` / `dist/tools-effective-D10_uuGh.mjs`: método oficial `tools.effective({agentId,sessionKey})` permite inspecionar catálogo efetivo. Inspeção de catálogo sozinha não homologa execução nativa.

## Menor caminho executável de integração

1. **Ingress autenticado no serviço/host:** integrar a boundary ao consumidor HTTP de produto com `contextId`, `verifyToken = Firebase Admin verifyIdToken(token,true)`, `readOwnerIdentity = getUserByEmail(OWNER_EMAIL)`, `readSession` e `readMembership` server-managed. Nunca hidratar ator via texto, header, `req.pulsoVerifiedUser` fornecido por input ou documento gravável pelo cliente. Ajustar retornos para usar ator derivado. Não carregar tokens nos prompts nem persistir Bearer token na fila.
2. **Fila interna confiável:** um ingress autenticado cria a identidade autoritativa de cada request em coleção server-write-only; o worker deve reler essa origem e conferir request/contexto/UID. Não basta copiar novos campos do documento atual: provar as Rules que os tornam imutáveis e coerentes. Requests legados sem ator ficam sem execução ampla até reconciliação explícita. Steering, voz, retry, sessão bootstrap, comandos de modelo e caminhos auxiliares obedecem à mesma admissão.
3. **Runtime dedicado de negócio:** workspace limpo sem memória pessoal/repositório/config de produto; agente novo, identidade por pessoa separada do perfil. Política inicial somente `tools.allow: ["pulso_business_content"]`; não oferecer exec, terminal, nodes, filesystem, gateway, browser, sessões/agents/automations nem ferramentas de busca que recuperem segredos. Nenhuma delegação para `main`. Usar sandbox obrigatório se surgir qualquer execução de código; sem mounts/credenciais/rede de controle do produto. Um sandbox com os mesmos segredos/mounts não resolve.
4. **Broker de conteúdo canônico:** implementar e registrar `pulso_business_content`, com ações fechadas de leitura/escrita de objetos de negócio, membership/owner server-side, titular/perfil/contexto/objeto/revisão por chamada. Ex.: VERBO read/saveDocument/readback. Sem SQL/URL/path/comando arbitrário; sem manipulação de produto, identidade, convites, modelos, regras ou credenciais. O broker ainda não existe neste recorte; por isso `verifyRuntimeBinding` real ainda deve negar.
5. **Verificação real e hook:** no host/plugin, criar a admissão e manter registry interno por runId/sessão, vencimento e requisição; usar `checkToolCall` no `before_tool_call`. A WeakSet não serializa: adapter e plugin em processos diferentes precisam de ingresso no host/serviço e registry ou envelope autenticado validado, nunca aceitar um JSON como admissão. Hook precisa negar falta de binding, verificar escopo e revogação. `verifyRuntimeBinding` verifica agente/config, plugin ativo, catálogo `tools.effective` e prova negativa da superfície nativa; `return true` fixo só existe no teste unitário.
6. **Antes de liberar:** provar chamadas normais e tentativas nativas/Code Mode, tool discovery, slash command, steering concorrente, retries, recuperação/rotação e delegação. Confirmar broker grava somente negócio/revisão correta e nenhum arquivo/serviço de produto muda. Só então registrar `businessRuntimeBinding`. Migração nunca reutiliza transcript `main` amplo nem enfraquece perfil Fe.

### Consequência concreta de aplicar fail-closed hoje

Fe em perfil Sara perderia execução genérica, mas manteria acesso ao conteúdo que a API já permite. Conversa com ferramentas de negócio volta após broker/runtime homologados. Sara/Gabi seguem somente projeções/documentos compartilhados. Fe no perfil `fe` mantém seu trabalho de produto. Aplicar isso exige integração coordenada; esta branch **não interrompeu conversas nem mudou defaults live**.

## Verificação

`node --test scripts/product-control-boundary.test.cjs scripts/client-access.test.cjs`

19 testes aprovados: Fe+fe, Fe+Sara, Sara/Gabi+fe forjado, UID divergente, membership divergente, header/contexto/cache de identidade, pedido no texto, token ausente/não verificado, ausência de sessão/prova, tentativa de fallback main, sessão com prefixo colidente, ferramentas genéricas, objeto de admissão forjado, escopo do broker e slash command.

Não realizados: deploy, alteração config live, integração do worker/adapter, teste em Gateway/navegador, sandbox, implementação do broker, prova nativa PreToolUse, contas/grants reais. Não afirmar proteção universal nem runtime isolado ativo.


## Continuação executada na candidata isolada

A segunda revisão integra o consumidor ao snapshot real do adapter e registra ingresso HTTP no servidor candidato. Estado, diffs, fontes, provas e limites atualizados em `runtime-candidate/README.md`; o estado histórico desta primeira revisão não significa que o consumidor continuou ausente. Nada foi aplicado ao workspace runtime live.
