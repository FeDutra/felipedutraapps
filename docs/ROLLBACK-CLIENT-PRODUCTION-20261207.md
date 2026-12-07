# Reversão do corte perfis/produção

Baseline de código: 7a6ceb99. Reverter commits do corte de perfis ou servir baseline anterior sem excluir registros canônicos. Não apagar Ju/Bruno, sessões, revisões, ARCA ou pedidos idempotentes para simular rollback. Os novos docs são compatíveis com leitura conservadora; interface antiga só mostrará Sara, dados preservados.

Antes da primeira escrita estrutural, o código-base foi mantido no checkout anterior `pulso-web-all-agents-20261207` e a nova branch isolada deriva de 7a6ceb99. Bootstrap só cria perfis/sessões ausentes, sem sobrescrever os existentes. Salvar DNA ou bindings guarda snapshot da revisão anterior. VERBO mantém versão anterior do documento e recusa mudança de stamp concorrente.

A prova real criou apenas relatório técnico em contexto técnico existente, com nome explícito de validação. Não apagar sem autorização. Nenhuma mudança de credencial, autenticação, regra Firestore ou serviço integra este subcorte.
