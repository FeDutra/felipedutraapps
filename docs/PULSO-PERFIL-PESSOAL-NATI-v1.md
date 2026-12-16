# PULSO · perfil pessoal Nati v1

Data: 15/12/2026.

Ampliação de 16/12/2026: o isolamento integral desta versão permanece para `BUSINESS`, `SELF` e `STUDIO`. `HOME` e `OUT` agora usam a árvore canônica de Fe, e Fe pode abrir o perfil Nati como operador com identidade própria. O contrato detalhado e o rollback estão em `PULSO-NATI-SHARING-v1.md` e `ROLLBACK-NATI-SHARING-20261216.md`.

## Domínio

`nati` é perfil `personal`, não `owner`, `client` nem membro do piloto Sara. A admissão depende de token Firebase/Google com `email_verified=true`, e-mail exato `natalia.bressan@gmail.com` e UID igual ao `primaryUid` canônico após o primeiro provisionamento.

O perfil nasce com os cinco Ambientes (`business`, `studio`, `self`, `home`, `out`) e sem áreas, sessões, fontes, projetos, modelos, memória ou dados copiados. O bootstrap cria somente o documento do perfil. Áreas e sessões surgem por ação da própria pessoa.

## Conversa

Sessões pessoais são criadas pela API autenticada com:

- ID `personal_nati_*`;
- `profileId:nati`, `personalScope:true`, `personalOwnerUid:<UID verificado>`;
- executor `agent:nati:pulso:<contextId>`;
- `bootstrapVersion:personal-isolated-v1`;
- `fallbackAllowed:false`, sem `sharedWithMembers`.

O ingresso congela ator, texto, perfil e sessão em autoridade server-only. Campos forjados de ator, executor, dispositivo, modelo ou controle de produto são negados. Histórico/contexto fornecido pelo browser é descartado.

O runtime relê perfil, sessão e autoridade. O executor dedicado `nati` usa workspace vazio próprio e `tools.deny:["*"]`. Assim, este corte prova conversa sem memória ou ferramentas pessoais de Fe; ferramentas pessoais de Nati ainda não existem e não são prometidas.

## Persistência e acesso

As coleções conversacionais de Fe e dos clientes existentes permanecem em `workspaces/felipe_dutra/pulso_{areas,sessions,requests,context_states}`. O perfil Nati usa exclusivamente `workspaces/felipe_dutra/pulso_client_profiles/nati/pulso_{areas,sessions,requests,context_states}` e mantém a autoridade imutável em `.../nati/pulso_request_authorities`.

Essa fronteira física preserva as consultas sem filtro dos clientes Fe já instalados: não existe documento privado da Nati nas coleções globais. Rules autorizam a listagem pessoal pelo dono canônico do path, não por uma lista global filtrada. Clientes e membros não leem o path Nati. Nati não lê `BUSINESS`, `SELF` ou `STUDIO` de Fe nem outro perfil. Fe pode operar o path Nati com identidade `fe/operator`; Nati permanece `nati/primary`. Em `HOME/OUT`, ambos resolvem os mesmos documentos globais de Fe sob guarda explícita de Ambiente. Sessões, requests, estados e autoridades são server-only; áreas pessoais permitem CRUD da pessoa primária e do operador Fe, sem trocar `profileId`, `personalScope` ou `personalOwnerUid`.

## Limites

- Sem convite, senha ou impersonação.
- Sem owner global.
- Sem máquina confiável por IP, user-agent ou associação automática.
- Sem herança de Macs de Fe.
- Sem anexos até integrar extração com autoridade pessoal.
- Sem modelo/conta privada vinculada neste corte; o executor dedicado usa apenas a configuração explicitamente promovida pela operação.
- WebKit/Safari do Catalina não está homologado por build ou emulação.
- Companion atual exige macOS 15 e não é instalável no Air 2015/Catalina.

## Promoção

O backfill aditivo já foi aplicado uma vez e está preservado em `artifacts/pulso-nati-onboarding-20261215/backfill-applied.json`. Não repetir nem reverter essa escrita: os campos `profileId:fe` continuam compatíveis com as consultas globais sem filtro.

A ativação seguinte é uma janela coordenada e indivisível:

1. congelar a revisão e conferir novamente os quatro hashes dos consumidores vivos;
2. promover as Rules e repetir o teste comportamental no Emulator com as quatro consultas exatas do cliente `4e86f8ce`;
3. aplicar `runtime-candidate/nati-personal/current-runtime-overlay.patch` somente sobre os hashes registrados; não copiar snapshots antigos;
4. iniciar uma segunda instância do mesmo worker com `PULSO_WORKER_PROFILE_ID=nati`, lock `/tmp/pulso_firestore_worker_nati.lock` e banco `/root/.openclaw/agents/nati/agent/openclaw-agent.sqlite`; a instância global permanece sem esse ambiente;
5. confirmar no estado efetivo o agente `nati` com `tools.deny:["*"]`;
6. promover API/Web e Hosting no mesmo corte, sem alegar atualização dos apps instalados;
7. validar Fe e Nati autenticados antes de declarar a experiência disponível.

Rollback: suspender novas admissões Nati; parar somente o worker pessoal; restaurar os quatro consumidores pelos hashes anteriores; voltar Rules/API/Web/Hosting ao baseline confirmado. Preservar o backfill já aplicado, o documento do perfil e o workspace isolado; não apagar dados nem reexecutar migração como forma de rollback.
