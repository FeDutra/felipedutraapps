# Entrega exata e micro app na MESA · v1.1

Decisão de Fe: 02/12/2026. Estado: requisito aprovado e incluído nos ajustes; implementação geral pendente. Este registro não altera o frontend nem homologa deep links.

## Regra de produto

**Contrato obrigatório de plataforma, não exceção por bancada.** Aplica-se a todas as bancadas, apps e mini apps atuais e futuros, em qualquer Ambiente e modo de conversa. GUAYI e LASTRO são casos de validação; não delimitam a cobertura. Toda nova bancada deve nascer com o mesmo contrato de entrega exata e as duas opções MESA/bancada. Nenhuma pode ser declarada integrada/pronta sem comprovar ambos os caminhos até seu objeto canônico. Falta de suporte nas existentes é dívida explícita de adequação, não dispensa do padrão.

O contrato e os controles de entrega devem pertencer à camada compartilhada da plataforma. Cada bancada fornece somente resolução de identidade/versão, superfície contextual e abertura do objeto, reutilizando adaptadores e regras comuns. A cobertura deve ser inventariada pelo registro central de bancadas e capacidades, incluindo futuras entradas; não manter lista fixa com apenas os dois pilotos.

Toda entrega criada ou alterada por Lótus ou especialista retorna à conversa com duas opções associadas à própria entrega:

- **ver na MESA**: abrir um micro app contextual da mesma fonte, com visualização e operações essenciais realmente suportadas.
- **abrir na bancada**: abrir diretamente o objeto entregue, com contexto, projeto, vista/seleção e revisão pertinentes. Não exigir busca no acervo ou seleção manual posterior de aba.

As duas opções são uma escolha de Fe. Não abrir automaticamente, não trocar conversa por inferência e não transformar a bancada em etapa obrigatória. O padrão vale para chat solo, split, acompanhamento de execução e Presença, nos cinco Ambientes. Compartilhar contrato/renderização; preservar dados e titularidade por contexto.

A MESA não é uma cópia independente nem um documento-resumo substituindo a ferramenta. Leitura, ações e gravação utilizam o adaptador canônico e a revisão do objeto. Quando a fonte só permitir leitura, explicitar a limitação. Não fingir edição persistida. Abrir/fechar preserva voz, contexto, foco e rascunhos.

## Casos concretos e estado observado

| Caso | Evidência | Falha a resolver | Aceite |
| --- | --- | --- | --- |
| Matrículas Abertas / GUAYI | Folheto de acolhimento Bazar de Natal v0.2, fonte `guayi-bazar-natal-folheto-v01`, contexto autoral `familia_matriculas-abertas`; prova anterior de acervo/preview/mesa editável no contexto de apresentação `pulso_studio` | Acesso genérico FORMA não seleciona a peça; contexto de apresentação não deve apagar o vínculo autoral. Conversa Matrículas já trabalha no destino `source-id`, ainda sem homologação observada nesta revisão | Ver a mesma v0.2 em micro app na MESA, ou abrir essa peça na FORMA, sem procurar, recriar ou duplicar |
| PULSO Business / LASTRO | Correção anterior validou fonte empresarial sintética e relatório ERPNext; resposta humana ainda exigia “abra LASTRO e selecione RESULTADO” | Link só da bancada perde fonte/vista/filtros do relatório | Abrir RESULTADO Business da fonte e período entregues, ou consultá-lo no micro app da MESA; preservar valores ocultos e rótulo de demonstração |

Não converter os valores sintéticos em dados reais de Fe. Não mudar titularidade ou copiar material GUAYI para Business. A referência cruzada a ambos os casos serve ao teste do contrato, não à migração dos dados.

## Base existente e lacuna

Na candidata `705a71f5`, no instante desta inspeção:

- `src/apps/pulso/lib/presenceResult.ts`: `pulso-nav` transporta bancada/título; `pulso-eixo` aceita ID de projeto. Não há endereçamento genérico de entrega/vista/revisão no contrato inspecionado.
- `src/apps/pulso/components/ContextProjectLinks.tsx`: EIXO já oferece abrir na MESA / abrir no EIXO com ID, tarefas, edição essencial e controle de rascunho. Reutilizar a solução comum, sem clonar o motor.
- `src/apps/pulso/pages/LivePage.tsx`: abertura EIXO e destino VERBO existem; isso não comprova cobertura equivalente em todas as bancadas.
- Conversa Matrículas Abertas: correção específica FORMA em curso em outra sessão, `agent:main:pulso:familia_matriculas-abertas:reset:incident-1796232561405`. Não duplicar a escrita nos mesmos arquivos nem reverter o trabalho. Incorporar o recibo daquela implementação antes de estender o contrato.

Fontes canônicas consultadas: consolidação v1.0 `4225166d31058185a9c2fc0453e843d8` e PRD v0.1 `4225166d310581df957dcc12993b9bd3`. Ambas já registravam MESA contextual no EIXO em 30/11; o pedido atual torna a opção padrão transversal.

## Contrato de destino a implementar

Resolver uma referência persistente e explícita com fonte/motor, titular autorizado, contexto autoral, bancada/app, ID do objeto/projeto, revisão e seleção/vista aplicáveis. Para relatório, incluir fonte, período e filtros pertinentes. A referência é dado validado pelo adaptador; não deriva de títulos, texto livre ou última seleção global. Os nomes de campos finais dependem do contrato que for integrado; este documento não define sintaxe pública nova.

Uma referência deve alimentar as duas superfícies. Resolver permissões na abertura, manter autenticação e recusar ID inexistente, contexto incompatível ou revisão indisponível com erro útil; nunca cair silenciosamente na home da bancada e declarar sucesso. Distinguir revisão entregue de versão atual sem sobrescrever nenhuma.

## Ajustes e verificação

- [x] DIRETRIZ: registrada em AGENTS, protocolo compartilhado de retorno e fontes Notion.
- [ ] ENT-EXATA-01: contrato compartilhado e renderização dos dois acessos na mensagem; reaproveitar a correção FORMA em andamento.
- [ ] ENT-EXATA-02: folheto GUAYI v0.2 abre no objeto correto pelos dois caminhos, mantendo contexto/versão.
- [ ] ENT-EXATA-03: LASTRO Business abre RESULTADO com fonte/período/filtros corretos pelos dois caminhos, privacidade preservada.
- [ ] ENT-EXATA-04: mesma mensagem em solo/split/acompanhamento/Presença; recarga, conta/contexto diferente, objeto removido, rascunho e retorno à conversa.

Cada implementação tem um único escritor. Lótus coordena o requisito e retorno; FORJA é o ofício responsável pelo contrato; os consumidores preservam seus motores. Este registro não despacha agentes nem abre uma execução nova por si só.

Provar clique real em cliente autenticado até objeto correto, com material já existente, não fixture que apenas reproduz o parser. Não basta teste unitário, HTTP 200, mensagem com tag ou objeto gravado no motor. Classificar implementado/testado/integrado/verificado no cliente separadamente. Sem publicação externa, movimentação financeira, alteração de credenciais ou promoção aos apps instalados neste ajuste documental.

## Histórico

- v1.0 · 02/12/2026: requisito transversal aprovado; dois casos concretos e critérios de aceite registrados. Substitui o aceite de link genérico da bancada como entrega suficiente, mantendo a regra de não inventar destinos.

- v1.1 · 02/12/2026: Fe reforçou cobertura obrigatória de todas as bancadas presentes e futuras. Contrato na camada compartilhada, inventário pelo registro central e gate de integração por bancada. Implementação transversal permanece pendente.

## v1.2 · correção Sara e guarda comum · 03/12/2026

Fe reportou reincidência: tarefa entregue com acesso apenas ao projeto. Não é aceite ter criado a tarefa e provar só a API. Fonte da candidata permanece pulso-lastro-prumo-20261201, sem promoção aos aplicativos instalados.

Implementação neste corte:
- `pulso-eixo` aceita `task-id` junto de `project-id`; parser único preserva identidade em chat solo/split/acompanhamento, Presença e projeção de texto/voz.
- Os dois botões usam a mesma resolução canônica; MESA abre diretamente o editor essencial da tarefa. Seu cabeçalho mantém task-id ao abrir EIXO. EIXO resolve contexto da tarefa na fonte, não o chat de onde foi acionado.
- Tarefa ausente, projeto errado e projeto removido recusam abertura; nada de fallback para central. Dois objetos no mesmo projeto não são deduplicados pelo ID do projeto.
- `pulso-nav` de entrega sem objeto não cria botão funcional para central. Guarda compartilhada cobre todos os dez ofícios e mantém dock normal. Referência específica sem consumidor disponível mostra lacuna; não ignora campos.
- FORMA confere source-id no acervo autorizado antes de navegar. Não homologa revisão fixa nem MESA contextual universal.
- Resposta existente `req_1796316987615_rtmxiu` corrigida in-place para tarefa `f2cf4791-49fb-8c3c-8889-1c8f63244d1b`, projeto `3d793387-0793-8b60-a082-fae4d82b8b72`; original preservado, sem criar tarefa nova, despacho ou aviso a terceiros.

Cobertura honesta do contrato de entrega na conversa:
| Consumidor | Identidade específica | MESA/bancada |
| --- | --- | --- |
| EIXO | projeto e tarefa na fonte OpenTodo | ambos implementados; prova deste corte registrada em proof/exact-delivery-sara-v1 |
| FORMA | source-id no acervo do contexto | bancada existente; contrato universal MESA/revisão ainda pendente |
| TRAMA, VERBO, RITMO, ECO, FORJA, LASTRO, VÍNCULO, VETOR | motores/aberturas internas não equivalem a destino completo na resposta | lacuna explícita; guardas impedem entrega genérica, não implementam os adaptadores |

17 testes de contrato/paridade passaram; lint direcionado limpo; gates de voz/glifos passaram. TypeScript geral mantém diagnósticos fora dos módulos novos; não declarar build verde. Prova renderizada e suas limitações ficam no recibo. Rollback granular preserva os deltas FORMA/LASTRO anteriores; nenhuma instalação, publicação, credencial ou reinício.

## v1.3 · AutoClip e conclusão de reunião · 05/12/2026

- AutoClip preserva um objeto imutável por processamento no RITMO e abre o mesmo objeto/revisão na MESA por `pulso-autoclip`; não publica nem envia mídia.
- A conclusão de reunião preserva o objeto canônico, acompanha transcrição/resumo e abre o mesmo `meetingId` na MESA ou na PRUMO por `pulso-meeting`.
- Criar tarefa no EIXO é uma ação explícita e idempotente por escolha; preparar WhatsApp produz somente rascunho privado no compositor. Nenhuma das duas opções dispara envio automático.
- Captura, ASR e importação são distinguidos: o botão usa PULSO MediaRecorder e rota PULSO; Meetily apenas valida/importa exportação já transcrita, sem retranscrever.
