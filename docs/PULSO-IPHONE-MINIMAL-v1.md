# iPhone · minimalismo v1 · 01/12/2026

Fe rejeitou a densidade da web oficial 0.1.4 no celular e relatou colisão da orbe com o menu do LIVE. Mandato: aplicar pulso-minimalismo à versão iPhone, reduzindo informação ao máximo sem retirar funções. A confiança de certificado/voz no Air continua pendência independente.

## Corte web

- Cabeçalho móvel em uma linha: conversas, orbe no LIVE, Ambiente, agentes e mais opções. ARCA, web e tema ficam em mais opções; nenhuma dessas capacidades é removida.
- Orbe do LIVE com área de toque de 44px e membrana dimensionada ao mesmo centro. A âncora fica no cabeçalho, não sobre mensagens. Presença imersiva conserva a mesma instância e a geometria própria.
- Bancadas: nome/glifo em uma linha, acervo à esquerda e ferramentas à direita da vista atual. Seletor nativo de vistas substitui a faixa extensa de abas. Painéis continuam montados.
- Conversa da bancada recolhível, rascunho mantido. Gravação, transcrição, envio e anexos pendentes impedem o recolhimento automático. Acompanhamento real permanece acessível, voz não é desmontada. Pedidos preparados pela bancada abrem o compositor.
- Opções de modelo, máquina e vínculo contextual recolhidas no compositor móvel; texto e áudio continuam imediatos.
- EIXO: indicadores em resumo expansível; próximas tarefas aparecem primeiro. Desktop conserva suas três colunas e abas, sem reduzir capacidade.
- Mesma casca para Business, Self, Studio, Home e Out; nenhuma cópia de dados por Ambiente.

## Verificação e limites

Provas privadas em /root/proofs/pulso-iphone-minimal-20261201. Validar toque por hit testing, 320/390/430px, acervo/mesa/ferramentas, troca de vistas, rascunho, oito bancadas e desktop. Voz é simulada nos testes de interface; Safari/iPhone físico e aceite estético de Fe são separados. Não declarar isso como revisão de voz nem atualização de Tauri. Sem mudanças de motor, credenciais, fontes, publicação social ou rotinas.

Reversão: baseline 4d07b639, Hosting 98c7837398df8fa7; ver ROLLBACK.md. A publicação web deste reparo segue o mandato da promoção em curso, sem nova instalação nos Macs.

## Revisão v1.1 · menus e compositor · 01/12/2026
Feedback físico de Fe: sanduíche fora do LIVE, leitura ruim nos dois menus, placeholder grande e compositor baixo. O sanduíche agora pertence somente ao LIVE expandido. Ambos os menus usam MenuLens: portal no body, backdrop-filter diretamente na superfície, pigmento do tema a 12%, sem pseudo-lente dentro de animação/filtro ancestral. Escape, foco contido, retorno ao acionador e controles de fechar nomeados. Ações secundárias usam click, incluindo teclado e toque.

No móvel, placeholder13px com campo16px para evitar zoom automático; respiro inferior24px + safe-area. Painéis/agentes e contexto preservados. Provas em /root/proofs/pulso-iphone-lens-20261201; emulação autenticada não é homologação de Safari/iPhone físico. Somente web, sem mudança nos aplicativos dos Macs.

O artefato otimizado também removia a propriedade padrão backdrop-filter quando pareada com o prefixo WebKit. MenuLens preserva ambas no estilo do elemento; prova no artefato final, não apenas no servidor de desenvolvimento.

## Revisão v1.2 · densidade nas bancadas e lentes móveis
Fe rejeitou os atalhos gigantes nos prints do VÍNCULO. A revisão anterior compactou a navegação, mas reteve mínimo170px e coluna única nos atalhos. Base corrigida para duas colunas de objetos e duas/três de atalhos curtos (três a partir390px), com mínimo64/72px. Redução aplicada a acervos, conexões, indicadores, estados vazios e cabeçalhos auxiliares; editores, timelines e texto autoral conservam sua estrutura. TRAMA recebe cabeçalho/estado vazio mais concisos. Não converter toda matéria em grade.

Anexos usam MenuLens. Superfícies móveis de contexto, ambientes e prévias usam desfoque direto, preservando propriedade padrão e WebKit em blocos distintos para impedir perda por minificação. Seletor de modelo mantém semântica, fonte e configurações; só muda a lente e a pilha móvel. Popover de máquina preserva opções e mandato; só recebe o material de leitura.

Acervo Studio já publicado:28fontes, sendo FORMA20(8estáticas/12WEB), VERBO4, RITMO1, ECO3; prévias200 no runtime oficial autenticado e catálogos visíveis nas bancadas. Sem reimportar ou copiar dados. Auditoria21entradas nos cinco Ambientes; FORJA e LASTRO que exibem estado em preparação não são declaradas implementadas. Provas privadas: /root/proofs/pulso-mobile-benches-20261201. Teste autenticado emulado não é Safari/iPhone físico.

### Recuperação do fluxo de conversa · 01/12/2026
- LIVE no Studio oferece consulta ao histórico de áreas/conversas existentes, sem criar taxonomia ou migrar titularidade para o Studio. Demais Ambientes mantêm seus vínculos.
- Editor indisponível ou edição pendente não bloqueia instrução nova: ela segue no chat canônico com contexto da bancada. O pedido de edição anterior continua preservado e não é reenviado.
- Pedidos com confirmação de envio interrompida são consultados pelo mesmo ID; conclusão sem operação é recuperada mesmo com editor carregando. Aplicações mantêm verificação de alvo/revisão/hash e proteção contra repetição.
- Avisos transitórios têm fechamento explícito, expiração e limpeza ao mudar o contexto; erro não usa ícone de sucesso.

### Provas da revisão
- 21 entradas de bancada nos cinco Ambientes, sem vazamento horizontal nem erro de página; FORJA/LASTRO continuam identificadas como preparação, não como integração nova.
- Seis atalhos do VÍNCULO: 232 px em duas colunas a 320 px; 136 px em três colunas a 390/430 px. Cartões individuais de 64–72 px, alvos de toque preservados.
- Oito testes de recuperação/concorrência do assistente: fallback sem admissão duplicada, consulta de pedido preparado, resposta com editor indisponível, resultado único, conflito por revisão/hash e aplicação interrompida preservada.
- TypeScript conserva os 49 erros preexistentes (sem nova categoria; apenas ordem de união no diagnóstico). Build webpack limpo concluído. Não equivale a teste físico de iPhone.

## Ritmo do texto · 01/12/2026

Resposta em lista produzia três listas isoladas e 56px entre itens: Markdown por linha sob whitespace-pre-wrap. Renderização agora por bloco, espaços HTML normais, parágrafos preservam quebras e listas têm 0,25em entre itens. Texto de origem intocado; códigos, tabelas e documentos mantêm seus renderizadores. Mesmo componente LIVE/split/acompanhamento. Prova em 320/390/430/1440px: três itens em uma lista, gap4px, sem overflow. Teste emulado não é aceite Safari físico. Esta revisão é web; artefatos nativos mantêm698d5728.
