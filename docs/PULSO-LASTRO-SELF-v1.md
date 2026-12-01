# LASTRO Self · v1 · 30/11/2026

Integra o Finance Copilot de 23/11 à casca da candidata existente, em Self → LASTRO. Reusa projeção privada `pulsoFinanceRead`, autenticação Firebase do proprietário e dados operacionais Notion. Não reinstala Sure nem afirma Sure operacional. Origem do componente: worktree pulso-finance-copilot-20261123.

Vistas: visão geral, transações, fluxo, contas, categorias/orçamento, a pagar/receber, metas, patrimônio/dívidas, conexões. `ProductionBench`/`BenchTopMenu`/`MiniappHeader`, identidade financeira canônica, laterais persistentes, temas por pigmento, privacidade inicial, filtro preservado entre vistas. Detalhe do movimento na ferramenta direita.

Conexões: Fe/Pluggy existente, Notion existente; Nati/Inter PF e PJ e Nubank pessoal/cartão permanecem sem posição atual comprovada. A ação prepara o contexto no LIVE, não finge abrir consentimento ou concluir conexão. Autorização bancária da titular e vínculo verificado são necessários antes de ampliar coleta. Conta PJ não é automaticamente doméstica. Saldo observado não é caixa livre nem total familiar. Sem escrita de lançamentos, ativação de rotinas, reset de conexão, alteração de segredos ou pagamento.

Adaptador só aceita POST com Bearer para caminho exato. Encaminha identidade ao endpoint de leitura privado existente, que verifica revogação e propriedade. Sem coleção financeira nova e sem bearer/grant público. Fonte indisponível preserva leitura anterior com alerta; troca de identidade apaga tela anterior. Business/Home continuam em preparação, sem transportar dados Self.

Validação: 2 testes do adaptador; 13 verificações no navegador com dados reais, nove vistas, laterais, filtros, privacidade e largura390. Sem pageerror. TypeScript global tem diagnósticos anteriores, nenhum de finance/Lastro. Não atualiza app Tauri. Referências canônicas: Notion 4285166d3105813e91a0e5a83825e4db e consolidação4225166d31058185a9c2fc0453e843d8.

Skill operacional: pulso-miniapp-workflows; conciliação: financial-reconciliation-operations.

## Recibo da candidata
Publicado apenas na candidata privada existente, origem44989 e portas3115/33115 preservadas. Código402bb50d. Build webpack concluído;13verificações passaram também no endereço original. Capturas reais do navegador autenticado revisadas em marfim desktop/móvel, nenhuma exceção. Sem validação física nos Macs nesta rodada. Diagram Design global2.6.181 disponível aos15agentes; canária offline em docs/lastro-fontes.html. A skill não é editor de arraste do EIXO.


## v1.1 · atualização · 01/12/2026

Causa verificada: rotina diária coletou às 11h45, antes da renovação MeuPluggy às 11h50. O saldo observado no provedor já era novo, mas a projeção privada permaneceu anterior. Releitura e recomposição verificadas no armazenamento privado. Saldo e movimentos usam Pluggy, não saldos históricos do Notion.

Nova checagem determinística b61beac4-9c0e-4263-811c-b529764e4d54: isolada, silenciosa, sem modelo, intervalo de 15 minutos. Consulta GET do Item; recompõe quando lastUpdatedAt muda, ao virar o mês ou após uma hora para renovar planejamento Notion. Nunca chama update de Item nem sincronização bancária forçada. A rotina diária anterior não foi alterada: sua gestão não está visível no escopo desta sessão.

Bancada da candidata relê a projeção privada a cada minuto enquanto a página está visível e ao voltar para ela. Valores continuam ocultos por padrão; nenhuma operação bancária, nova conexão ou classificação financeira automática. Dados cadastrais Notion seguem explicitamente sujeitos a revisão e não comprovam recebimento. Transações são do mês corrente: crédito de novembro não compõe entradas de dezembro, mas afeta o saldo observado.

Backup e recibos: workspace artifacts/lastro-refresh-20261201. Rollback UI pelo backup; para retirar checagem, desativar somente o novo job. Não houve promoção Tauri nem validação física nos Macs.

Prova final: candidata autenticada com posição atual renderizada; eventos visibility e intervalo60s refizeram leitura e privacidade preservada.4checks browser sem erro;7testes watcher e2adaptador passaram. Recibo artifacts/lastro-refresh-20261201/receipt.json. Nenhuma promoção de app instalado.
