# CRM Bruno · 07/12/2026

Workspace exclusivo `fc85f7c4-bfcd-473b-88d1-7d623ba44610`, origem https://bruno.crm.felipedutra.com. Não reimporta nem modifica a base real.

## Contrato

O perfil Bruno pode ler somente o workspace Bruno, em contexto canônico pertencente ao perfil. Sara/Ju/MENA não herdam CRM pessoal, GUAYI ou Bruno. O perfil Fe conserva seus dois destinos anteriores. API exige Firebase titular verificado e valida perfil/contexto; o consumidor verifica `currentWorkspace` antes da primeira coleção e pagina cada uma.

Bruno não possui os campos escolares GUAYI; acompanhamento usa tarefas nativas, sem inventar colunas de matrícula. Snapshot real traz `readAt`, `connectionMode=verified_snapshot`, `readOnly=true`; gravações são recusadas e UI não oferece aplicação de ações. Pedido de atualização prepara conversa contextual, não finge sincronizar. IDs e notas/vínculos permanecem da fonte.

## Consumidor e prova

`scripts/crm-bruno-node.py` é chamado no iMac, ao lado de `crm-engine.py`, com pedido JSON base64. Lê a chave local `0600` já existente em `~/.local/state/pulso-twenty-bruno/api-key.token` e nunca a retorna. Não é serviço/daemon novo. Snapshot fica fora do Git em `/root/.openclaw/private/pulso-crm/bruno-snapshot.json`, modo `0600`; a API autenticada retorna somente projeções de trabalho.

A rota oficial Gateway `tools.invoke` com `exec host=node` retornou `not_found: Tool not available: exec`. A chamada nativa node_exec da agente funciona, mas não é consumidor web. Nenhuma policy foi alterada nem transporte alternativo usado para contornar. Conexão viva permanece pendente; a leitura datada é útil, não homologação de edição/sincronização.

## Reversão

Reverter o commit restaura UI e whitelist anteriores. Snapshot e runner são aditivos, não precisam ser excluídos; cópias anteriores recebem hash no nome antes da atualização. Restaurar snapshot anterior somente após comparar revisão e preservar trabalho posterior. Não mudar credencial nem registros Twenty.
