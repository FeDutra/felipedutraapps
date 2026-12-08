# Reversão — boundary de controle de produto

Esta mudança é aditiva, isolada e sem consumidor live. Base anterior preservada em `b2f6b5e761307ca0d4aab286ac0dbd03ce5eaa66`.

Não há credenciais, serviços, dados, Rules ou configurações de runtime para reverter. Para retirar a candidata integrada, reverter somente o commit desta boundary com `git revert <sha-do-commit>`; não fazer reset/descarte de mudanças concorrentes.

Se integração futura ativar admissão restrita, manter o bloqueio de execução genérica de clientes durante rollback: não restabelecer fallback main. Reverter só a integração defeituosa, preservando dados canônicos/rascunhos e bloquear a admissão até homologação. Nunca usar rollback como promoção implícita de permissões.
