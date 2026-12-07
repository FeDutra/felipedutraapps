# Uso real e release integrada · 07/12/2026

Fonte inicial publicada: 5d4fb656, web0.1.7. Escopo atual: perfil MENA e fontes reais dos perfis; chat móvel; UX comum das onze bancadas; desempenho; promoção web e Tauri após validação. Não altera Core, contratos financeiros, credenciais ou envio/publicação de materiais dos clientes.

## Perfil MENA

Perfil isolado `mena`, contextos `client_mena_*`; projeto EIXO existente070fb567-5318-8e3f-a03e-bb2168cd9dfe. Mantém referências às conversas antigas sem migrar ou duplicar suas mensagens. Não herda contas de Fe por inferência. Material de origem importado deve manter versão/proveniência e estado rascunho até revisão.

## Desempenho da entrada

O bootstrap de perfis fazia uma transação sequencial por perfil em toda requisição. Agora sua preparação é coalescida por instância do serviço e retém somente sucesso, com retry após falha. Dados editáveis, conta/modelo, seleção e revisões continuam lidos da fonte; nenhum cache de autorização ou de conteúdo foi adicionado.

## Reversão

Fonte prévia permanece intacta em feat/client-round-20261207. Reverter somente commits desta rodada para rollback de código. Dados importados usam IDs determinísticos e recibos; nunca apagar ou restaurar acervos inteiros sobre edições posteriores. Perfil novo fica separado; preservar quaisquer alterações humanas após sua criação. Reversão de publicação/apps terá recibo por destino e cópia assinada anterior antes da troca.

## Provas

Evidências privadas fora do repositório público: artifacts/pulso-work-ready-20261207. Testes de isolamento, revisão, importação idempotente e bootstrap concorrente. Matriz de UX, medidas e recibos de release serão acrescentados após execução, sem tratar planejamento como conclusão.

## Fontes e acervo reais
`client-profiles` ganhou `appendSources` titular-autenticado, revisão obrigatória, adição sem remover/rebatizar fontes existentes, snapshot anterior e deduplicação. Não associa conta nem habilita conector por catálogo. Conteúdo vai pelo motor `verbo-documents`, com requestId, expectedStamp, revisão e provenance. DNA usa `imported` e mantém `informed/confirmed` existentes. Fontes e acervo de Bruno só podem vir de seu workspace canônico. 24 testes de isolamento/revisões/modelos/DNA/VERBO passaram antes da integração frontend.

## Acervo real por contexto
- Catálogo com `contextItems` explícito: MENA 8 fontes, Bruno 6, Ju 1; Sara sem fonte visual presumida. Contextos legados preservados; nenhum cliente herda catálogo pessoal.
- Mesma filtragem no índice, autorização de arquivos por grant e abertura do fonte Open Design; arquivo de outro contexto recusado. 357 arquivos conferidos por hash sem divergência em relação ao catálogo anterior.
- Fontes Open Design já existentes, sem republicar nem mudar matéria autoral. Fontes históricas MENA identificadas como importadas em 25/11/2026; não sobrescrevem SURA V2/Livva v34 publicados depois.
- Catálogo preparado em `artifacts/pulso-work-ready-20261207/studio-catalog.json`; promoção pelo ambiente do runtime. Rollback: devolver caminho anterior do catálogo com drop-in anterior do serviço.
- VERBO: oito documentos reais nos quatro perfis, importação idempotente, estado rascunho e origem preservados; Ju é cópia de trabalho explicitamente independente do contexto legado.

## Chat móvel e entrega exata
- FORJA `4b9745ed`: visualViewport real (altura e offset), instrumentos comuns por portal, acervo recolhível sem desmontar edição, carregamento sob demanda dos editores e memorização da lista de pedidos.
- Prova emulada com layout 844 e área visível 500: compositor tocável em 320/390/430 px, sem erro de página. Não equivale a aceite físico no Safari.
- Entrega VERBO por `client`, `context`, `ambiente`, `verbo-project`: `mesa=1` abre o editor contextual existente com salvar no mesmo objeto; sem `mesa=1` abre a bancada no documento. Valida contexto, existência e continuidade antes de abrir.
- Verificação integrada revelou LASTRO ausente no roteamento do dock (ready não entrava no estado de bancada); corrigido no seletor compartilhado. A rodada de builds anterior foi cancelada antes de promoção para incluir esta correção.
- `tsc --noEmit` global mantém erros preexistentes fora dos trechos alterados (Ateliê, testes legados, Notion SDK e tipos do orquestrador); não declarar typecheck global verde. Build de produção e gates específicos continuam obrigatórios.
- Gate integrado capturou `NEXT_PUBLIC_PULSO_WORKBENCH_ORIGIN` vazio na configuração de produção herdada: API recebia HTML da origem estática. Fixado no arquivo de produção rastreado para que web e os dois builds nativos usem o runtime oficial autenticado. Não depende mais de override manual exclusivo do deploy web.
