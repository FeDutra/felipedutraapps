# Reversão — boundary de controle de produto

Esta mudança é aditiva, isolada e sem consumidor live. Base anterior preservada em `b2f6b5e761307ca0d4aab286ac0dbd03ce5eaa66`.

Não há credenciais, serviços, dados, Rules ou configurações de runtime para reverter. Para retirar a candidata integrada, reverter somente o commit desta boundary com `git revert <sha-do-commit>`; não fazer reset/descarte de mudanças concorrentes.

Se integração futura ativar admissão restrita, manter o bloqueio de execução genérica de clientes durante rollback: não restabelecer fallback main. Reverter só a integração defeituosa, preservando dados canônicos/rascunhos e bloquear a admissão até homologação. Nunca usar rollback como promoção implícita de permissões.


## Segunda revisão — consumidor candidato

Há agora registro de handler no servidor do checkout, novos arquivos de ingresso e snapshot/patch do adapter dentro de runtime-candidate. Continua sem aplicação ao runtime live. Reverter o commit desta segunda revisão remove o registro do handler na fonte candidata; não apaga dados, não muda processos. Se futuramente aplicado, preservar backup do adapter com hash base e do módulo novo antes da mudança; reverter o patch somente no baseline exato, sem tocar turnos ativos nem reabilitar execução genérica de negócio. Coleção de autoridade não deve ser apagada nem liberada por rollback.
