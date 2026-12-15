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

Promover em conjunto: fonte Web/API, Rules, módulos runtime e fragmento de agente. Publicar só a interface deixaria a conversa bloqueada; aplicar apenas o agente não criaria admissão.

Reversão: voltar ao commit publicado anterior e remover o agente `nati`/workspace isolado somente depois de suspender novas admissões. Os documentos `profileId:nati` devem ser preservados; não apagar dados como forma de rollback.
