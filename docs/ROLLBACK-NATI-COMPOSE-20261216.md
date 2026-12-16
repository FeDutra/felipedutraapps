# NATI · continuidade e HOME/OUT

Base 8fc976e4. Código preparado, NÃO promovido. 12/12 testes focais. Nenhum serviço reiniciado, Hosting/apps intocados.

API distingue compartilhamento canônico profileId=fe de telemetria sem identidade. Adapter propaga autoridade congelada ao sync de modelo e grava na árvore privada quando personalIsolation=true. Conferir baseline.sha256 antes de aplicar adapter.patch; divergência exige rebase, nunca substituição integral do adapter.

Reconciliação aplicada a 545 documentos canônicos: 5 sessões CASA, 536 requests, 4 context states. Mesmos IDs, conteúdo/autoria preservados; apenas campos de escopo. Prova Fe e Nati: mesmos 4 chats ativos, histórico 200, privado Fe 403. OUT possui área_viagens compartilhada e nenhuma sessão por essa área. Artefatos: /root/.openclaw/workspace/artifacts/pulso-nati-compose-repair-20261216/.

Rollback dados: sharing-plan.json guarda campos anteriores; reverter somente campos ainda iguais ao patch, removendo campos antes ausentes apenas com autorização. Preservar concorrência. Código: guardar backup fresco dos consumidores antes de aplicação futura; restaurar arquivos e recarregar somente consumidor afetado. Não apagar telemetria órfã.

Bloqueio oficial confirmado nesta conexão: sem verificador de principal ou capacidade de aplicar/recarregar; responsáveis integração PULSO/Gateway e mantenedor autorizado da candidata. Não há executor ativo nem link de aprovação. Retomada: operação oficial admitida, duas mensagens consecutivas, áreas e compartilhamento renderizados. Frontend público não reconhece personal-operator; candidata reconhece. Não promover público/apps por inferência.
