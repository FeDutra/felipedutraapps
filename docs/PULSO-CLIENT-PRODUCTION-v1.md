# Perfis e produção real · 07/12/2026

## Corte

Sara, Ju e Bruno são perfis independentes no piloto titular Fe. Não são contas de login de terceiros. Cada perfil conserva sessões/áreas, documentação do negócio, revisões e catálogo de modelos próprios. Ju usa a Central Ju Menz. Bruno usa exclusivamente a Central do workspace BRUNO ARACATY, verificada pelo wrapper `notion_bruno.py --check`.

Bootstrap cria apenas o que estiver ausente; não transforma nem copia históricos antigos. Fontes são referências, não cópias da memória pessoal. Dados novos permanecem explicitamente pendentes. CRM Bruno identificado no negócio: workspace `fc85f7c4-bfcd-473b-88d1-7d623ba44610`; conexão ainda não provada neste consumidor. Nunca cair em Felipe/GUAYI.

## Onboarding

NEGÓCIO oferece preenchimento guiado pelos campos existentes, uma pergunta por etapa, salvar/continuar, pular e retomar. Respostas persistem no mesmo DNA, com revisão e histórico. “Continuar com a Lótus” prepara pedido na conversa do negócio para envio deliberado; roteiro de formulário não é resposta gerada por IA. Aprovação do bloco não confirma automaticamente fatos importados.

## Conta e modelo

A associação é explícita, por conta/provedor/modelos já presentes no catálogo canônico. Nenhum cliente herda conta Fe. API `modelAccounts` lê opções; `saveModelBindings` valida contra o catálogo na mesma transação, confere revisão e publica o catálogo filtrado do perfil. Credenciais não entram no perfil. Isto configura uso de conta existente; não cria conta nem faz OAuth.

## Pedido → documento → aprovação → próximo destino

1. Identificar perfil, titular, contexto, projeto/pasta e finalidade. Se falta uma definição indispensável, perguntar apenas por ela; o restante pode ser rascunho.
2. A agente VERBO consulta a ARCA pelo consumidor oficial antes de escrever. Copy/e-mail solicitado vira documento na pasta do projeto, não somente prosa no chat.
3. Salvar por `saveDocument`, com ID estável, `requestId` idempotente, `expectedStamp` do acervo e `expectedRevision` do documento. Para criar, revisão é `null`. Nunca sobrescrever conflito; consultar e reconciliar.
4. Ler novamente e comprovar pasta, documento, revisão e conteúdo. Estado inicial é `draft`; salvar não aprova nem envia.
5. Devolver o objeto exato usando o contrato que o cliente realmente suporta (MESA e bancada). Preservar contexto e revisão. Se consumidor não resolver abertura exata, declarar a lacuna, não inventar URL/tag.
6. Pedir aprovação editorial. Após aprovação, indicar destino da mesma revisão: e-mail/campanha, anúncio, página ou outra peça. Solicitar marca/assets/links e registrar pendências no negócio/projeto. Produzir a próxima peça dentro do mandato, sem inferir autorização para envio/publicação/verba.

### Consumidor da agente

No checkout oficial da release, executar `node scripts/verbo-documents-client.cjs` com JSON por stdin. Esse consumidor usa a mesma transação e o mesmo registro ARCA lido por `connectVerboArca`, sem store paralelo. O agente deve conhecer o titular canônico; jamais usar dados de request externo como credencial.

Leitura:

```json
{"action":"read","owner":"UID_CANONICO","profileId":"sara","contextId":"client_sara_business"}
```

Escrita:

```json
{"action":"saveDocument","owner":"UID_CANONICO","profileId":"sara","contextId":"client_sara_business","requestId":"PEDIDO_ESTAVEL","documentId":"DOCUMENTO_ESTAVEL","folderId":"PROJETO_ESTAVEL","folderName":"nome do projeto","title":"título da copy","text":"conteúdo","brief":"briefing e fontes","expectedStamp":"STAMP_LIDO","expectedRevision":null}
```

Também disponível em POST `/api/pulso/verbo-documents`, com Firebase bearer e perfil/contexto validados. HTTP deriva titular da sessão, não do corpo. O CLI é interno, privilegiado, não um endpoint público. O editor acompanha alterações remotas e recusa substituir edição local concorrente. Atualizações automáticas de documentos multisseção são recusadas neste corte para preservar o original; a agente deve abrir o editor/fluxo por seção.

## Provas e limites

22 testes focais: bootstrap/revisões/isolamento dos perfis, DNA e fontes, binding conta-modelo e escrita VERBO com readback, idempotência e conflito. Prova real de persistência no contexto técnico `sistema_relatorios-tecnicos`, pasta `pulso-validacao-tecnica`, documento `verbo-persistence-proof-20261207`; nenhum texto fictício inserido em clientes. Recibo no workspace `artifacts/pulso-client-round-20261207/verbo-readback.json`.

Typecheck amplo tem dívida anterior em Atelie/LivePage/next.config, discriminada pela integração. Sem prova visual de cliente neste subcorte; publicação e validação integrada pertencem à release principal. Nenhum convite, e-mail ou publicação de conteúdo cliente.
