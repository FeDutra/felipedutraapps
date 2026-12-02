# OpenDesign / nexu-io · curadoria para PULSO · v1.0

Pesquisa de 02/12/2026. Escopo: estudo de origem, documentação, árvore, manifestos, licenças e trechos de implementação. Nenhuma instalação, execução de código externo, conexão nova, build ou homologação funcional.

## Conclusão

O grupo oficial é **nexu-io**, identificado como OpenDesign e vinculado a open-design.ai. A API pública retornou 22 repositórios; dez receberam leitura aprofundada de README. OpenMotion, html-video, motion-anything, Codex Slides, OpenGame e Looper tiveram licença raiz e árvore conferidas; manifestos foram lidos onde existem. A recomendação é aproveitar contratos, materiais e adaptadores seletivos, preservando PULSO como superfície humana, e não incorporar vários estúdios concorrentes.

Prioridade: (1) método DESIGN.md/MOTION.md para continuidade FORMA → RITMO; (2) ensaio limitado de HTML → MP4, comparado ao uso direto de HyperFrames e ao fluxo Remotion existente; (3) pequena curadoria de motion para peças e páginas. OpenMotion completo, jogos e novo orquestrador ficam fora do próximo build até benefício comprovado.

## Matriz de decisão

| Projeto | Capacidade observada/documentada | Aplicação PULSO | Recomendação | Limite |
| --- | --- | --- | --- | --- |
| OpenMotion | Estúdio de vídeo baseado em HTML/CSS/JS, templates, agentes, edição, mídia e exportação; ferramentas/projetos versionados | RITMO para motion; FORMA para identidade e elementos; ECO para som | Observar; testar componentes só depois de comparar o menor adaptador | Main atual cloud/container-first: PostgreSQL, Redis, S3 e workers. Não é só uma skill leve. Cloud MCP é o onboarding padrão atual. Fonte aberta não equivale a serviço gratuito ou integração pronta |
| html-video | Storyboard por grafo, templates, CLI, render HTML em Chromium/FFmpeg; adaptador Remotion presente no código | Transformar peça HTML autorizada em vídeo curto editável e reutilizável | Observar com prioridade alta; canária antes de adotar | README está atrasado sobre Remotion. Nenhuma release GitHub retornada. Adapter chamado Hyperframes usa captura Playwright e FFmpeg, não exige o upstream no runtime; não supor determinismo quadro a quadro |
| motion-anything | Biblioteca de receitas, animação por componente, exportação CSS/React/JSON/Lottie e compositor WebCodecs documentados | FORMA e peças autorais; repertório pontual de movimento | Adotar como referência seletiva após licença por item; não instalar novo estúdio | Parte do catálogo é só referência/link. Permissão declarada para ports não dispensa conferência de redistribuição. Não aplicar automaticamente à Orbe/transições já aprovadas |
| Codex Slides | Projetos persistidos, roteiro, imagens por slide e exportação PDF/PPTX; MCP e CLI | VERBO estrutura; FORMA compõe apresentações de forte direção visual | Observar / uso sob demanda, sem virar motor padrão | PPTX contém imagens de página inteira, não formas/textos editáveis. Usa login/modelo Codex, não inferir custo zero. Browser-first do fornecedor não deve impor outra superfície a Fe |
| OpenGame | Templates HTML5/Canvas/Three.js, ferramentas de criação, simulação/playtest e exportação; integrações e publicações têm níveis distintos | FORJA + FORMA para experiência interativa ou campanha com jogo, quando houver projeto | Observar; fora do próximo build | Não tratar promessa de Unity/Unreal ou distribuição como integração universal pronta. Mídias têm licenças próprias; publicação exige mandato |
| Looper | Daemon/CLI, tarefas por GitHub/Forgejo, planner/reviewer/fixer/worker, worktrees e retomada | Referência de confiabilidade para FORJA/Core | Observar como método; não instalar neste momento | Sobrepõe coordenação já existente, pode publicar branches/PRs e fazer merge no fluxo configurado. Não introduzir segundo despachante sem lacuna medida |
| open-design-agent-plugins | Distribuição pequena do plugin; MCP local → daemon → Vela/AMR remoto por padrão; alternativas locais explícitas | Potencial padronização futura da conexão do OpenDesign | Observar | Não é motor novo nem pacote autônomo; já existe rota bastidor na PULSO. Versão declarada0.5.3/minimumOD0.17.0 no README consultado, sem comparar a instalação atual nesta rodada |
| harness-engineering-guide | Guia MIT de runtime, memória, ferramentas, recuperação e testes | Estudo FORJA/Core | Adotar como referência técnica, sem migração | Guia e exemplos, não serviço integrado |

`nexu` está arquivado. `agentic-design` tem README de pré-alfa e roadmap histórico; não tratar como produto atual equivalente ao open-design. Repositórios institucionais, contribuição, testes, personalidade e humor não resolvem lacuna de produto identificada nesta rodada. Não recomendar adoção de repositório sem licença detectada.

## O achado mais reaproveitável: pacote de identidade e movimento

O documento Motion Package v0.2, dentro de OpenMotion, é um rascunho de especificação com:

- DESIGN.md como fonte visual;
- MOTION.md para narrativa, ritmo, transições, som, invariantes e critérios de revisão;
- manifesto com versões, arquivos, hashes e licenças;
- materiais, fontes e evidências portáveis, com SKILL.md opcional.

Pode melhorar a passagem entre FORMA, RITMO e ECO sem instalar o estúdio inteiro: cada marca/projeto conserva sua identidade e sua linguagem temporal. A documentação diz explicitamente que não há importador Studio automático, compilador Markdown→animação ou garantia entre motores. Recomendação é aproveitar o método e a validação de pacote, sem prometer uma integração que o upstream também não tem. A identidade do conteúdo não muda o chrome/tema da PULSO.

## Diferenças entre anúncio e implementação

1. **html-video/Remotion:** README diz planejado, mas a revisão conferida contém adapter-remotion, renderMedia, bridge HTML/React, templates nativos e dependências Remotion. Isso prova implementação presente, não funcionamento testado aqui.
2. **html-video/Hyperframes:** o código descreve captura de vídeo via Playwright + transcodificação FFmpeg; o upstream Hyperframes não é obrigatório nesse adaptador. Comparar com uso direto do HyperFrames real antes de adotar mais uma camada.
3. **OpenMotion local/cloud:** README mantém exemplos locais, mas scripts atuais apontam src/entrypoints/api.ts; deploy documenta PostgreSQL17, Redis7, S3 e workers. Manifesto exige Node>=22.18, guia/containers usam26.11.1. Fixar uma revisão e validar rota suportada antes de instalar. O pacote0.0.1 e releasev0.2.1 não devem ser tratados como a mesma versão sem reconciliar os artefatos.
4. **Codex Slides:** exportar PPTX não significa editar os elementos no PowerPoint. O fornecedor explicita rasterização dos slides.
5. **Catálogos:** número de recipes/templates, resultados de showcases e tempos de geração são declarações upstream. Não são medição na PULSO nem prova de direitos de toda mídia exibida.

## Licenças, operação e custo

Licenças raiz conferidas: Apache-2.0 para OpenMotion, html-video, motion-anything e OpenGame; MIT para Codex Slides e Looper. Dependências, Remotion, fontes, mídia, recipes, ports e marcas preservam condições próprias. Apache no repositório não transforma dependência source-available ou acervo de referências em conteúdo livre irrestrito.

Geração usa modelos/contas existentes ou APIs com custo e limites próprios. Render local consome CPU/RAM/disco. OpenMotion self-hosted documenta recomendação de8GiB para VM em1080p, além dos serviços; não é orçamento medido no Gateway. Não há estimativa de custo ou desempenho validada nesta pesquisa.

Rota recomendada para canária: bastidor no Gateway, Chromium isolado de render, fontes/ativos locais e material fictício/autoral autorizado. Não usar Chrome nos Macs nem tomar foco. Não instalar da branch móvel main, executar instalador automático, copiar credenciais, ativar cloud ou publicar por inferência.

## Menor experimento útil, ainda não executado

Produzir uma composição autoral neutra de10–15s, texto + imagem + transição, sem dados de cliente. Comparar:

- HTML existente + adaptador html-video;
- uso direto HyperFrames, sem novo estúdio;
- Remotion no fluxo já disponível, sem supor licença universal.

Aceite: preview e MP4 coerentes em16:9 e9:16; fontes e assets locais; duração/quadros/áudio conferidos; duas renderizações comparadas; alteração de texto sem recriar projeto; fonte/revisão/artefato retornam ao mesmo trabalho na PULSO. Entrega por link exato, micro app MESA e mesma peça na bancada. Medir tempo/RAM e recuperação após erro. Não migrar RITMO nem instalar os três motores para realizar um ensaio por conveniência.

O próximo build não depende desse estudo. Pesquisa entra no mapa de capacidades; só um experimento aprovado e verificado vira candidato de integração.

## Proveniência fixada

- [openmotion](https://github.com/nexu-io/openmotion/tree/759a54cc19a668060dd3dd1864c599cc62fd6ff2) · `759a54cc19a668060dd3dd1864c599cc62fd6ff2`.
- [html-video](https://github.com/nexu-io/html-video/tree/ae9a8cd3a7ec07daaf36d91e5f8ae020f971b631) · `ae9a8cd3a7ec07daaf36d91e5f8ae020f971b631`.
- [motion-anything](https://github.com/nexu-io/motion-anything/tree/2b780435564058d5bddf2f06e69122a3ac9c0a4c) · `2b780435564058d5bddf2f06e69122a3ac9c0a4c`.
- [codex-slides](https://github.com/nexu-io/codex-slides/tree/dbc2a5992e937760e9ce8e587e11729f970881cb) · `dbc2a5992e937760e9ce8e587e11729f970881cb`.
- [opengame](https://github.com/nexu-io/opengame/tree/d9460f7d3c7129979ccf8e676f849b5f5c2d296d) · `d9460f7d3c7129979ccf8e676f849b5f5c2d296d`.
- [looper](https://github.com/nexu-io/looper/tree/3435f256153a4d41506856809ef0b4f98b321019) · `3435f256153a4d41506856809ef0b4f98b321019`.
- [open-design-agent-plugins](https://github.com/nexu-io/open-design-agent-plugins/tree/c0710761302c69bded82e205362effcce6fde49e) · `c0710761302c69bded82e205362effcce6fde49e`.
- [harness-engineering-guide](https://github.com/nexu-io/harness-engineering-guide/tree/86fec9bea430cecb29ff10afaae36b96496a8f8e) · `86fec9bea430cecb29ff10afaae36b96496a8f8e`.
- [open-design](https://github.com/nexu-io/open-design/tree/829d4c6386089cbbbcf18b85220a1848f8409a3c) · `829d4c6386089cbbbcf18b85220a1848f8409a3c`.
- [agentic-design](https://github.com/nexu-io/agentic-design/tree/723e79010e58bc80f379503d8d23bdc029a3dcc5) · `723e79010e58bc80f379503d8d23bdc029a3dcc5`.

Fontes adicionais: [organização oficial](https://github.com/nexu-io), [Motion Package](https://github.com/nexu-io/openmotion/blob/759a54cc19a668060dd3dd1864c599cc62fd6ff2/docs/motion-package-spec.md), [deploy OpenMotion](https://github.com/nexu-io/openmotion/blob/759a54cc19a668060dd3dd1864c599cc62fd6ff2/deploy/README.md), [adapter Remotion](https://github.com/nexu-io/html-video/blob/ae9a8cd3a7ec07daaf36d91e5f8ae020f971b631/packages/adapter-remotion/src/render.ts), [attribution motion-anything](https://github.com/nexu-io/motion-anything/blob/2b780435564058d5bddf2f06e69122a3ac9c0a4c/ATTRIBUTION.md).

Snapshot privado de evidências: artifacts/nexu-research-20261202 no workspace. Não contém credenciais nem material de clientes. Consulta primária por GitHub/API após indisponibilidade da busca web genérica. Não executado código externo.

## Instalação autorizada · 02/12/2026

Após a pesquisa, Fe autorizou selecionar e instalar o que vale a pena, destacando o pacote portável. Instalado apenas o módulo OpenMotion Motion Package 0.2.0, revisão 759a54cc19a668060dd3dd1864c599cc62fd6ff2, no Gateway. CLI pulso-motion-package oferece check/lock/pack, sem dependências npm, serviço, cloud, nova credencial ou alteração de frontend. 20 arquivos upstream conferidos por Git blob/SHA256. 10 verificações passaram e o launcher instalado completou check→pack→check com 12 arquivos declarados e manifesto.

Procedimento portable-creative-package criado e validado, distribuído pelo instalador oficial ao diretório compartilhado, com fonte autoral e hashes preservados. FORMA, RITMO e Ressonância receberam gatilho de leitura; ECO continua bancada, sem novo agente criado. Links iniciais foram recusados pelo isolamento de raízes e retirados em favor do mecanismo suportado; a política não foi alterada. Resolvedor oficial confirmou eligible=true, modelVisible=true e blockedByAgentFilter=false para main, designer, audiovisual e ressonancia. As três listas específicas receberam somente a nova skill pelo mecanismo de configuração, sem reinício; provas antes/depois preservadas. Isso confirma descoberta/visibilidade, não um turno autônomo de especialista. O catálogo de ferramentas do turno já iniciado permanece anterior à instalação.

Licença do toolkit Apache-2.0 não relicencia obras privadas. Pacote valida estrutura/hashes, não semântica, direitos, dependências ou render. Exemplo upstream declara Node 26.11.1 para a receita; toolkit engines>=22.18 foi comprovado em Node 24.21.0 sem executar essa receita.

Ainda não existe importador automático na MESA/FORMA/RITMO. Estúdios completos OpenMotion/html-video/motion-anything/CodexSlides/OpenGame/Looper não foram instalados. Não foram considerados ganho suficiente frente à sobreposição/custo atual para inclusão automática nesta rodada. Nenhuma promoção de app/build. Guia: docs/contexto/pulso-pacote-criativo-portavel-v1.md no workspace; provas e reversão em artifacts/motion-package-install-20261202.
