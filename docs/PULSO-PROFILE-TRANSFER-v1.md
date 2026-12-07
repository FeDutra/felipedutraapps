# Transferência de negócio · 07/12/2026

Mandato de Fe: sessões, áreas, materiais e contexto de Sara, Ju, Bruno e MENA passam do perfil pessoal aos respectivos perfis, mantendo histórico e trabalho. Piloto continua do titular; não libera login independente.

## Identidade e dados

As sessões migram em lugar: mesmo contextId, openclawSessionKey, histórico e chave local de rascunho. O registro canônico recebe profileId; contextIds e areaIds do perfil são ampliados. Áreas compartilhadas não migram por inteiro. As duas áreas exclusivas Bruno/MENA conservaram os IDs. Não recriar sessões nem repetir pedidos.

Acervo Studio usa concessões contextItems por perfil; itens removidos da concessão global pessoal permanecem no catálogo com arquivos e hashes intactos. VERBO consolida documento inteiro no acervo canônico do perfil, incluindo pastas/seções/versões; originais ficam em migrationArchive. Retirada de duplicata ativa exige identidade de texto/revisão comprovada e nova stamp. Alteração local não sincronizada deve conservar o conflito da ARCA, jamais ser descartada automaticamente.

Reuniões mudam para o namespace do perfil com mesmo ID; originais são arquivados com destino explícito. Fontes históricas ou hipóteses importadas são referências de trabalho, não conteúdo aprovado para envio.

## EIXO

Na leitura humana do perfil Fe, excluir projetos explicitamente vinculados aos perfis e respectivos tasks/reminders. Consultar vínculos canônicos, sem listas por nome. Cada perfil continua vendo seus projetos. A filtragem é da superfície HTTP; motor, getTask e coordenação interna permanecem completos. Uma falha ao ler o diretório retorna erro explícito, não uma lista pessoal vazando projetos transferidos.

## Provas e reversão

Recibos da rodada: workspace artifacts/pulso-profile-migration-20261207/. Backup privado e ROLLBACK.md precedem cada escrita. Nenhuma exclusão física, envio a terceiro ou publicação de conteúdo. A migração em si não exige build nativo; alterações de interface empacotadas exigem promoção própria. Um novo deep link só pode ser anunciado para o consumidor que o implementa.
