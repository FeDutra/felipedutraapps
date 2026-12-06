# Administração e financeiro · corte v1

01/12/2026. Mandato atual de Fe: criar o ofício administrativo e delegação interna do trio; avançar com motores open source para Business e Self mantendo uma estrutura PULSO comum e fluxo de conexões por contratante.

## Decisões

- PRUMO é o nome aprovado por Fe; ⋈ é o novo glifo proposto, ainda em avaliação. ID administrativo, distinta de LASTRO e EIXO.

- PRUMO ⋈ é proposta de nome/glifo, não aceite nominal de Fe. ID administrativo, distinta de LASTRO e EIXO.
- LASTRO responde pelo livro financeiro e resultado; PRUMO por contratos, documentos e obrigações; EIXO pela organização do trabalho. Não criar três cadastros do mesmo objeto.
- Execuções filhas preservam identidade da principal, escopo, titularidade, retorno e escritor único por objeto. Configurar delegação não cria rotinas persistentes.
- ERPNext Business e Sure Self. Anatomia comum de bancada, escopo explícito, bancos/conexões fora do motor. PF/PJ não é classificado pelo nome da conta.
- Pluggy/Notion existentes continuam intactos. Consentimento novo por contratante não foi implementado ou simulado como pronto.

## Fontes e cortes

Base desta branch: be3a3106. Código candidato não publicado, sem atualizar apps instalados. As mudanças de voz/empacotamento que vivem em outras frentes não foram incluídas ou removidas aqui. Antes de promover, reconciliar main e hotfix de empacotamento vigente; não promover esta branch como atualização nativa isolada.

Registro administrativo e delegação estão no runtime atual. UI de PRUMO planejada no dock Business; não é bancada administrativa implementada. Motores ficam no laboratório isolado, sem dados reais. Adaptador é leitura, não importação/sincronização bancária. As provas separadas devem constar no recibo final.

## Retorno e reversão

Arquivos do workspace administrativo e backups de mandatos em backups/prumo-delegation-20261201; patch runtime e before restrito em backups/prumo-runtime-20261201. Reverter campos específicos pelo CLI oficial, preservando alterações posteriores. Não restaurar config inteira, não apagar sessões.

No repositório, retornar identidade/dock/LivePage ao baseline e restaurar proxy pelo arquivo de rollback preservado apenas se não houver mudanças posteriores. Não remover volumes financeiros para reverter interface. Serviços do laboratório têm seu próprio ROLLBACK.md; não usar down -v.

## Correção de identidade · 01/12/2026
Fe aprovou PRUMO e rejeitou o glifo perpendicular pela conotação sexual percebida. Retirado do registro ativo. Nova proposta ⋈, provisória; nome aprovado. Candidata srv volta a ser o local de trabalho antes de novos builds.
