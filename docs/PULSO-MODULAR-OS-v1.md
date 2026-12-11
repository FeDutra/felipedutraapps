# PULSO Modular OS · v1 (Pass 2 Draft)

Data: 11/12/2026  
Escopo: Casca desktop modular em `LivePage` com Ambientes fixos no topo (estilo Mac Spaces), trilho vertical ultrafino de agentes à direita, composição fluida de colunas redimensionáveis (Chat | Bancada | Segunda Bancada piloto no Studio | MESA), foco não-destrutivo por painel, colapso não-destrutivo de bancada, abertura de PDF/documentos na MESA (inclusive portais) e snapshots duráveis por perfil e por Ambiente.

---

## 1. Escopo e Princípios

- **Desktop-first (iMac / `>= 768px`)**: a navegação deixa de exigir múltiplos gestos entre `[ agentes ]`, dock central e gaveta LIVE.
  - **Barra superior de Ambientes (`AmbienteSpacesBar`)**: exibe sempre ícone (`AmbienteGlyph`) + rótulo dos Ambientes autorizados exclusivamente por `clientProfile.ambienteIds` (sem conceder novos privilégios). Em larguras `768–1120px`, a faixa de Ambientes faz scroll horizontal suave enquanto os grupos esquerdo (`PULSO / Ambiente · conectada`) e direito (perfil, `[ ⏀ ]`, `[ arca ]`, `[ web ]`, `[ ⋯ ]`) permanecem acessíveis (`shrink-0`).
  - **Trilho vertical ultrafino à direita (`AgentVerticalRail`)**: substitui `[ agentes ]` e o dock central no desktop, renderizando `<AgentGlyph>` canônico + nome das bancadas retornadas por `benchesForAmbiente(ambienteView)`.
  - **Indicadores de máquina intactos (`DevicePresenceRail`)**: permanecem na posição canônica superior direita (`top: 5.5rem`), alimentados exclusivamente pelo consumidor real `operatorControlService.subscribeRuntime`, sem sobreposição pelo trilho de agentes (`top: 11.75rem`) nem pelas colunas à esquerda.
- **Composição modular real (sem wireframe, iframe ou rota paralela)**:
  - **Estado inicial (solo chat)**: conversa central mantém as dimensões, tipografia e âncora da Orbe originais.
  - **Com bancada aberta (2 colunas)**: Chat na coluna esquerda e bancada real existente na coluna restante, sem disparar requisição a agente e sem copiar contexto implicitamente; a conversa atual permanece selecionada.
  - **Colapso não-destrutivo pelo trilho**: clicar novamente na bancada ativa no trilho direito alterna `modularLayout.benchCollapsed`, ocultando/restaurando a mesma instância montada (preservando editor e seleção canônica). O fechamento destrutivo continua restrito ao controle explícito de fechar da bancada após guarda `preserveWorkspace()`.
  - **Com documento/PDF aberto (3ª coluna MESA)**: clicar em um documento (`<pulso-document>`, prévia de entrega, resultado de bancada) ou em um anexo **PDF** no chat abre a `MESA` real existente na coluna à direita. Cliques em **imagens** no chat preservam integralmente o visualizador/galeria existente (zoom e navegação multi-anexo).
  - **Foco discreto por painel (`focusedPanel`)**: cada painel visível (`chat`, `bench`, `companion`, `mesa`) expõe ícone discreto de foco (`data-modular-focus-trigger`). O foco eleva a **mesma instância React montada** para o centro com lente/blur deliberado ao redor; painéis subjacentes e o trilho recebem `inert` e `pointer-events: none`; `Escape`, clique no backdrop ou `[ sair do foco ]` restauram exatamente a geometria, proporções e rascunhos anteriores sem remontar editores. A navegação comum continua sem fade/blur global.
  - **Piloto limitado de coexistência de duas bancadas reais (`EIXO + VERBO` no `Studio`)**: quando `EIXO` ou `VERBO` está aberto no Ambiente `Studio` (ambos já autorizados em `benchesForAmbiente('studio')`), um controle visível `+ VERBO` / `+ EIXO` (no trilho direito, inline no topo da bancada principal e via clique direito como atalho) abre a segunda bancada real simultaneamente em coluna independente, com `contextId`, `onRegisterLeave` (`companionLeaveGuard`), seleção própria e `companionMode` (impedindo sobrescrita dos eventos globais `pulso:bench-view` e `pulso:miniapp-binding` da bancada principal). `Business` e os demais Ambientes não recebem `VERBO` nem alteração de elegibilidade.
  - **Redimensionamento e recolhimento**: separadores finos luminosos (`role="separator"`, `aria-label`, `aria-valuenow`, ponteiro e teclado `ArrowLeft`/`ArrowRight`/`Shift+Arrow`/`Home`/`End`/`Enter`, duplo clique para igualar), limites mínimos com clamp proporcional, recolhimento/restauração de Chat, Bancada e MESA, e presets `1/2` e `1/3`.
- **Mobile (`< 768px`)**: preservado em arquitetura de superfície única (CSS modular isolado em `@media (min-width: 768px)` e lógica condicionada a `isDesktopViewport`), sem comprimir três colunas na tela pequena.
- **Manifesto Visual PULSO**: zero caixas, bordas rígidas ou cards; apenas filamentos de luz, transparências, `backdrop-blur` local, transições finitas e suporte a `prefers-reduced-motion`.
- **Fora de escopo / intocados**: voz (Gemini Live / Kokoro / STT / gravação), runtime, Tauri, Hosting, CSP/env, rotas de API, autorização e compartilhamento automático de contexto entre múltiplos agentes.

---

## 2. Decisões Técnicas e Seletores Estáveis

1. **Geometria por CSS Variables + módulos puros**:
   - `src/apps/pulso/lib/modularWorkspaceLayout.ts`: calcula colunas (solo chat, 2 colunas, 3 colunas Chat|Bancada|MESA ou Chat|Bancada|Companion, 2 bancadas com Chat recolhido e 4 superfícies Chat|Bancada+Companion|MESA), `benchCollapsed`, `companionPairForBench` (estritamente `studio` + `eixo`/`verbo`), clamp proporcional, redimensionamento por ponteiro/teclado e presets.
   - `LivePage.tsx`: projeta `--pulso-rail-w`, `--pulso-chat-left/w`, `--pulso-bench-left/w`, `--pulso-companion-left/w`, `--pulso-mesa-left/w` no nó raiz `[data-pulso-navigation-root]` e espelha `data-pulso-modular-os`, `data-pulso-modular-focus` e `--pulso-rail-w`/`--pulso-mesa-left`/`--pulso-mesa-w` em `document.body` / `document.documentElement` com limpeza no unmount/saída de modo, garantindo alinhamento e foco também para MESAs renderizadas via `createPortal(..., document.body)` (`ContextProjectLinks` `[data-eixo-project-mesa]` e `EixoVerboDocuments` `[data-eixo-verbo-mesa="true"]`).
2. **Hidratação sem corrida de sobrescrita (`hydratedWorkspaceKey`)**:
   - A persistência contínua em `localStorage` (`pulso:modular-os:v1:workspace:<profileId>:<ambiente>`) só grava quando o **estado React comprometido** `hydratedWorkspaceKey === "<profileId>:<ambiente>"` (atualizado no mesmo batch de commit que os estados restaurados na carga inicial e em `changeAmbiente`), evitando que um `useEffect` no mesmo flush leia closure inicial vazia e sobrescreva o snapshot salvo.
3. **Captura de seleção manual nas bancadas**:
   - `currentBenchSelection` lê não apenas targets solicitados, mas seleções manuais emitidas via `pulso:bench-view`: tarefa/rascunho manual no `EIXO` (`selection.task.id` / `selection.draft.taskId`), item manual na `TRAMA` (`selection.item.id` / `projectId`) e registro manual no `PRUMO` (`PrumoRecordsWorkspace` passa a emitir `pulso:bench-view` com `selection.recordId`).
   - Validação estrita em `ambienteWorkspaceSnapshot.ts`: rejeita versão incompatível, `profileId` cruzado, Ambiente fora de `clientProfile.ambienteIds`, bancada fora de `benchesForAmbiente`, `companionBench` fora do piloto `Studio EIXO+VERBO` ou com contexto inválido/cruzado, e URLs `blob:`. Nunca faz fallback para objeto/contexto errado.
4. **Isolamento do piloto de segunda bancada (`companionMode`)**:
   - `EixoControlBench.tsx`, `EixoWorkspace.tsx` e `VerboWorkspace.tsx` aceitam `companionMode?: boolean` e `onSelectionChange?: (...) => void`. Em modo companion, não disparam eventos globais `pulso:bench-view` ou `pulso:miniapp-binding` e reportam sua própria seleção para `companionBench.selection`. Os consumidores primários permanecem inalterados.
   - `onPrepareRequest` da segunda bancada usa `prepareContextConversation(companionContextNode, text)`: apenas prepara o rascunho no chat correspondente sem enviar automaticamente.
5. **Seletores DOM estáveis para prova automatizada**:
   - Ambientes no topo: `[data-modular-ambiente="<id>"]`
   - Agentes no trilho direito: `[data-modular-agent="<benchId>"]` (`data-active`, `data-collapsed`, `data-companion`)
   - Adição de segunda bancada (Studio): `[data-modular-add-companion="<id>"]` e `[data-modular-add-companion-inline="<id>"]`
   - Painéis: `[data-modular-panel="chat" | "bench" | "companion" | "mesa"]`
   - Gatilhos/saída de foco: `[data-modular-focus-trigger="chat" | "bench" | "companion" | "mesa"]`, `[data-modular-focus-backdrop="true"]`, `[data-modular-focus-close="true"]`
   - Separadores: `[role="separator"][data-modular-resizer="chat" | "mesa"]` com `aria-label` e `aria-valuenow`.

---

## 3. Limites Conhecidos e Honestos

- **Escopo real da segunda bancada**: o piloto de coexistência simultânea de duas bancadas é **estritamente limitado a `EIXO + VERBO` no Ambiente `Studio`**. Não há suporte universal para abrir quaisquer pares arbitrários de bancadas nem `VERBO` no `Business`.
- **Remontagem ao trocar de Ambiente**: bancadas de Ambientes inativos não permanecem montadas em background entre Ambientes; ao retornar, são remontadas e restauradas pelos IDs canônicos validados (`benchId`, `benchContextId`, `benchSelection` e `companionBench` quando aplicável). Estado estritamente efêmero de UI interna que não emite `benchView`/`miniappBinding`/`onSelectionChange` (ex.: scroll ou posição de cursor) não sobrevive a desmontagem/remontagem.
- **Fontes efêmeras na MESA**: artefatos `studio-source` temporários e PDFs com URL `blob:` não são restaurados após reload completo; PDFs HTTPS e artefatos canônicos restauram normalmente.
- **Compartilhamento multi-agente**: permanece questão de produto em aberto; nenhuma bancada envia nem copia contexto automaticamente para outro agente.

---

## 4. Estado de Verificação (Provas Verificadas vs Pendentes)

### Verificado pelo coordenador (Pass 1)
- Testes unitários de domínio (`src/apps/pulso/lib/modularWorkspace.test.ts` via `esbuild` + `node --test`): **14/14 aprovados** no Pass 1.
- Invariantes adicionais executadas pelo coordenador no Pass 1: **640 invariantes de geometria** e **11 checagens de isolamento** aprovadas.
- TypeScript no Pass 1: sem novos diagnósticos nos arquivos modulares (apenas dívida pré-existente da baseline).

### Implementado no Pass 2 · Aguardando verificação do coordenador (NÃO afirmado como verificado)
- Reexecução de `modularWorkspace.test.ts` com os novos testes do Pass 2 (colapso não-destrutivo `benchCollapsed`, piloto `Studio EIXO+VERBO`, 4 superfícies e validação de `companionBench`).
- Build de produção (`NEXT_PUBLIC_PULSO_WORKBENCH_ORIGIN=''`), `tsc` completo pós-Pass 2 e `npm run check:agent-glyphs`.
- Prova real em navegador (desktop `1440px`+, desktop estreito `768–1024px` e mobile `< 768px`) para:
  - ausência de sobrescrita na hidratação inicial e em trocas repetidas de Ambiente (`Business` → `Studio` → `Business` + reload);
  - captura e restauração de seleções manuais (`EIXO`, `TRAMA`, `PRUMO`, `VERBO`);
  - foco não-destrutivo (`chat`, `bench`, `companion`, `mesa`, `Escape`, bloqueio de ponteiro/teclado em painéis sob o backdrop, preservação de instância/rascunho);
  - colapso/restauração não-destrutivo via trilho direito;
  - abertura e interação simultânea do piloto `Studio EIXO + VERBO`;
  - alinhamento e foco de portais MESA (`ContextProjectLinks` e `EixoVerboDocuments`);
  - preservação da galeria de imagens e abertura lateral de PDFs no chat;
  - não sobreposição de `DevicePresenceRail` com `AgentVerticalRail` usando dados reais de runtime;
  - integridade mobile (`< 768px`, zero overflow horizontal, superfície única).

---

## 5. Critérios de Aceitação (Alvos de Prova)

1. **Header Mac Spaces**: Ambientes de `clientProfile.ambienteIds` sempre visíveis no topo no desktop; responsivo em `768–1024px` sem ocultar ferramentas; clique no mesmo Ambiente é no-op.
2. **Trilho direito permanente + máquinas reais**: bancadas de `benchesForAmbiente` no trilho com `AgentGlyph` canônico + nome; `DevicePresenceRail` intacto acima do trilho sem cobertura de hitbox ou rótulos.
3. **Colapso não-destrutivo**: clicar na bancada ativa no trilho oculta e restaura a mesma instância montada preservando rascunho/seleção; fechar explícito aciona guarda `preserveWorkspace()`.
4. **Foco por painel**: cada painel visível foca no centro sem remontar; painéis abaixo ficam inacessíveis (`inert` / `pointer-events: none`); `Escape` e `[ sair do foco ]` restauram a geometria exata.
5. **Coexistência real (piloto Studio)**: no `Studio` com `EIXO` ou `VERBO`, `+` visível (e clique direito) abre a outra bancada real com contexto e guarda independentes sem sobrescrever a seleção principal; `Business` permanece sem `VERBO`.
6. **MESA lateral e portais**: PDFs do chat abrem na MESA à direita sem alterar a galeria de imagens; documentos e portais (`ContextProjectLinks`, `EixoVerboDocuments`) ocupam a coluna MESA corretamente.
7. **Snapshots e isolamento**: troca de Ambiente e reload preservam layout, seleção manual, `benchCollapsed`, `companionBench` (Studio) e MESA sem sobrescrita na hidratação e sem vazamento entre perfis.


## 6. Receita congelada de build e proveniência da candidata

- Fonte base: `e3f40aed9b8c18f52dc7f492db384134656854d0`, publicada em 09/12/2026, já contém a candidata anterior `30c8afdd`. `origin/main` consultada em `1117963f` é ancestral da base; nenhum commit remoto ficou de fora por escolher essa fonte.
- Dependências já existentes reutilizadas por `node_modules`; assets reais já existentes em `public/engines`. Não instalar pacotes ou substituir os motores por marcadores.
- Construir o artefato estático da candidata neste checkout, com revisão do commit congelado:

```bash
PULSO_BUILD_REVISION="$(git rev-parse HEAD)" NEXT_PUBLIC_PULSO_WORKBENCH_ORIGIN='' npm run build -- --webpack
```

A origem vazia mantém APIs na mesma origem privada da candidata, atendidas pelos handlers existentes de `scripts/preview-ambientes.cjs`. Corrige a chamada cruzada de perfis observada na candidata anterior sem relaxar CSP, remover autenticação ou alterar runtime publicado.

A integração fica sob custódia da Lótus: alterar somente o override já existente do serviço da candidata privada; guardar configuração anterior e reversão em `artifacts/pulso-modular-os-20261211/ROLLBACK.md` no workspace operacional. Nenhuma publicação Hosting, instalação Tauri ou mudança dos apps está autorizada neste corte.

## 7. Autoria e revisão factual deste corte

Implementação e refinamento: Antigravity/Gemini 4 Neon High, conversa `25560df7-8125-49f3-b261-759b568e10c0`, dois resultados SUCCESS sem ações negadas. FORJA/Lótus revisaram pelo Codex; o passe final reforçou guards de fechamento, não restauração de tarefa EIXO desmarcada e acessibilidade do foco (portais, Orbe e navegação de teclado). Não atribuir essas correções finais ao Gemini.

Provas anteriores ao build: 19 testes de domínio aprovados; 2.560 combinações independentes de geometria sem sobreposição/overflow/estado vazio; 11 verificações independentes de isolamento/serialização; gates de glifos e voz aprovados. Essas provas não substituem renderização, interação real no ingresso privado, validação física no iMac/iPhone ou aceite visual de Fe. O recibo de integração da Lótus registra essas etapas separadamente.
