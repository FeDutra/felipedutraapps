# Rollback · escopo compartilhado Nati · 16/12/2026

## Baseline

- fonte servida anterior: `2660296a14290d169ac75d48aea41b70fc95ede7`;
- perfil canônico: `workspaces/felipe_dutra/pulso_client_profiles/nati`;
- backfill anterior de 40.660 documentos é preservado e nunca deve ser repetido ou revertido;
- agente e worker `nati` existentes são preservados.

## Antes de promover

1. Executar `node scripts/apply-nati-sharing-scope.cjs` sem flags. O dry-run deve informar zero registros pessoais legados em `HOME/OUT`.
2. A aplicação `--apply` cria, uma única vez, o backup transacional `pulso_client_profiles/nati/revisions/sharing-scope-v1-before` e altera somente os metadados de partição do perfil e dos registros canônicos `area_casa`/`area_viagens`.
3. Fazer backup fresco de Rules, API, adapter, authority e worker ativos antes do overlay. Conferir hashes, sem copiar snapshots antigos sobre consumidores mais novos.

## Reversão

1. Suspender novas admissões do perfil Nati na candidata.
2. Restaurar os consumidores ativos e as Rules a partir dos backups frescos desta promoção.
3. Executar `node scripts/apply-nati-sharing-scope.cjs --rollback` para restaurar exatamente o documento de perfil e as duas áreas canônicas salvas no backup transacional.
4. Reiniciar somente os consumidores alterados pela manutenção oficial e provar o SHA anterior.

Não apagar áreas, sessões, requests, autoridades, agente, workspace ou o backfill. Dados criados legitimamente em `HOME/OUT` permanecem na árvore canônica de Fe; o rollback retira a projeção para Nati, mas não destrói esses dados.
