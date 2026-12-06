# NEGÓCIO · cadastro vivo v1

Base27a74c61. Recorte de produto para perfil cliente; Fe preserva cinco Ambientes, menu existente, fontes, conversas, voz e rascunhos. Nenhuma autenticação comercial ou convite novo.

## Percurso

Seletor de topo só troca entre perfis realmente disponíveis. Menos de2perfis: oculto. Em perfil cliente, ⋯ → negócio abre lente completa, carregada sob demanda; não embute formulário no popover. FE não ganha onboarding nem abre Sara implicitamente.

Destino exato web: `/pulso/live/?client=sara&business=overview`; valores permitidos: overview, identity, positioning, persona, products, channels, operations, financials, history, history-log. `business=1` é compatibilidade para overview. Desconhecidos ignorados. Fe ignora abertura. Troca de seção atualiza o parâmetro; fechar retira somente business. Abertura não inicia voz. Não cria nova Área LIVE, agente ou bancada artificial. Este link é edição do perfil exato no cliente web com suporte, não micro app universal MESA: falta esse consumidor transversal.

## Domínio

`businessDna` versão1 com profileId, answers block.field→value/status/sourceRefs/origin e reviewedBlocks. Oito blocos/51campos recuperados do Station; opcionais, editáveis. Campos vazios são lacunas; revisão manual do bloco não confirma respostas. Panorama não se apresenta como diagnóstico/entrevista automática.

Primeiro carregamento projeta os5textos existentes, identificados como importados/revisar, sem inventar50fatos ou afirmar leitura/extração. Fontes podem ser atribuídas por resposta dentre URLs já vinculadas. Atualização de campo marca informado; confirmação é escolha explícita. Sem conexão de contas por inferência.

Nome/5setup antigos permanecem legíveis. Ao salvar DNA, os campos equivalentes são projetados para setup consumido pelo runtime atual. Clientes antigos que alteram setup reconciliam as respostas equivalentes como informadas; demais respostas preservadas. Um valor não tem dois canônicos divergentes. Campos profundos extras ficam no perfil e no payload clientProfileContext; consumidores devem impor seu orçamento de contexto, sem truncar decisão relevante silenciosamente.

## Persistência e conflito

API de perfil atual, mesma autenticação/conta titular. Save exige revision; transação guarda snapshot anterior em `pulso_client_profiles/sara/revisions/{revision}` e avança revision. Sem sobrescrever concorrência. Histórico read-only limitado às8revisõesmaisrecentes na UI; snapshots antigos não apagados. Body limitado256000bytes; cada resposta6000caracteres para compatibilidade com setup. Erros mantêm rascunho.

Rascunho local porprofileId+baseRevision; fechar/reabrir recupera. Conflito atualiza cópia remota para revisão, preserva rascunho na base original e permite escolher versão salva; nunca rebase automático. Rascunho é apoio temporário, documento salvo é APIcanônica. Storage indisponível bloqueia fechamento com edição pendente.

## Limites

Sem login independente, gestão de membros, OAuthDriveCalendar, motores/configuração de credenciais ou isolamento multitenant comercial. O menu não inventa ações dessas capacidades. Não há geração de rota estratégica por modelo ou entrevista que extrai campos automaticamente neste corte. Estrutura preparada para consumidor Core por contrato neutro; adapter atual continua Firestore/owner-pilot. Publicação, migração ou deploy ficam com coordenadora após prova.

## Revisão visual · 06/12/2026

- A superfície de negócio aplica blur de fundo diretamente na própria lente, em classe isolada, sem mudar os demais consumidores de `ContextGlass`. Corrige texto/glifos do dock legíveis atrás dos campos no desktop; material permanece translúcido e pigmentado pelo tema.
- Revisões exibem carregamento, falha com tentativa explícita e vazio confirmado separadamente. Capturas devem esperar `.business-revision` ou o estado vazio/erro; a abertura da seção não comprova término da consulta.
- Prova local de material: lab estático existente, somente CSS/classe do patch injetados em página de teste isolada; não substitui a prova final do bundle integrado.
