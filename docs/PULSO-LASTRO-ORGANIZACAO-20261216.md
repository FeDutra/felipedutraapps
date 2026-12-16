# LASTRO · organização e cobertura · 16/12/2026

## Escopo

Correção da ingestão Open Finance/Notion e da apresentação de cobertura da bancada LASTRO SELF. O corte não conecta novas contas, não movimenta dinheiro, não migra dados para Sure/ERPNext e não promove release.

## Fonte financeira

- 90 movimentos do recorte atual estão cobertos.
- 22 foram reconhecidos pelo identificador original da integração.
- 68 foram reconhecidos pela identidade econômica: direção, valor, data e descrição normalizada.
- 68 cópias criadas na rodada de correção foram enviadas à lixeira do Notion e verificadas; 20 movimentos realmente novos foram preservados.
- A importação futura passa a considerar identificador técnico e identidade econômica, evitando recriar o mesmo movimento quando a rota de origem muda.

Recibos privados ficam no workspace da LASTRO em `artifacts/open-finance-dedup-20261216/` e `artifacts/open-finance-import-20261203/`.

## Bancada

A vista de conexões passa a mostrar explicitamente:

- quantidade de contas e movimentos bancários observados;
- quantidade de registros do Notion no recorte;
- fila de correspondências para revisão;
- posição da fonte e horário de coleta;
- lacunas declaradas pela projeção;
- aviso de que pagamentos informados após a atualização bancária aguardam conciliação.

Planejamento histórico continua fora do caixa operacional. Saldo observado continua separado de caixa livre.

## Validação

- 39 verificações financeiras passaram: motores, resultado nativo, persistência, domínio, cobertura, MESA e entrega exata.
- `git diff --check` passou.
- O typecheck integral encontra erros preexistentes fora deste corte; nenhum erro apontou os dois arquivos alterados da LASTRO.

## Pendências externas

- Nubank pessoal e cartão de Fe: nova conexão/consentimento.
- Inter PF e PJ de Nati: consentimento da titular.
- Pagamento Google de R$ 1.012,00 informado em 16/12/2026: aguardando aparecer no Open Finance.
- Sure/ERPNext: continuam laboratório/demonstração; migração real não foi inferida.

