# PRUMO · registro e entrada candidata v1

01/12/2026. Implementação local sobre `be3a3106`, sem publicação ou atualização do aplicativo instalado. Aplicada a skill `pulso-minimalismo`: identidade compartilhada, alvo explícito e estado de preparação preservado, sem nova moldura ou painel.

## Identidade

ID técnico `administrativo`, nome de trabalho **PRUMO**, glifo **⋈**, descrição curta **administração**. Nome aprovado por Fe em 01/12/2026; glifo ⋈ é a nova proposta em avaliação. O glifo coincide com `IDENTITY.md` e `agent-manifest.json` do workspace administrativo. O dock não recebe rótulo verboso sobre essa decisão provisória.

ID técnico `administrativo`, nome de trabalho **PRUMO**, glifo **⋈**, descrição curta **administração**. Nome e glifo são provisórios; a escolha final continua com Fe. O glifo coincide com `IDENTITY.md` e `agent-manifest.json` do workspace administrativo. O dock não recebe rótulo verboso sobre essa decisão provisória.

O registro central em `src/apps/pulso/lib/assistantIdentity.ts` resolve a identidade por `agentId`, metadados de resultado e sessão `agent:administrativo:…`. LASTRO, EIXO e o fallback Lótus permanecem iguais.

## Entrada no BUSINESS

`src/apps/pulso/lib/ambienteDocks.ts` acrescenta `prumo → administrativo` com `status: planned`, apenas no BUSINESS. SELF, HOME, OUT, STUDIO e PRINCIPAL não recebem essa entrada. A lista BUSINESS passa a ter seis ofícios: EIXO, TRAMA, VETOR, VÍNCULO, LASTRO e PRUMO.

`DockBenchId` deriva de `keyof DOCK_BENCHES`, portanto inclui `prumo` sem outra enumeração. `AmbienteLanding` continua usando a identidade central, o botão acessível `abrir PRUMO`, o estado `planned` e o título `PRUMO · bancada em preparação`. O componente compartilhado `CenteredDock` já admite seis colunas no desktop e duas no móvel; nenhum estilo foi alterado neste corte.

Inspeção de `LivePage.tsx`: `chooseBench` preserva a bancada anterior, fixa o contexto e encaminha entradas `planned` a `pendingBench`. A expressão `pendingIdentity` resolve PRUMO pelo mesmo registro, renderizando a superfície existente **bancada em preparação**. Uma conversa só é oferecida quando existe sessão do mesmo agente vinculada à área atual. Não se cria sessão, não se despacha agente e não se envia mensagem ao abrir o dock. `LivePage.tsx` não foi editada neste recorte.

Isso prepara a entrada visual da agente; não implementa a bancada administrativa nem comprova que o runtime está registrado, acessível ou profissionalmente validado.

## Verificações executadas

- Importação dos dois módulos TypeScript em Node 24: resolução por ID direto, sessão em campo, sessão de fallback e `openclawResult.meta`; identidades LASTRO/EIXO e fallback Lótus preservados.
- `prumo` aparece uma vez no BUSINESS, com `planned` e ID `administrativo`; ausente dos outros cinco valores de Ambiente; toda entrada BUSINESS tem identidade correspondente.
- Renderização estática real de `AmbienteLanding` com React: seis botões no BUSINESS, PRUMO com nome acessível, glifo e estado de preparação; ausência nos demais Ambientes.
- TypeScript estrito dos módulos de identidade e dock: zero diagnósticos, usando as dependências compartilhadas já existentes. Nenhum pacote instalado ou cache copiado.

Limites: não houve clique em navegador autenticado, captura de imagem, teste físico móvel/Tauri, build completo, publicação ou aceite de Fe. Renderização estática não prova interação ponta a ponta. A leitura do fluxo de `pendingIdentity` foi inspeção de código, não execução de `LivePage`.

## Reversão deste corte

Remover somente a entrada `administrativo` do registro central, a especificação `prumo` em `DOCK_BENCHES` e o item `prumo` da lista BUSINESS. Comparar com o baseline `be3a3106`, preservando alterações posteriores e qualquer trabalho financeiro do mesmo checkout. Não restaurar arquivos inteiros sem reconciliar mudanças concorrentes.

O workspace administrativo, o runtime e a documentação de mandato têm reversão própria; retirar a entrada do dock não apaga agente, sessão, memória ou fonte de dados.

## Correção de identidade · 01/12/2026
Fe aprovou PRUMO e rejeitou o glifo perpendicular pela conotação sexual percebida. Retirado do registro ativo. Nova proposta ⋈, provisória; nome aprovado. Candidata srv volta a ser o local de trabalho antes de novos builds.
