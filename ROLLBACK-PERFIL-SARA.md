# Reversão do piloto de perfis

Base preservada: `/root/projects/worktrees/pulso-chatbotx-advanced-20261205`, SHA `ecb75955`. Origem humana, porta e autenticação permanecem as existentes; a Lótus coordena a troca de runner e guarda recibo.

1. Se necessário, retornar o runner da candidata à base preservada (3115/33115), pela mesma rota autenticada; não apontar a origem diretamente ao Next nem remover proteção.
2. Perfil/áreas/sessões Sara são novos registros com IDs próprios; preservar como dados, não excluir nem fundir a Fe. Nenhum histórico legado foi migrado. A base os desconhece semanticamente: se precisar voltar à base, acrescentar o filtro de perfil ou usar o checkpoint anterior do frontend que não renderize registros client_* como áreas pessoais.
3. O cadastro não modifica credenciais, provisionamento ou regras Firebase. `pulso_meta/client_profile_{uid}` é preferência, não autorização; selecionar Fe no frontend novo é a reversão não destrutiva imediata.
4. Se o daemon EIXO receber v1.13, parent deve guardar arquivo/launcher/DB WAL em backup apropriado antes da promoção. Reverter código não apagar metadata/profileId, pedidos nem recibos; não reencaminhar execução já existente.
5. Patch do worker/runtime possui próprio recibo e rollback, fora deste worktree. Reverter frontend não deve desabilitar os guardas de requests já persistidos.
6. Não alterar a candidata durante a coleta final de prova. Guardar fonte/SHA/runner/destino em recibo antes/depois.

## Consumidores antigos

Apps instalados/web oficial sem `profileId` não foram atualizados neste corte e podem listar registros `client_*` compartilhados. Reverter o runner não reverte o cadastro persistido; usar o frontend novo com Fe selecionado é a primeira reversão. Para rollback de fonte, preservar os filtros de perfis e guardas do runtime ou preparar explicitamente uma versão compatível. Não ocultar esse limite como se a candidata homologasse todos os consumidores.
