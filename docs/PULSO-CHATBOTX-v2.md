# ChatbotX no VÍNCULO · editor de fluxos v2

05/12/2026 · continuação da mesma tarefa EIXO `cce82fe9-3b89-880d-9c93-4cea285e9ba8`. Baseline `2a02294e`; implementação isolada em `feat/chatbotx-advanced-20261205`. O contrato v1 permanece histórico; este corte completa autoria visual de mensagens, condições, espera e conexões sem publicar/disparar.

## Capacidade utilizável

- Mesmo fluxo canônico no VÍNCULO e na MESA, sem iframe, cópia de CRM ou substituição de outro app.
- Grafo horizontal com seleção de etapa, nome, entrada, alça de posição por ponteiro/teclado e propriedades. Adicionar mensagem, condição/ramificação e espera; conectar/desconectar saídas, sem excluir nós.
- Mensagens de texto; condições ordenadas com combinações E/OU e saída senão; espera por duração em segundos/minutos/horas/dias. Campos e operadores vêm do catálogo oficial de filtros de contatos, não de enum inventado.
- Nós externos, propriedades adicionais e IDs permanecem no grafo original. Campos personalizados/listas/intervalos e esperas por data/aleatórias são preservados; não se anuncia paridade integral com o editor upstream.
- Simulação local e determinística de ramo verdadeiro/falso, texto e espera, sem envio, temporizador, consulta a pessoas ou execução de ações externas. Interrompe ao encontrar ação não suportada ou ciclo. Não equivale a ensaio de publicação ou execução do worker do ChatbotX.
- Gatilhos nativos reais: novo contato, transferência para atendimento humano, comentário e primeiro comentário. Neste corte todos permanecem inativos e iniciam somente o fluxo selecionado. Comentários abrangem qualquer publicação do contexto. Não há conexão/ativação social implícita.
- Canais mostram catálogo e requisitos reais, separados do estado da conta conectada; ver `PULSO-CHATBOTX-CANAIS-v1.md`.

## Contratos e preservação

API PULSO existente passa a aceitar `fields`, `saveGraph`, `simulate`, `triggers`, `triggerGet`, `triggerCreate`, `triggerSave`, `connectionCatalog`. Mesma autenticação, binding contexto→workspace, owner, loopback e token protegido da v1. Nenhum proxy arbitrário.

`saveGraph` recebe `{contextId,flowId,revision,operations,requestId}`. Operações são uma whitelist aplicada sobre a versão draft relida do motor; a requisição não pode substituir o grafo bruto inteiro. Escrita upstream em `PUT /api/v1/flows/{flowId}/draft`. Simulação pode usar o mesmo plano de operações sem gravar. O motor não fornece CAS atômico; revisão antes da gravação + serialização local evitam concorrência entre pedidos PULSO, não garantem exclusão de editores externos.

Cache de autoria por conta/contexto/objeto/superfície/aba. Cache limpo antigo cede à fonte atual; edição antiga modificada retém base, operações e pedido, mostra conflito e impede sobrescrita. Carregar fonte guarda uma recuperação separada; reaplicar exige ação explícita e valida o plano contra a nova fonte. Operação pendente deve ser consultada antes de trocar a base. O limite atual é 500 operações locais por gravação e 200 nós.

Pedidos de gatilho têm journal e recuperação por receipt/triggerGet; resultado incerto nunca é reenviado automaticamente. Criar no upstream retorna inicialmente um gatilho vazio ativo: o adaptador registra o ID, desativa por PATCH oficial e relê a inatividade **antes** de atribuir condições e ação. Em nenhum momento um gatilho com ação é ativado por este corte. Gatilho ativo ou de formato avançado é somente leitura; revisão divergente é recusada.

## Evidência

`proof/chatbotx-v2/real-engine.json`: mesmo fluxo `11811416890850931`, contexto `pulso_business`, 4 nós e 4 conexões, rascunho não publicado/inativo. Duas mensagens originais preservadas. Condição com e-mail preenchido segue espera; sem e-mail segue senão. Simulações retornam `externalEffects:false`. Gatilho nativo `11811457809983378`, novo contato→mesmo fluxo, relido inativo.

32 testes focados em API, grafo, gatilho, catálogo, draft e entrega exata; lint dos arquivos TS/TSX alterados sem erros. Testes cobrem preservação de nós desconhecidos e arestas, desconexão localizada, revisão antiga, cache limpo versus dirty, bloqueio de replay e ordem de desativação antes da configuração. TSC global contém problemas anteriores fora desta integração; o recibo de revisão deve separar essa dívida de erros locais.

A prova API não substitui prova visual. Lótus valida cliques, edição/reabertura e MESA→bancada na canária, registra a revisão final e só então promove a candidata na mesma origem. Apps instalados e site oficial não integram esta promoção.

## Rollback

Retornar código/runner à baseline `2a02294e`, preservando motor, volumes, journal e fluxo. A v1 preserva o grafo avançado ao editar mensagens: não há migração de schema a reverter. Snapshot anterior ao ensaio existe em `proof/chatbotx-v2/before.json`, mas não deve ser regravado automaticamente: isso descartaria autoria posterior. Reversão de conteúdo exige primeiro ler a revisão corrente, guardar snapshot, comparar e aplicar a intenção específica pela API. O gatilho fica inativo; não apagar dados para ocultar o teste. Hotfix de catálogo possui rollback próprio documentado pela Lótus.
