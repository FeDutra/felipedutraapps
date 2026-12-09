# Piloto confiável Sara · conversa normal · 08/12/2026

## Mandato e estado

Fe autorizou o primeiro teste normal de Sara/Gabi no projeto compartilhado, com identificação de quem fala. Este corte substitui o desenho restrito de documentos e a fundação conversation-only proposta durante a investigação. Implementação backend em branch isolada a partir de `1d59c175`; não é ativação live nem prova de uso.

A confiança do piloto permite o runtime normal do projeto. Não autoriza fingir isolamento universal de ferramentas: dinheiro, publicação, envio externo, credenciais, destruição e manutenção de produto continuam sujeitos ao mandato original. O campo `productControlAllowed:false` registra o limite; não constitui hook de bloqueio universal de ferramentas. Não houve mudança de configuração/allowlist, conta/modelo pessoal, credencial, membership ou serviço.

## Autoridade e escopo reais

- Somente perfil Sara, com Google/e-mail verificado, membership canônica ativa e as duplas exatas e-mail/subject: `saraperondi9@gmail.com` / `sara-perondi`; `almeidagabriela98@gmail.com` / `gabriela-frinhani`.
- Perfil projetado mantém `access:member-pilot`, acrescenta `runtimeAccess:trusted-pilot` e `trustedPilot:true`. Preserva o papel editor/viewer; não promove leitura de conteúdo a escrita. Fontes/modelos/links pessoais continuam fora da projeção.
- Sessões com `sharedWithMembers:true` e `profileId:sara` são a fonte de escopo. Nenhuma conversa privada anterior é remarcada como compartilhada. Sessões deste piloto usam `runtimeStatus:ready` e `bootstrapVersion:trusted-pilot-lazy-v1`; o runtime inicia no primeiro pedido real, sem warmup `oi`/ator system. Defaults/pending de owner não são alterados. Nova sessão recebe ID determinístico por UID+requestId e chave `agent:main:pulso:<ID>` exclusiva daquele contexto.
- Ingresso rejeita campos de autoridade, agente, modelo, host e tipo de operação fornecidos pelo membro. Ator, requestedBy, perfil, sessão e input executável entram no snapshot server-only atomically. O histórico ativo vem da sessão real do executor; contextWindow/reusableContext do navegador não são usados para herdar contexto de Fe.
- O guard candidato relê sessão e membership em cada turno. Revogação, perfil não Sara, sujeito divergente ou sessão não compartilhada impedem admissão. Campo exibido de pessoa usa nome Firebase assinado com fallback canônico, nunca userName digitado. Agentes recebem runtimeActor real pela integração da Lótus.
- Mensagens de Fe em sessão compartilhada também recebem `sharedWithMembers:true`; Fe em sessão privada não recebe a marca. O piloto não muda o trabalho privado de Fe.

## Arquivos e consumidores

- `scripts/trusted-member-pilot.cjs`: allowlist local específica do piloto, separada de allowlists globais de canais/ferramentas.
- `scripts/client-sessions-api.cjs`: exporta `createClientSessionsApi({db,verify})`; handler `/api/pulso/client-sessions`, POST. `action:list` com profileId; `create` com requestId/profileId/label/originAmbiente/ambienteIds/areaId opcional; `update` com contextId/revision/label/archived:true/ambienteIds. Sem edição de rota/ator/agente. Criação e list bootstrap geram `pulso_context_states` com contexto/perfil/shared. `list` prepara binding nulo somente em sessão já compartilhada; estado anterior não explicitamente compartilhado gera conflito, nunca exposição automática.
- `scripts/runtime-request-authority.cjs`: ramo servidor `firebase_verified_trusted_member_ingress_v1` e snapshot imutável; owner existente permanece. `createRuntimeRequestAuthority` e handler existentes.
- `runtime-candidate/trusted-member-pilot/pulso_runtime_authority.mjs` + patch/base hash: revisão candidata baseada no guard live lido, **não instalada**. `runtimeAuthority.trustedPilot===true`, pilot string e source explícitos.

A integradora ainda deve: registrar handler no servidor final; reconciliar allowlist com os subjectIds efetivos sem ampliar pessoas; integrar o patch do guard ao runtime corrente sem sobrescrever alterações; preservar ator no worker/progress e texto da agente; hidratar perfil compartilhado sem fontes íntimas nem continuidades privadas; manter fallback de conta/modelo somente no recorte explicitamente autorizado; integrar frontend normal/identidade e queries; publicar/provar Rules de leitura compartilhada com escrita server-only; preparar binding da sessão de equipe pelo list API; canária com identidades reais e autorização revogada. Anexos seguem `attachment_authority_not_integrated`409 no ingresso: não usar o caminho legado owner como bypass.

## Provas locais e aceite pendente

`node --test scripts/trusted-member-pilot.test.cjs scripts/runtime-request-authority.test.cjs scripts/client-access.test.cjs scripts/product-control-boundary.test.cjs`

Os testes de `product-control-boundary` cobrem o desenho staged anterior, não representam hook ativo nem as permissões do piloto confiável. Novos testes cobrem projeção restrita, ator, snapshot/forja, revogação, idempotência, sessões/state/privados, revisão e guard real candidato. Não foi feita inferência real, chamada do modelo, login cliente, promoção de Rules, publicação ou envio.

Aceite de integração: Sara e Gabi usam a casca existente no LIVE e nos compositores das bancadas; nomes corretos em mensagens/agentes; recarga e troca preservam sessão/projeto; Fe vê a mesma matéria compartilhada; privado de Fe/outros clientes não aparece; revogação impede novo turno; nenhum gesto de teste publica/envia/move dinheiro por inferência.

## Evolução, sem solução permanente empobrecida

A proposta conversation-only foi retirada deste patch antes de commit e guardada somente como histórico técnico no workspace operacional. Futuras ferramentas de negócio scoped e política host por perfil permanecem evolução explícita e testável; não são pré-requisito inventado para este piloto confiável nem capacidade já entregue.

## Integração compartilhada

Fonte incorpora casca atual e entrega exata MESA1d59c175. Rotas client-sessions em ambos servidores precedem middleware de conteúdo. Rules compartilham somente leitura de requests/context_states explicitamente marcados pelo servidor; autoridade e gravação da fila continuam privadas. Adapter candidato propaga identidade confirmada no turno normal e steering, incluindo Presença; comandos de transporte são suprimidos para membros trusted, sem retirar ferramentas comuns do piloto. Progresso herda visibilidade da request canônica, nunca do texto do cliente. Conta/modelo do negócio continuam a associação canônica já existente.

Este é piloto de confiança Sara/Gabi expressamente aceito por Fe em08/12/2026, não certificação de isolamento universal do executor Main. Não ampliar essa exceção a clientes futuros. Apps instalados e Storage não recebem mudança neste corte. Anexos/extração de membros não estão homologados; preservar texto e não usar fallback para fila owner. Membros não recebem histórico privado antigo. Primeiro login Google real das duas ainda deve ser observado; testes técnicos não simulam presença humana.

Provas e reversão operacional da integração: artifacts/pulso-mesa-invite-20261208 no workspace técnico. Guard e adapter em runtime-candidate/trusted-member-pilot são fontes para promoção coordenada ao workspace, não módulos ativos por constarem no Git. Preservar backups de adapter/guard e drop-ins antes de promover.
