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
