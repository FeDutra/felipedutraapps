# Orbe · retorno do navegador lateral · v1

01/12/2026. Escopo: restaurar o movimento existente, sem redesenho.

## Causa e corte

Baseline be016b06. O efeito de acompanhamento da âncora não reagia a abrir/fechar/recolher/expandir o navegador. Após a janela limitada de medição, a posição podia ficar presa. Uma transição inline somente de opacidade anulava a transição de transform já definida no CSS.

Reintroduzidos os estados do browser nas dependências da medição; abertura/fechamento local usa estado React, preservando o slide da composição em vez do handoff global de Ambientes. Removida a sobreposição inline. Nenhum valor de desenho, duração ou curva foi criado: CSS existente continua em transform 1500ms e opacidade 520ms. Movimento reduzido continua em 1ms. Medição permanece limitada a seis segundos, sem novo loop contínuo em repouso.

## Evidência

Baseline autenticada reproduziu retorno falso após oito segundos com browser aberto. Candidata retornou à âncora anterior, incluindo expandir/reduzir e recolher. Amostras intermediárias provam deslocamento, não salto; zero exceções de página. Lint específico e build aprovados. Verificação de tipos comparada à baseline, não corrigida fora de escopo. Ensaios no navegador isolado do Gateway, com voz sintética/simulada e sem mensagens enviadas. Não é prova física de áudio ou do bundle nativo.

## Reversão

Reverter somente o commit desta correção em worktree limpo, reconstruir a web e repromover o alvo autorizado. Não restaurar uma branch inteira nem dados de sessão. Baseline anterior: be016b064a6b244f9ca3b4d18743791fd75876dc. Nenhuma migração, dependência ou serviço alterado.

## Não objetivos

Redesenho de Presença, localização do ×, notificações entre Ambientes, mudanças Core, Tauri e correção de outros layouts não pertencem a este corte.
