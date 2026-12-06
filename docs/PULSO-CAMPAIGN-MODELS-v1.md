# Modelos de campanha · Lançamento Pago e Meteórico · v1

01/12/2026. Primeiro corte de planejamento, autorizado pelo “bora seguir” de Fe e pela indicação das referências Notion/Obsidian. Código na candidata, ainda sem montagem na bancada, persistência remota ou conexão com motores. Não é campanha ativa.

## Fontes e cobertura

Consulta Notion: Lançamento Pago/Express, seis páginas Semana 1–6 (as semanas 1–5 são principalmente contêineres), Planejamento Geral, Script da imersão, Script da live de largada, Automação de compra aprovada; central Meteórico da Sara, Estratégia, Oferta e schema Disparos e Conteúdos.

Leitura Obsidian em bastidor no iMac: quatro notas completas (Liz, Renata, duas Célia). O template genérico de página de vendas não pôde ser lido: OSError 11, Resource deadlock avoided, na cópia iCloud. Nenhuma afirmação depende de seu conteúdo. Não houve leitura integral do vault ou de todas as bases-filhas do Express. Notion omite botões como unknown; nenhum botão foi executado e o conteúdo textual citado foi retornado.

| Referência | Endereço ou caminho relativo no vault fe | Evidência/uso |
| --- | --- | --- |
| Express | https://app.notion.com/p/21a5166d310580ddb520f53df6dc418f | Método de lançamento pago; fonte de estudo, sem copiar biblioteca proprietária |
| Planejamento Geral | https://app.notion.com/p/21a5166d3105811898f0dd54653caee2 | Imersão e upsell, datas e condições distintas |
| Script da imersão | https://app.notion.com/p/21a5166d31058159a4c9ebef30935c9c | Duração variável; conteúdo, pitch e dúvidas |
| Live de largada | https://app.notion.com/p/21a5166d3105817cae65c2f79f1b8c2f | Evento de venda do ingresso distinto da imersão; referência menciona sem replay, não promover a regra universal |
| Compra aprovada | https://app.notion.com/p/21a5166d3105819d8102d0d7ee83ef7f | Acesso, boas-vindas e suporte como parte da jornada |
| Semana 6 | https://app.notion.com/p/21a5166d310581c09643f70d30783979 | Produção/transmissão, oferta, suporte e área de membros |
| Meteórico Sara | https://app.notion.com/p/3ae5166d310581c8ace1e228ce373def | Central com checklist separado da cadência |
| Estratégia Sara | https://app.notion.com/p/3ae5166d3105816398a0f24999077af2 | Convites, revelação, venda; janela histórica de 12h |
| Oferta Sara | https://app.notion.com/p/3ae5166d31058163bbead7471a1bb275 | Combo, condições por público; entrega/preço/ancoragem ainda com pendências históricas |
| Disparos Sara | collection://a291ff93-8a9e-4193-92c9-e6b545489fe4 | Fase, canal, objetivo, data, responsável, estado, copy, criativo e destino |
| Liz | LIZ/LP - HERA - AGOSTO/PÁGINAS/Blueprint · Página de Lançamento Pago (Workshop 3 Dias).md | 8363 caracteres; SHA256 de4b56b56377082e987a1a19d7fd220543e4c7a2450ed5a0142f39a9ba9a7440 |
| Renata | MODÚ LANÇAMENTOS/RENATA/LP RENATA/LANÇAMENTO PAGO.md | 2157 caracteres; SHA256 8e833c69c50cf838f1c38874dc976a88935f0cc0ab0ec69953a02962ea7c73f4 |
| Célia · copies | MODÚ LANÇAMENTOS/CÉLIA - KATY ATELIÊ/METEÓRICO/COPYS METEÓRICO.md | 2110 caracteres; SHA256 fb19bc9f411d13c595aed6ffd49c47204bd8f259a1a66a4309a6ed5c5e13b13b |
| Célia · pré-funil | MODÚ LANÇAMENTOS/CÉLIA - KATY ATELIÊ/METEÓRICO/FASE 1 - PRÉ-FUNIL/📅 FASE 1 — PRÉ-FUNIL (27-08 QUA → 02-09 TER).md | 2363 caracteres; SHA256 f890a3f6f8fded38423b318e7abc011472f9cdcb417b659bbc253aec304f42fb |

Caminhos apresentados em Unicode normalizado; arquivos originais do macOS usam acentos decompostos. Fontes de clientes ficam neste registro privado, não no catálogo distribuível. Histórico não comprova execução, faturamento ou condições ainda válidas.

## Achados que alteram a implementação

1. Lançamento pago significa experiência/imersão com ingresso. Tráfego pago é uma dimensão independente. O experimento histórico experience.mjs chama paid_2_day de lançamento pago, mas o representa como anúncio → VSL → checkout direto. Não reutilizar esse alias como interpretação universal; código e IDs históricos foram preservados.
2. O ciclo tem ingresso e produto principal, com ofertas/receitas/acessos distintos. Uma campanha pode relacionar vários produtos/ofertas por papel. Um único productId obrigatório não expressa todo o percurso.
3. Produto final pode ser combo; composição e elegibilidade de oferta precisam de vínculos explícitos. Preço geral/alunas não implica duplicar a pessoa ou o produto.
4. Meteórico não tem duração universal. Sara usava janela de 12h e revelação parcial; Célia tinha pré-funil multicanal e regras próprias. Não copiar datas, horários, escassez, grupos ou preços.
5. Etapa/fase, canal, público e função do conteúdo são eixos independentes. Checklist de produção não equivale a programação de disparo.
6. Gravação, transmissão, material e acesso aparecem dentro dos casos de campanha. São dependências de entrega com contrato próprio, não enfeites futuros.
7. Replay é decisão por campanha, não resultado automático de gravar. Duração da imersão varia.
8. Custos de produção e especialistas, encontrados na Renata, entram na leitura econômica junto da aquisição; a hipótese de custo da nota não vira despesa paga.
9. Benefícios, resultados, escassez e preços da copy histórica não se tornam fatos validados nem defaults do modelo.

## Dois modelos normalizados

### Lançamento Pago

Preparação → Antecipação → Venda de ingressos → Experiência → Oferta principal → Entrega e resultado.

15 atividades-modelo. Duas referências econômicas opcionais enquanto rascunho, obrigatórias para definir o circuito: entry e main. Datas, verba, canais, públicos, responsáveis humanos e replay ficam sem valor presumido. Produção, comunicação, acesso e apuração são entregas explícitas.

### Meteórico

Preparação → Convites → Revelação → Vendas → Fechamento → Entrega e resultado.

12 atividades-modelo. Oferta principal vinculada ao produto/composição real. Cadência de convites, nível de revelação, segmentação, janela e bônus são parâmetros, não cópias dos casos. Lives não são obrigatórias para todo meteórico.

## Contrato implementado

src/apps/pulso/lib/campaignModels.ts:
- campaignModelCatalog e campaignModel retornam snapshots independentes;
- createCampaignPlan exige titular, negócio, ID e nome explícitos;
- referências incluem fonte, produto, oferta e revisão; são validadas contra titular/negócio declarados;
- nenhuma inferência por primeiro produto, nome, conta bancária ou contexto de outra sessão;
- ingresso e oferta principal não podem compartilhar a mesma referência de oferta;
- fases/atividades têm IDs determinísticos por titular/negócio/campanha;
- modelo e versão ficam fixados no rascunho;
- estado draft, execution not-dispatched; sem chamadas a rede, banco, agenda, publicação, matrícula ou dinheiro;
- nenhuma condição histórica de cliente é embarcada no módulo;
- validação de referências é consistência local, NÃO autenticação ou comprovação de existência no provedor.

A função pura não persiste campanhas nem implementa idempotência de gravação remota. IDs determinísticos auxiliam futura materialização, mas o adaptador ainda precisa de chave de pedido, revisão e conferência da fonte. Os ofícios sugeridos não constituem atribuição humana nem delegação iniciada.

## Prova

Oito testes de domínio em scripts/test-campaign-models.cjs: dois papéis econômicos; meteórico parametrizado; fronteiras de referência; ofertas distintas; IDs estáveis/isolados; snapshots independentes; ausência de dados históricos/efeitos; rejeição de modelo desconhecido.

TypeScript isolado e ESLint do módulo passaram. Nenhuma dependência instalada. Build completo e interface não testados porque o módulo não está montado na UI.

## Próximo corte definido

Montar a biblioteca de modelos e instância de campanha no EIXO da candidata, sobre persistência canônica por conta/contexto. Manter negócio/produto/oferta e vínculos nativos de TRAMA/VÍNCULO/VETOR/LASTRO. Usar os modelos neutros como demonstração; fontes Sara/Liz/Renata/Célia não autorizam criar campanhas de cliente ou copiar seus ativos para catálogo público.

A próxima integração precisa provar criar → editar → recarregar → alternar bancada, mesma identidade/revisão e nenhum despacho implícito. Segunda conta e circuito LASTRO permanecem na fila; não foram executados nem abandonados neste recorte.

## ROLLBACK

Mudanças aditivas: módulo e teste novos, sem imports no runtime, migrations, serviços ou alteração do experimento legado. Para não adotar o corte, basta não integrar esses arquivos. Nenhum rollback de dados é necessário. Modificações financeiras preexistentes foram preservadas. Documentação e Notion são adendos com histórico; registrar supersessão em vez de apagar antecedentes.


## Corte de bancada e inteligência de preparação · 01/12/2026

Mandato: seguir para ganhar a inteligência dos exemplos estudados. EIXO passa a montar CAMPANHAS na candidata privada, usando a mesma ProductionBench (acervo à esquerda, plano ao centro, leitura/atividade à direita), sem alterar LIVE ou substituir o motor de tarefas.

- campaignPlanning.ts: definições de ingresso/principal separadas (produto, condição, fonte de receita, critério de custos e acesso); diagnóstico determinístico das lacunas; contagem de atividades preparadas exige responsável, data e evidência. Não é apuração financeira, validação de copy ou prova de execução.
- campaign-engine.cjs: fonte PULSO de planejamento em SQLite privado independente, acessível pela API EIXO autenticada. Não copia OpenTodo nem campanhas de fornecedores. Titular vem do token verificado; contexto é obrigatório. Negócio é referência explícita informada, ainda não resolve catálogo econômico externo. Caminho padrão privado: /root/.openclaw/private/pulso-campaigns/planning.sqlite. Backup da fonte deve incluir WAL ou usar SQLite backup.
- campaignCreate / campaignRead / campaignSave: mesma fonte para agente e interface, chave de pedido persistida antes da confirmação, idempotência transacional e revisão otimista. Salvar novamente após resposta perdida devolve o mesmo recibo; outra edição com revisão antiga é recusada. Nenhum provider é chamado.
- Edição não salva: cache por titular/contexto/aba; hidrata antes de escrever; troca de vista preserva o componente e a seleção. Erro de armazenamento impede sair. Conflito preserva rascunho e permite consultar biblioteca atual sem sobrescrevê-lo; retomar versão consultada é ação explícita. Conta alterada recusa o envio.
- Os exemplos são instâncias com demo=true, não seed refeito em cada visita. Biblioteca de modelos não contém dados de clientes. Os dois modelos usam a mesma persistência e editor.
- Ponte à conversa leva ID/contexto/negócio/revisão e aviso de edição local. Ainda não materializa atividades no OpenTodo, nem abre objetos de TRAMA/VÍNCULO/VETOR/LASTRO; isso exige vínculo explícito e recibo nativo posterior.

Limites: campos econômicos são briefing, sem totais ou classificação financeira; planos de acesso não matriculam; marcar preparada não dispara; datas não agendam. Referências de negócio/oferta ainda não estão verificadas em fontes externas. O estado do plano continua draft/not-dispatched.

Provas desta rodada e identificação de demo ficam em /root/proofs/pulso-campaigns-20261201. Rollback de arquivos alterados e backups em /root/.openclaw/workspace/artifacts/campaign-workbench-20261201/ROLLBACK.md. Arquivos financeiros preexistentes não pertencem a este corte. Apps instalados e site oficial não são promovidos.

### Validação do corte

14 testes passaram (8 modelos + 6 persistência/diagnóstico/autenticação). ESLint dos três módulos TypeScript alterados sem erro/aviso; check:agent-glyphs passou. TypeScript global mantém os 49 diagnósticos de base, nenhum nos arquivos da campanha. Não houve build completo nem pacote nativo.

Navegador Chromium isolado autenticado no Live real: instância demo criada pela UI; oferta e atividade salvas; leitura 1/15 preparada; troca CAMPANHAS→TAREFAS→CAMPANHAS e reload preservam edição não salva/seleção; painel de ferramentas móvel 390px acessível sem overflow do documento; zero pageerrors. Capturas desktop/móvel inspecionadas. Persistência privada efetiva, não API simulada. Conflitos entre revisões e recusa de outros titulares/contextos provados nos testes de backend, não em duas abas reais. Prova técnica não é aceite de Fe nem Safari físico.

Demo única: 268704e6-3fb8-4504-bdba-39f4f0bcb981, contexto pulso_business, referência demo-campanhas. Reutilizada nas tentativas; ao final, textos técnicos do ensaio normalizados pela rota campaign-client na mesma fonte. Sem apagar registros. UI usa revisão otimista para recusar eventual edição antiga.

CLI de operação: `node scripts/campaign-client.cjs`, JSON em stdin, mesmas ações e contexto da API; resolve a identidade Fe pela credencial de serviço já existente, sem imprimir segredo. Canária leu a mesma demo criada na UI e salvou apenas sua apresentação fictícia. A sessão de voz recebe metadados da campanha selecionada e deixa de herdar a seleção de tarefa quando CAMPANHAS está ativa.

### Transporte da candidata privada

A primeira conferência pela origem srv encontrou HTML de autenticação no lugar de JSON: workbenchTransport usava credentials:omit até nas chamadas de mesma origem. Correção compartilhada: credentials:same-origin preserva o cookie do portal somente na mesma origem; token Firebase continua obrigatório; cookies não acompanham chamadas cross-origin. Duas provas de contrato adicionais passaram (total 16). O site oficial não recebeu essa alteração. A conferência visual da rota srv é registrada separadamente em srv-result.json quando concluída.

Conferência final da origem protegida: srv-result.json confirmou Live autenticado e a mesma demo renderizada em https://srv1499601.tailb70e29.ts.net:44989, sem pageerrors no ensaio final. Correção de transporte em a806b3e2; bancada em b8453a35. API sem autenticação retornou 401. O runner ainda anuncia a revisão de início 136a88ad no endpoint __pulso_preview, pois é hot reload; isso não identifica sozinho o código atual. Fontes Git e capturas são a prova deste corte. Houve recargas e falhas transitórias de manifest JSON do Next dev durante tentativas anteriores; ensaio final passou, sem declarar estabilidade de release nem aceite físico. Nenhum build de produção executado.

