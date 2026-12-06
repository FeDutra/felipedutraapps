# LASTRO · motores e contrato comum v1

01/12/2026. Preparação em branch isolada; não publicada e não instalada nos Macs. Não substitui a leitura financeira em uso.

## Estrutura

Uma bancada LASTRO, contextos explícitos SELF/BUSINESS, motores substituíveis. O motor pessoal é Sure; o empresarial, ERPNext. Não copiar as interfaces nem impor plano de contas empresarial ao usuário pessoal. Identidade, seleção, conexões e apresentação permanecem PULSO; regras contábeis e de relatório pertencem ao motor.

A rota anterior `/api/pulso/lastro/snapshot` continua consultando `pulsoFinanceRead` (Pluggy/Notion), com o mesmo contrato de identidade e projeção. Novas rotas são opt-in:

- `POST /api/pulso/lastro/engines/connections`: bindings autorizados e capacidades, sem URL privada, caminho ou segredo.
- `POST /api/pulso/lastro/engines/snapshot`: `{ "bindingId": "...", "period": { "start": "2026-12-01", "end": "2026-12-31" } }`.

As duas verificam token Firebase e revogação. A configuração do servidor decide quais UIDs podem consultar cada binding. O cliente não escolhe empresa ERPNext, fornecedor, URL, titular ou credencial. Binding não autorizado responde 404. Sessão inválida responde 401. Falha de fornecedor não devolve seu corpo nem seus detalhes de autenticação.

## Fonte e titularidade

Cada binding declara `id`, `ownerId`, `entityId`, `scope` (`self` ou `business`), `provider`, `allowedUids`, `baseUrl`, `credentialFile`; ERPNext também declara `company`. A chave Sure deve pertencer à família explicitamente destinada ao binding. Não reutilizar chave de outra família. ERPNext filtra Company em toda página e verifica Company em cada linha retornada. Não classificar titularidade pelo nome de uma conta.

IDs PULSO são estáveis, derivados de titular + entidade + escopo + binding + tipo + ID externo. IDs dos fornecedores ficam em `providerBinding`. Igualdade de texto/valor/data não é identidade de lançamento. Trocar fornecedor demanda migração e reconciliação explícitas; nenhuma foi implementada nesta rodada.

A configuração privada é JSON versão 1 com array `bindings`, apontada pela variável server-side `PULSO_FINANCE_ENGINES_CONFIG`. Arquivo e credenciais precisam ser restritos (0600). Sure usa arquivo JSON com `apiKey`; ERPNext, `apiKey` e `apiSecret`. Nenhum desses valores vai para cliente, build, repositório ou retorno de API. URLs aceitam HTTPS ou HTTP exclusivamente em loopback. Redirecionamentos não são seguidos.

## Contrato de leitura

Snapshot comum inclui binding público, período, geração, estado, cobertura, contas, transações, partidas de razão e relatórios. Não confundir com o `FinanceSnapshot` legado: o adaptador não inventa valores para satisfazer campos obrigatórios antigos.

| Motor | Leitura implementada | Limite explícito |
| --- | --- | --- |
| Sure | Contas paginadas; transações com valores nativos em unidades menores, moeda, exclusão, split e transferência; totais nativos de `cash_flow` | Conta não é criada pela API de leitura. Relatório indisponível torna a cobertura parcial. Sem soma própria que ignore transferências/splits. |
| ERPNext | Plano de contas da Company; GL Entry paginado por período, com débitos/créditos na moeda da conta, centro de custo, projeto e documento | Partidas de razão não viram movimentos bancários. Saldo não consultado é `null`; DRE/balanço/fluxo nativos ainda não integrados. Fiscal brasileiro não validado. |

Leitura de contas/transações não comprova conciliação, categorização aprovada ou fechamento contábil. Não somar moedas diferentes. Paginação possui limite de 10 mil linhas por recurso; truncamento informa cobertura parcial. O período é explícito e limitado a 366 dias por consulta. Essas são janelas de transporte, não limites de histórico do produto.

## Conexões e produto para clientes

A conexão bancária é camada separada do motor. Pluggy existente permanece intacto; trocar Sure/ERPNext não autoriza renovar consentimento, sincronizar, reclassificar ou copiar movimentos. Cada contratante precisa de vínculo titular/entidade/conta, consentimento no provedor oficial, estado de validade/revogação e chave externa de origem. O endpoint novo informa honestamente `newConsent: not_implemented_here`; não oferece um botão sem operação real.

A base atual não é onboarding comercial multiusuário homologado. O servidor oficial ainda tem restrição de proprietário acima dos handlers. A configuração de grants por UID prepara isolamento do adaptador; não substitui a implementação do cadastro, contratos de acesso, consentimento Pluggy e teste entre dois clientes reais.

## Prova e reversão

`node --test scripts/finance-engines/index.test.cjs` verifica 17 casos com respostas de teste: isolamento de UID/entidade/empresa, URLs, datas, paginação, sinal e precisão monetária, separação GL/banco, report nativo, erros de autenticação, contrato HTTP e não exposição de segredos. Estes testes não são prova do serviço instalado.

`node scripts/finance-engines/probe.cjs /caminho/privado/config.json 2026-12-01 2026-12-31` consulta APIs reais e retorna somente contagens/estado. Resultado do laboratório deve ser registrado separadamente antes de afirmar integração. Nenhuma escrita financeira faz parte do adaptador: não há importação, pagamento, alteração fiscal ou sincronização bancária automática.

Rollback em `scripts/finance-engines/ROLLBACK.md`. Código anterior do proxy preservado. Frontend candidato alterado em LastroWorkspace/LastroEngineWorkspace, mesma ProductionBench. Nenhuma publicação ou alteração de dado real. Credenciais técnicas locais do laboratório criadas separadamente, sem valores no cliente.

## Fontes

- https://github.com/we-promise/sure/blob/v2026.11.30/docs/api/openapi.yaml
- https://github.com/we-promise/sure/blob/v2026.11.30/app/views/api/v1/transactions/_transaction.json.jbuilder
- https://github.com/we-promise/sure/blob/v2026.11.30/docs/clients.md
- https://docs.frappe.io/framework/user/en/api/rest
- https://docs.frappe.io/erpnext/user/manual/en/accounting-reports


## Provas do corte · 01/12/2026

- Motores instalados e APIs reais: Sure 1 conta/2 transações, resumo mensal nativo receita1000/despesa300/líquido700; ERPNext72contas/5partidas, custo300 rateado180/120 por Cost Center Allocation nativo. Somente dados sintéticos. Ambos bloqueiam escrita com o usuário/chave de leitura.
- A primeira consulta de Sankey no Sure revelou compensação de receita/despesa sem categoria. Corrigido para resumo mensal nativo; período efetivo/as_of preservado e teste de1000/300/700 incluído. Saldo de conta Sure é atual, não fechamento do mês. Contas desativadas são consultadas para não perder histórico.
- ERPNext permite conta sem moeda própria: buscar Company.default_currency explicitamente, validar empresa e não supor BRL. Usuário piloto tem Auditor + papel somente leitura de Company, restrito à Company sintética. Primeira geração de segredo no site novo causou divergência de cache da encryption key; resolvido no laboratório com clear-cache, reinício somente backend do laboratório e reemissão da chave sintética, sem alterar credenciais ou serviços de produção.
- Snapshot: orçamento total30s/8MB, cancelamento, resposta individual4MB. Decimais ERP lidos do texto JSON original para não perder centavos antes de BigInt; requires JSON.parse reviver source (Node atual do Gateway), falha explícita em runtime incompatível.
- 17 testes de contrato aprovados. Navegador componente real + handler real + APIs de laboratório, autenticação local simulada:10 verificações, resultado bruto1000/300/líquido700, valores ocultos, troca UID limpa dados, Business sem fonte familiar,72contas/5partidas, saldo desconhecido não zero,320/390/430px e ação de preparar conversa sem envio. Zero exceções. CSS base compilado anterior reutilizado no ensaio: não é build completo nem autenticação de produção homologada.
- TypeScript do projeto conserva diagnósticos gerais; nenhum em LastroWorkspace/LastroEngineWorkspace/assistantIdentity/ambienteDocks. Não declarar build limpo. Lint dos arquivos alterados executado separadamente.

Provas privadas: /root/proofs/pulso-lastro-prumo-20261201. Laboratório: /root/pulso-labs/lastro-finance-20261201. Fonte candidata não publicada. Interface nativa/hosting em uso intocados.

## Trabalho restante

Relatórios nativos de DRE/balanço/fluxo ERPNext, conciliação/importação idempotente de banco no novo motor, fiscal brasileiro, isolamento entre dois contratantes reais e novo consentimento Pluggy ainda precisam de implementação/validação. A projeção Pluggy/Notion vigente permanece fonte em uso até corte explícito. A bancada administrativa PRUMO não foi construída; apenas identidade/dock planejado e runtime real.

## Handoff aceito para o próximo build · 03/12/2026

Lótus vinculou ao próximo corte ativo desta candidata o contrato transversal `docs/contexto/PULSO-LASTRO-MOTORES-v1.md`, no workspace principal. O corte deve cobrar:

1. persistência do escopo SELF ou BUSINESS após recarga;
2. SELF/Sure e BUSINESS/ERPNext identificados com estado operacional verdadeiro;
3. dados de laboratório separados de dados importados e fatos reconciliados;
4. troca de escopo sem duplicação, alteração ou reclassificação de movimentos;
5. fonte e motor declarados em cada rotina;
6. reabertura do mesmo objeto financeiro sem cópia paralela;
7. mesma titularidade e estado em desktop e móvel;
8. testes e prova de uso de persistência, segregação e não duplicação.

O acompanhamento volta ao PRD PULSO `4225166d310581df957dcc12993b9bd3`, à Consolidação PULSO `4225166d31058185a9c2fc0453e843d8`, ao LASTRO e à Lótus. Este aceite não autoriza migração financeira, nova conexão bancária, escrita nos motores, operação fiscal, pagamento ou movimentação de dinheiro.

