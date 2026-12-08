# Piloto Sara/Gabi — contrato de acesso do backend

Estado: candidata local para revisão. Não publicada e sem grants reais.

## Autoridade canônica

- A identidade da pessoa vem do token Google verificado: `uid` e `email`.
- O vínculo com o negócio vem de membership server-managed com `uid`, `email`, `subjectId`, `profileId`, `role`, `status` e `revision`.
- Pessoa e negócio são dimensões separadas. Sara e Gabi podem operar o perfil `sara` sem se tornarem a mesma pessoa.
- Texto, nome exibido, `requestedBy` enviado pelo navegador e headers de perfil não concedem autoridade.
- O e-mail alternativo `escoladasvisionarias@gmail.com` exige convite explícito para a mesma `subjectId` da Sara; não cria grant automático nem terceira pessoa.

## Planos separados

### Conteúdo do negócio

- `viewer`: lê projeção sanitizada do perfil e documentos explicitamente compartilhados.
- `editor`: tem as mesmas leituras e poderá criar conteúdo novo no contexto de equipe quando a rota correspondente for isolada. No corte original da FORJA, a escrita permanecia negada; a integração abaixo adiciona edição apenas no acervo limpo de equipe.
- Perfil bruto, fontes, contas/modelos, contexto pessoal, requests e histórico legado permanecem privados.

### Controle do produto PULSO

Exige simultaneamente:

1. login verificado de Fe;
2. perfil efetivo `fe`;
3. payload de controle coerente com `request.auth.uid` e `request.auth.token.email`.

Assim, Gabi/Sara com perfil `fe` forjado e o próprio Fe operando o perfil `sara` não podem emitir comando de alteração do produto. Pedido de cliente sobre a plataforma pode virar sugestão/backlog, mas não é executado como comando de produto. A aplicação exige nova decisão no perfil `fe`.

Enforcement existente neste corte:

- `session_model_switch`: bloqueio no cliente e validação de UID/e-mail/perfil `fe` em Firestore Rules;
- decisão de aprovação e criação de comando do operador: perfil efetivo `fe` e ator coerente com Firebase Auth em Firestore Rules;
- members Sara/Gabi: nenhuma rota de conversa, EIXO, operador ou runtime é aceita pela boundary;
- `authorizeProductControl`: guarda reutilizável do backend para novas rotas HTTP de controle.

Limite ainda aberto: pedido em linguagem natural feito por Fe dentro de uma conversa owner no perfil Sara não é semanticamente classificado por esta branch. A guarda HTTP existe, mas o agent main genérico ainda não é consumidor dela. Até o runtime receber a identidade derivada e separar intenção de produto de conteúdo do negócio, esse pedido deve ser tratado como sugestão/backlog, sem execução automática. Portanto, esta branch não prova proteção universal do controle de produto.

## API de acesso

Endpoint: `POST /api/pulso/client-profiles`.

| ação | autoridade | efeito |
|---|---|---|
| `read` | login verificado + membership ativa ou owner | perfis autorizados e identidade derivada pelo servidor |
| `accessList` | owner | lista convites e memberships do perfil |
| `accessUpsert` | owner | cria/revisa convite; propaga papel para membership aceita na mesma transação |
| `accessCancel` | owner | revoga convite ainda pendente por `invitationId` + `revision`, sem apagar |
| `acceptAccess` | convidado exato | cria/atualiza membership e contexto vazio `client_<perfil>_team` |
| `accessRevoke` | owner | revoga membership e convite associado na mesma transação |

Conflitos de revisão devolvem `409`. Membership ausente, revogada, com UID/e-mail divergente ou perfil diferente devolve `403`.

## Compartilhamento explícito

- Nenhuma sessão histórica é compartilhada automaticamente.
- `client_sara_team` nasce vazio, com `sharedWithMembers=true`, sem `openclawSessionKey` e runtime bloqueado.
- Os quatro documentos atuais do Estúdio Sara são apenas candidatos. Após revisão do owner, cada documento pode ser registrado por `{sourceContextId, documentId, revision}` via `shareDocument`.
- `readShared` lê o documento canônico na revisão registrada e devolve projeção read-only. Não cria outro livro por UID.
- Mudança posterior de revisão torna o compartilhamento `stale`; o conteúdo deixa de ser devolvido até nova revisão explícita.
- Requests, chats e gravações/anexos antigos continuam negados mesmo se o perfil tiver membership.
- Storage só admite contexto explicitamente compartilhado; não libera gravações legadas.
- EIXO e runtime conversacional continuam indisponíveis para membros neste corte.

## Integração pendente

A UI de equipe é integrada em outra worktree. Antes de qualquer piloto real ainda são necessários revisão do diff combinado, build, prova de navegador, publicação coordenada de API/Rules/Storage e criação controlada dos convites. Nenhum desses efeitos ocorreu nesta branch.

## Integração v1.1 · Lótus · 08/12/2026

- A UI não monta LIVE, conectores nem ferramentas pessoais para membros. Biblioteca de documentos compartilhados em leitura e acervo canônico próprio da equipe com escrita apenas para editor. Viewer continua somente leitura; toda rota confirma membership/contexto a cada operação.
- O convite preparado cria um contexto de equipe limpo e não padrão, sem runtime, permitindo compartilhar por referência antes da primeira entrada sem alterar o histórico do negócio.
- A autoria de escrita é derivada no servidor de UID/e-mail/membership e gravada na proveniência/recibo; campos actor/requestedBy da entrada não substituem a pessoa real.
- Cinco Ambientes sempre visíveis. Clientes/equipe: BUSINESS/STUDIO disponíveis, SELF/HOME/OUT discretos e não habilitados. Fe confirmou que [fe] permanece completo.
- Login branco, sem cartão, com a membrana da orbe e duplo pulso visual de entrada; sem áudio ou microfone automáticos, sem atrasar o botão, respeitando movimento reduzido. Não declarar reconstrução literal de áudio histórico não recuperado.
- Fe autorizou avisar o grupo LANÇAMENTO SARA após validação/liberação, explicando link/Google e apenas capacidades reais. Progresso/relay nesta conversa permanece aberto até concluir o trabalho.

Ainda não publicado. Conversa/runtime de clientes, motores de produção e proteção universal do agent main continuam com suas próprias provas pendentes.
