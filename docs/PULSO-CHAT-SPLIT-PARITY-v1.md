# Conversa solo e split · contrato v1

## Pedido · 02/12/2026
O mesmo histórico deve ter a mesma apresentação e funções em solo e em cada painel split. A geometria muda; conteúdo, links, botões, anexos, origem e regras de limpeza não.

## Implementação
- `LivePage.renderConversationMessage` é o único renderizador completo, passado a `SecondaryChatPane`; ações de proposta, documentos, anexos, áudio e cópia deixam de ter implementações distintas.
- `conversationText` projeta texto humano sem envelopes internos de contexto, tarefa ou edição. Atua também na fronteira de `PulsoMessageContent`, em progresso, cópia e áudio solicitado. Dados canônicos não são reescritos.
- `buildProgressTimeline` e normalização de anexos compartilhados. Estados de proposta sobrevivem à projeção após recarga; controles continuam exigindo o gesto humano e usando o ID original.
- Atalho estruturado leva o `contextId` de sua mensagem; abrir bancada não infere projeto nem executa ações. Bancada já aberta conserva seu objeto.
- Formulário legado de colagem manual de resposta técnica removido da conversa humana. Confirmações e avisos reais preservados; referência interna de entidade não é exibida como recibo.

## Verificação
Nove regressões de contrato passaram. Comparação TypeScript: 49 diagnósticos preexistentes, nenhum novo. Lint dos componentes/helpers alterados aprovado. Provas de navegador e limites em `/root/proofs/pulso-split-parity-20261202`.

## Escopo e reversão
Somente candidata privada, mesma origem e autenticação. Sem publicação oficial, alteração de histórico ou promoção de aplicativo instalado. Fonte base 8775c8ca; commits de implementação 14a0ef6d/42af5e2c, aplicados na candidata como a77764f9/0832d120. Reverter os commits específicos, sem resetar trabalho financeiro paralelo; ROLLBACK.md preserva o procedimento.

## Recibo de interface · 02/12/2026
No endereço protegido vigente, onze verificações funcionais foram concluídas em navegador autenticado isolado: entrega real solo; mesma mensagem solo/split com texto/links/botões iguais; resposta Bruno sem envelope interno; copiar texto humano; abrir/fechar MESA; abrir EIXO; quatro painéis; ausência de overflow; vínculo do rascunho ao contexto Business; preservação após recarga; conversa móvel dentro do viewport. Recarga/móvel terminou com zero exceções de página. Capturas inspecionadas; `ui-verified.json` e `reload-result.json` preservam resultados. Tentativas anteriores do teste de recarga falharam por seleção de controles invisíveis/transição de entrada; não foram declaradas aprovação. Microfone desabilitado na prova, sem mensagem de teste enviada. Não equivale a voz acústica, Tauri ou Safari/iPhone físico.
