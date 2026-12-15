# PULSO · perfil pessoal Nati v1

Data: 15/12/2026.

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

Rules permitem à identidade primária ler seu perfil, sessões, áreas, requests e estados escopados. Fe, clientes e membros não leem registros `profileId:nati` nessas coleções. Nati não lê `fe`, Sara ou outros perfis. Escritas de sessão/request/estado passam pelo servidor; áreas pessoais permanecem editáveis no cliente sob o próprio `profileId`.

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

A ativação é uma janela coordenada e indivisível:

1. congelar a revisão e conferir novamente os hashes do consumidor runtime;
2. executar `node scripts/backfill-fe-profile-scope.cjs` em dry-run e revisar contagens;
3. com mandato de ativação, executar o mesmo script com `--apply --expected-project=felipedutraapps --manifest=<arquivo-novo>`; isso normaliza somente registros sem `profileId`, preserva público/pessoal e produz manifesto reversível;
4. promover as Rules e repetir o teste comportamental no emulator;
5. aplicar `runtime-candidate/nati-personal/current-runtime-overlay.patch` somente sobre os três hashes correntes registrados no manifesto; não copiar o snapshot antigo do adapter;
6. promover o agente `nati`, API/Web e Hosting no mesmo corte;
7. validar Fe e Nati autenticados antes de declarar a experiência disponível.

O browser consulta `profileId == fe` para Fe, `profileId + sharedWithMembers` para membros e `profileId + personalScope` para Nati. A normalização de legado é pré-condição da troca porque a produção ainda contém registros sem `profileId`.

Rollback: suspender novas admissões; restaurar os três módulos runtime pelos hashes anteriores; voltar Rules/Web/Hosting ao SHA anterior; usar `node scripts/backfill-fe-profile-scope.cjs --rollback=<manifesto> --expected-project=felipedutraapps` somente se os valores ainda coincidirem com o manifesto. Preservar os documentos `profileId:nati` e o workspace isolado durante a investigação; não apagar dados como forma de rollback.
