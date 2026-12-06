# PRUMO · ferramentas compactas · piloto v1

06/12/2026. Pedido de Fe: começar a reduzir bancadas, mantendo trabalho e ferramentas reais; menus pequenos por hover no desktop e toque no móvel. EIXO: REG-02 `45964de1-ccf0-8b55-b05a-ed49ae0054b0`. Base: `1ac8d393`, integração da web oficial `8c4907e7` com candidata `174d5a71`.

## Corte implementado

- Um seletor exibe a ferramenta atual: DOCUMENTOS, FISCAL SIMULADO, REUNIÕES ou CONEXÕES. As quatro escolhas aparecem sob demanda numa lente local translúcida. Hover revela; somente clique, toque ou teclado troca ferramenta.
- A PRUMO integrada deixa de repetir o seletor externo e as abas/lista de módulos dos motores. A casca e os controles comuns de acervo, MESA e estado permanecem.
- DOCUMENTOS mantém contratos, documentos, obrigações e renovações da versão oficial. FISCAL/REUNIÕES mantêm Corvo/Meetily da candidata, sem reescrever adaptadores, criar registros ou simular integração por aparência.
- A guarda de saída de documentos pode impedir a troca quando uma revisão não foi persistida. A guarda permanece registrada no pai, inclusive quando outro instrumento está em foco.
- Editores são montados apenas no primeiro uso e ficam preservados ao alternar. Campos fiscais, importação e rascunhos não são descartados. Os dois editores existentes não fazem polling; manter a montagem não inicia novas coletas repetidas. A mudança de contexto remonta o editor com a chave de contexto correta.
- Escape, foco devolvido ao seletor, setas, Home/End, clique externo e saída de hover atendidos. Fechar por Escape/seleção não reabre imediatamente o menu pelo cursor ainda em cima.
- Alvos móveis com mínimo de 44 px; cor via variáveis do tema. Blur real de 20 px restrito ao menu aberto; transição finita, sem loop de animação. Movimento reduzido respeitado.

## O que não foi entregue por este piloto

Não é canvas infinito nem todos os editores em lentes flutuantes. Os editores canônicos continuam no centro da bancada. Não muda a Orbe, voz, LIVE, ProductionBench ou navegação dos demais ofícios. Não prova e-mail/WhatsApp, emissão fiscal real, ASR ou desempenho financeiro. FISCAL SIMULADO conserva a identificação de que não é nota fiscal e não tem validade jurídica. CONEXÕES usa estados reais dos motores, sem números inventados.

## Verificação

`node scripts/test-prumo-tools.cjs` compila a casca e o menu reais com editores isolados de teste, sem credenciais, gravação ou efeitos nos motores. Dez cenários passaram: montagem sob demanda, hover sem mudança de instrumento, guarda negada, estado dos dois editores preservado, teclado e foco, Escape, saída de hover, destino explícito de reunião e toque em 320/390 px com blur e sem overflow.

Capturas e recibo: `artifacts/pulso-business-menu-20261206/prumo-pilot/` no workspace operacional. Prova é em Chromium, não Safari/iPhone físico. Renderização integrada com dados canônicos e build final ficam com FORJA/Lótus antes da promoção da candidata. Nenhum serviço ou publicação foi alterado por FORMA.

Lint limpo nos componentes novos/casca. `PrumoEnginesWorkspace` conserva dois erros preexistentes de `react-hooks/set-state-in-effect`, confirmados na base `1ac8d393`; nenhuma nova regra reprovada após desconsiderar especificamente essa dívida. Não suprimir globalmente o lint.

## Reversão

Reverter apenas o commit deste piloto restaura a casca e a navegação originais, sem alterar dados ou os dois editores preservados pela integração. Não reverter a integração oficial/candidata para remover este piloto. Nenhuma migração de dados foi introduzida.

TypeScript global continua reprovado por dívida existente em outras superfícies; nenhuma ocorrência nos três arquivos PRUMO alterados. Não declarar tsc global aprovado.
