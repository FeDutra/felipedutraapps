# Bancadas e perfis cliente · revisão de 07/12/2026

Decisão de Fe nesta rodada: ocultar LIVE no Studio; o chat da bancada conserva o contexto e os rascunhos. Substitui o estado de estudo anterior, sem remover conversas nem impedir seu acesso nos demais Ambientes.

## Anatomia compartilhada

- Bancadas ocupam a largura disponível. O controle de um terço não aparece mais.
- Nome, glifo e subtítulo à esquerda; acervo recolhível preservado. A seta de saída volta aos agentes.
- Configurações/conexões são uma engrenagem sem título permanente. Abrem lente de tela inteira, centralizada, com teclado, fechamento e escopo da bancada/contexto.
- VERBO usa um ícone de download para exportar. As opções e formatos são preservados.
- Instrumentos ficam numa coluna à direita, centralizada na altura útil, no desktop. No celular, ficam numa faixa central acima do compositor.
- ProductionBench aplica o mesmo gesto de instrumentos contextuais a todos seus consumidores; editores especializados preservam seus instrumentos próprios. Não ocultar nenhuma ação sem rota equivalente.
- Orbe móvel usa a âncora superior do chat também nas bancadas; desktop conserva a posição vigente. Nenhuma nova instância de voz é criada.

## Evidência do corte

`node scripts/test-bench-connections.cjs` verifica 11 bancadas, escopo, preservação de rascunho, retorno de foco, consumidor Studio e lente inteira com blur em 320/390/1280 px.

`node scripts/test-client-bench-layout.cjs` verifica componentes reais VERBO, PRUMO e ProductionBench em 1280/390/320 px, posição dos instrumentos e conservação de editor/compositor. As capturas e recibo ficam no diretório de evidências da rodada, fora do artefato público.

Esses testes isolados não provam abertura autenticada da release, Safari/iPhone físico ou aceite de Fe. A coordenação de release faz a prova integrada e reconcilia o EIXO antes de declarar entrega.

## Reversão

Base anterior: `7a6ceb99df425d9be4816de2ac8742b6d3c8c83e`. Restaurar apenas o commit de interface desta rodada por revert; não restaurar o checkout inteiro, que contém alterações concorrentes de modelos, perfis e onboarding. LivePage e VerboWorkspace recebem commit integrado da coordenação; reverter apenas seus hunks de interface se for necessário desfazer o gesto visual sem perder os demais reparos. Nenhum dado de cliente, sessão, credencial ou serviço é alterado pelo corte de interface.
