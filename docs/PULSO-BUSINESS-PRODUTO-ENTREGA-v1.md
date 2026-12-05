# BUSINESS · produto, campanhas, entrega e STUDIO · revisão v0.1

Data: 01/12/2026.
Estado: diagnóstico e proposta para revisão com Fe. Não autoriza remover agentes, migrar dados, ativar campanhas, abrir câmera/microfone ou transmitir.
Pedido: avançar no BUSINESS, avaliar TRAMA/VETOR/VÍNCULO e recuperar capacidades MODÚ Station/Éden, incluindo comunidade, membros, gravação e live.

## 1. Decisões vigentes e hipótese desta rodada

A hierarquia negócio → produto/serviço → campanha → frentes → ações/ativos → eventos → resultados/aprendizados já foi definida por Fe em 11/11 e permanece na consolidação atual. A organização por ofícios em 26/11 não a revogou. Em 27/11, Fe definiu estratégia → tática → operação no BUSINESS e STUDIO como ambiente de criação/transformação. A navegação vigente por Presença e [ agentes ] permanece intacta.

Fe está estudando retirar TRAMA, VETOR e talvez VÍNCULO. Isso é hipótese, não decisão de remoção. Recomendação da Lótus: manter os três no BUSINESS enquanto se recupera a visão compartilhada de negócio/produto/campanha. Retirar agentes não resolve os vínculos ausentes.

Ambiente BUSINESS não é uma empresa. Empresa/atividade econômica, produto/serviço, oferta, campanha e projeto são objetos diferentes. Projeto organiza execução; produto define o que se entrega; oferta define condições de comercialização; campanha coordena esforço e resultados. Atividade contínua pode existir sem campanha. Campanha de e-mail ou anúncio é um vínculo de canal de uma campanha maior, não seu sinônimo.

## 2. Evidência confrontada

| Fonte | O que comprova | Limite |
| --- | --- | --- |
| Consolidação e PRD vigentes, consultados nesta rodada | Hierarquia econômica preservada; ofícios e integração por bancada; motores financeiros em laboratório | Documentação contém histórico; recibos posteriores prevalecem |
| Mapa mestre v0.4 e arquitetura histórica | Produtos/ofertas/campanhas, entrega por produto, membros, cursos, Watch/live/replay, interação e suporte já previstos | Estados datam de novembro; não representam instalação atual |
| Auditoria do ÉDEN de 12/11 | Membros eram estruturas locais; Watch modelava sessões/agenda/link, sem streaming comprovado | Auditoria anterior, não nova prova runtime |
| Candidata f1f34d5f, ambienteDocks.ts | BUSINESS contém EIXO/TRAMA/VETOR/VÍNCULO/LASTRO/PRUMO | Status ready/planned não homologa integração |
| businessEixo.ts e pulso.types.ts | EIXO usa áreas/projetos/tarefas; Project não expõe produto/oferta/campanha como entidade econômica própria | Inspeção estática, sem nova leitura de dados reais |
| contextRelations.ts | Vínculos locais entre área, projeto, trabalho e bancadas; referências de origem preservadas | Grafo não é catálogo econômico canônico |
| trama.ts | Pauta traz campaign como string | Texto não prova relação com uma campanha transversal |
| emailWorkspace.ts | EngineCampaign tem ID e revisão próprios do autoresponder | Não equivale à campanha comercial multicanal |
| Experimento Business anterior, postgres-schema.sql | Entidades products, campaigns e offers ligadas a business/tenant | Código preservado; disponibilidade atual e integração com candidata não testadas |
| Busca no código de mídia atual | Captura de áudio de conversa/reunião encontrada | Não comprova gravação audiovisual autoral ou transmissão ao vivo no STUDIO |

Conclusão: houve continuidade documental da ontologia, mas sua cobertura no percurso entre bancadas ainda precisa ser demonstrada. Não declarar que tudo se perdeu nem que o Core antigo já está conectado.

## 3. Responsabilidades propostas

| Capacidade | Lugar de trabalho | Responsabilidade |
| --- | --- | --- |
| Negócios, produtos, ofertas, campanhas e planos | BUSINESS, organização contextual no EIXO | EIXO organiza; Lótus integra estratégia; especialistas alimentam suas dimensões |
| Editorial, canais, calendário, distribuição e orgânico | TRAMA no BUSINESS | Briefing para STUDIO com retorno ao mesmo objeto |
| Aquisição paga, públicos, experimentos e atribuição | VETOR no BUSINESS | Métricas por campanha/oferta; resultado financeiro reconciliado com LASTRO |
| CRM, públicos, comunicação, suporte e relacionamento | VÍNCULO no BUSINESS | Jornada antes e depois da compra, sem reduzir a agente a caixa de e-mail |
| Comunidade e interação | VÍNCULO + contexto do produto/comunidade | Vínculo entre pessoas, moderação, participação e acompanhamento; comunidade pode ser gratuita e transversal a produtos |
| Área de membros e entrega | Produto, capacidade de ENTREGA; nome funcional, não novo agente aprovado | Aulas, materiais, acessos, progresso e identidade do produto; VÍNCULO acompanha pessoas |
| Gravação audiovisual e transmissão | STUDIO, RITMO; ECO na camada sonora | Câmera, microfone, tela, cenas, gravação, controle técnico e mídia |
| Live/aula/webinar como evento | Produto/campanha no BUSINESS + sessão de produção no STUDIO | Mesmo evento/ID: inscrição/acesso, produção, interação e replay; não duplicar ao trocar Ambiente |
| Economia | LASTRO | Receita, recebimento, custos, taxas, rateios e margem com fonte |
| Obrigações e condições | PRUMO | Contratos, direitos, renovações e documentação; não recriar livro financeiro |

Áreas de membros não se limitam a cursos. Podem entregar assinatura, materiais, eventos, serviços e comunidade. Uma pessoa pode pertencer a vários produtos; seus direitos de acesso são relações próprias, não campos genéricos do CRM. A visão do membro é uma superfície externa segregada, sem exposição do workspace do criador.

## 4. Contrato mínimo para o próximo corte

Reusar IDs e adaptadores existentes; não escolher novo banco nem migrar Core por inércia.

- Escopo econômico: titular/organização, negócio/atividade, produto/serviço, oferta e campanha opcionais conforme objeto.
- Referência do objeto: fonte, tipo, ID nativo, revisão, proprietário/contexto e estado real/demonstração.
- Projeto/trabalho: vínculo de execução, nunca conversão silenciosa para produto.
- Canal: preservar IDs nativos de pauta, campanha de e-mail, campanha de anúncios e item financeiro, ligados por mapeamento explícito.
- Handoff: origem, objetivo, referências, revisão, destinatário, retorno; troca de chat não muda objeto fixado na bancada.
- Resultado: fonte, período, cobertura, realizado/previsto/atribuído e incertezas. Não somar conversões de plataformas como vendas únicas.
- Identidade: herança negócio/produto/campanha, com versão resolvida por ativo; preservar linguagem autoral.
- Entrega: pessoa, produto/plano, direito de acesso, vigência, origem e estado. Compra, reembolso e expiração devem ser eventos idempotentes.
- Mídia: sessão de produção, fontes/dispositivos, arquivo/revisão/hash e referência ARCA; nenhuma live inicia ao entrar na bancada.
- Desacoplar Presença de captação autoral: política explícita de microfone/áudio para evitar conflito, eco e gravação acidental da voz da assistente.

## 5. Cortes de execução e aceite

| Corte | Resultado utilizável | Aceite verificável |
| --- | --- | --- |
| BIZ-01 · contexto econômico | Um negócio, produto/serviço, oferta e campanha reconhecíveis entre EIXO e bancadas | Abrir/recarregar/trocar bancada conserva IDs e rascunhos; atividade sem campanha continua operável; dados Self não entram por inferência |
| BIZ-02 · circuito financeiro real | Contrato/previsão, recebimento, custo, resultado e obrigação vinculados ao mesmo caso | Fonte de cada número rastreável, transferências não duplicadas; segunda conta localizada ou lacuna precisa registrada; sem inventar piloto ou usar SONAR como cliente real |
| BIZ-03 · campanha multicanal | Mesma campanha relaciona pauta TRAMA, sequência VÍNCULO, mídia VETOR e ativos STUDIO | Distinguir campanha comercial de campanha nativa do motor; revisões retornam ao objeto original; nenhum envio/publicação implícito |
| ENT-01 · entrega/membros | Produto com material/aula, acesso de teste e progresso | Pessoa autorizada acessa o objeto certo; pessoa sem acesso não acessa; revogação preserva histórico e não revela bastidor |
| STU-01 · gravação | Captura de câmera/microfone/tela dentro do STUDIO e retorno ao acervo | Arquivo reproduzível, áudio/vídeo verificados, cancelamento seguro e retomada; Presença sem conflito |
| STU-02 · live/replay | Transmissão de ensaio, interação/moderação e replay vinculado ao produto | Destino privado/autorizado, início/fim explícitos, falha recuperável, replay na ARCA; ensaio não é publicação pública |
| COM-01 · comunidade | Espaço com participantes, interação e moderação, ligado a produto quando pertinente | Permissões e participação testadas, sem confundir grupo de contatos com comunidade operável |

Ordem recomendada: BIZ-01 prepara a leitura comum; BIZ-02 preserva a frente LASTRO já autorizada; BIZ-03 prova circulação. Entrega/membros e captação/live têm critérios próprios e permanecem no mapa, sem condicionar toda a rodada à plataforma completa. Não foi iniciado executor de implementação destes novos cortes.

## 6. Pendências preservadas

Segunda conta informada por Fe ainda não localizada pela rota anterior. Sure/ERPNext usam dados sintéticos nas provas; integração financeira real, relatórios e fiscal brasileiro seguem pendentes. PRUMO precisa de acervo administrativo real e bancada completa. Correção de glifos permanece na candidata; promoção nativa, voz/empacotamento e opacidade do dock não se confundem com esta revisão. Nenhuma frente de outro Ambiente foi pausada.

## 7. Reaproveitamento e fronteiras

STUDIO atende obras autorais sem exigir produto comercial. Captação/mídia/ARCA são compartilháveis; dados, direitos e linguagem ficam no contexto de origem. VÍNCULO também atende relações pessoais, familiares e outras comunidades, sem copiar públicos entre Ambientes. LASTRO reaproveita contratos de conciliação com SELF sem misturar titulares.

## 8. Fontes

- Consolidação: https://app.notion.com/p/4225166d31058185a9c2fc0453e843d8
- PRD: https://app.notion.com/p/4225166d310581df957dcc12993b9bd3
- Arquitetura histórica: https://app.notion.com/p/4155166d310581c18207eed695ad8c3d
- Mapa histórico: https://app.notion.com/p/4155166d310581e1b083d5e51f372abf
- Backlog reconciliado: https://app.notion.com/p/4175166d310581d189b0d17f49bc8ce6
- Workspace: docs/contexto/pulso-business-auditoria-eden-legado-e-plano-motores-v1.md
- Candidata: src/apps/pulso/lib/{ambienteDocks,businessEixo,contextRelations,trama,emailWorkspace}.ts; src/apps/pulso/types/pulso.types.ts
- Experimento histórico: src/postgres-schema.sql no checkout pulso-business-claude-experiment-20261112.

## Recibo e reversão

Somente pesquisa, inspeção estática e documentação. Nenhum código de produto, dock, dado de negócio, serviço, credencial ou app instalado alterado. Não há homologação runtime nova de membros/live. Documento aditivo; qualquer revisão deve preservar este diagnóstico e distinguir proposta de decisão de Fe.
