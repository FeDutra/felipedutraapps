# CRM · v2 · 29/11/2026

## Mandato e escopo
Fe autorizou a mudança de configuração/recriação do Twenty e pediu conferência posterior, remoção do círculo do X compacto e revisão das ferramentas CRM no padrão VERBO/TRAMA. A autorização de reinício já foi cumprida; não solicitá-la novamente. Felipe e GUAYI continuam segregados.

## Serviço e integridade
Backup oficial PostgreSQL verificado antes da alteração; compose anterior e hashes de quatro coleções guardados em diretório privado. `IS_MULTIWORKSPACE_ENABLED=true` e `IS_WORKSPACE_CREATION_LIMITED_TO_SERVER_ADMINS=true` em server/worker. Recriação sem puxar imagem ou tocar volumes. Server saudável e worker ativo; client-config confirma multiworkspace. Hashes integrais de pessoas, famílias, candidaturas e tarefa idênticos imediatamente após o reinício.

Felipe Dutra **não criado**: falta sessão do proprietário. Senha originalmente no Chaves do iMac offline; Air consultado sem entrada; campo protegido solicitado sem resposta. Não redefinir senha, forjar sessão, usar API key institucional para criação pessoal nem inserir workspace diretamente no banco. Próximo gesto: autenticação proprietária disponível, criação oficial do workspace pessoal, credencial isolada e teste de separação. Nenhuma nova confirmação para multiworkspace é necessária.

## Bancada e funções reais
Reuso de ProductionBench, BenchTopMenu e ProductionToolRail. Seis painéis: elementos, contexto, acompanhamento, tarefas, histórico e agente. Vistas no topo: leitura, funil, pessoas, famílias e tarefas. Aplicativos e workspaces à esquerda; seleção/rascunhos preservados por proprietário/contexto/workspace/objeto. Capacidade compartilhada entre Ambientes sem copiar dados ou identidade institucional.

- Pessoas: leitura, criação nativa de pessoa/e-mail e vínculo opcional com família existente; conferência de e-mail primário já cadastrado.
- Famílias: coleção nativa de organizações, responsáveis e candidaturas associados; criação nativa com conferência de nome existente.
- Tarefas: criação e edição de título, descrição, prazo e estado nativos TODO/IN_PROGRESS/DONE. Prazo de dia gravado às 12h de São Paulo; não cria agenda, lembrete ou envio.
- Histórico e notas: consulta paginada de notes/noteTargets; somente notas vinculadas à candidatura, responsável ou família selecionada entram no painel/agente. GUAYI tem zero notas atualmente; não inventar conteúdo.
- Acompanhamento: mantém histórico, rascunho, revisão e gravação explícita de próximo passo.
- Agente: snapshot com seleção, recorte/limite de cobertura, tarefas e notas vinculadas; `crm.prepareFollowup`, `crm.createTask`, `crm.updateTask`. Alterações propostas passam pelo mesmo contrato de revisão e pelo motor. Criação de pessoas/famílias está na interface, ainda não exposta como operação do agente.

Toda escrita usa journal de intenção persistido antes do efeito, releitura e recibo; mesma intenção retorna mesmo resultado. Resultado incerto exige reconciliação; edição de tarefa/oportunidade confere revisão antes de PATCH. Verificações de duplicação por nome/e-mail são preventivas, não restrições únicas globais do Twenty. Escritas não enviam mensagens nem mudam etapas pedagógicas. Não há criação/edição de notas, drag de etapas, automações, anexos ou ligação de WhatsApp/e-mail nesta rodada.

## Efeito real deliberado
A tarefa de revisão existente `6d64a48b-c7c4-4a6c-b0d1-15ed459073ae` recebeu descrição com os achados da conferência e o próximo gesto. Título e estado TODO preservados; nenhuma candidatura/pessoa/família alterada. RequestId `pulso-crm-v2-review-description-20261129`; releitura e replay confirmaram o mesmo registro. Novos cadastros e alteração de estado/prazo foram validados com motor controlado, não criando pessoas fictícias ou concluindo tarefa real.

## Presença
Removidos arredondamento e outline permanente do X compacto. Área clicável e foco de teclado preservados. Orbe, motor de voz, rascunhos, LIVE e wake word inalterados.

## Reversão e execução
Candidata mantém a origem/portas privadas anteriores. Ponte v2 em socket privado engine-v2.sock, mesmo journal anterior; ponte v1 preservada para reversão. Reverter seletivamente o commit v2 da candidata e recarregar somente seu runner volta à ponte v1. Não apagar journal, rascunhos ou tarefa real.

A reversão do Twenty está em /opt/twenty/ROLLBACK.md: restaurar compose privado anterior e recriar somente server/worker; preservar dados/volumes. Nunca restaurar o banco apenas para desfazer estes flags, nem remover workspace criado posteriormente.

## Provas de laboratório
16 verificações UI do CRM aprovadas, zero pageerrors; movimento reduzido, não homologação física. Dez verificações de Presença com Gemini real/microfone silencioso, incluindo estilo computado do X sem círculo. Dez testes de domínio (quatro anteriores e seis novos), cinco de autenticação/escopo e 19 regressões comuns aprovados. TypeScript mantém 49 diagnósticos anteriores fora dos arquivos CRM; lint alterado sem erros. Primeira passagem UI interrompida por atualização do servidor de desenvolvimento; passagem congelada aprovada.

## Conferência na candidata original
Fonte d253ac9d integrada como 1b930093; runner clear-falcon, ponte v2 fresh-tidepool, ponte v1 wild-shoal preservada. Na origem privada original passaram 16 verificações CRM e dez Presença, zero exceções. Acesso anônimo continua 401; sem promoção nativa. Primeiras passagens sofreram recarga de desenvolvimento e timeout de navegação; repetição estabilizada passou. Hashes finais de pessoas/famílias/candidaturas permanecem iguais; única escrita real desta rodada foi descrição da tarefa existente. Felipe continua pendente de login, não de nova aprovação de configuração.

## Reconciliação de encerramento assíncrono
A ponte v2 `fresh-tidepool` atingiu o limite de 30 minutos do executor e encerrou por SIGTERM. Socket conferido com conexão recusada antes da recuperação; nenhum pedido de escrita foi repetido. Restaurada como serviço de fundo `grand-ridge`, sem limite de duração, pelo Gateway com a referência protegida existente. Leitura real validada no mesmo socket/workspace: 125 pessoas, 122 candidaturas, 107 famílias, uma tarefa e zero notas. Journal da revisão permanece `done`. A dependência de login pessoal continua inalterada.
