# Histórico de reversão local preservado

Importado em 01/12/2026 da candidata srv 49db0fb7. Referências históricas, não ordens de reexecução. Checkout original e patch integral preservados.

## Anexos 25/11/2026
Backup LivePage.tsx: /root/.openclaw/workspace/artifacts/attachment-isolation-20261125/LivePage.tsx. Reverter somente o diff de validação de anexos.

## VERBO v0.1 e arraste da Orbe · 25/11/2026
Reverter somente o commit deste corte (identificado por `feat(verbo): local writing workspace and draggable corner orb`). Backups LivePage e miniappShell em proof/verbo-v01; preservar alterações concorrentes já presentes neste arquivo e proof/usability-20261125/lint-changed.txt. Não apagar o acervo local. Registro completo docs/miniapps/PULSO-VERBO-v0.1.md.

## VERBO v0.2 · motor BlockNote e entrada direta · 25/11/2026
Reverter commit `feat(verbo): integrate BlockNote and open directly in writing`. Preservar JSON/Markdown e versões locais. Manifests anteriores em proof/verbo-v02/package*.before.json; node_modules agora é instalação própria desta worktree (antes link para pulso-chat-progress-20261115). Reversão técnica detalhada em docs/miniapps/PULSO-VERBO-v0.2.md, sem apagar instalações ou reiniciar processos por inferência.

## VERBO v0.3
Restore the three component snapshots in proof/verbo-v03; remove only the v0.3 CSS additions. Preserve localStorage and all prior work. Existing candidate origin unchanged.

## VERBO v0.5 · bancada enxuta
Restaurar VerboWorkspace.tsx e globals.css a partir de proof/verbo-v05/*.before.*; em chooseMiniapp restaurar setVerboExpanded(target==='verbo') se desejado. Sem migração de storage, origem, credenciais ou alteração de produção.

## Studio navigation v0.1 · 25/11/2026
Restaurar src/apps/pulso/pages/LivePage.tsx de proof/studio-navigation-v01/LivePage.before.tsx para desfazer apenas este corte (não usar reset da árvore). Navegação apenas: nenhum ID, projeto ou armazenamento migrado. Workspace histórico continua em outras ferramentas gerais como estúdio legado. Música é indicação de próximo app, sem motor ativo.

## Studio navigation v0.2 · 25/11/2026
Correção explícita de Fe: sem agrupamento estúdio; entradas individuais no topo Studio, ARCA transversal; email/tasks fora topo sem remover rotas/dados. Backup específico proof/studio-navigation-v02/LivePage.before.tsx. Restaurar apenas este arquivo para desfazer v0.2, preservando demais mudanças.

## ECO v0.1 · 25/11/2026
Antes deste corte: LivePage/miniappShell em proof/eco-v01; arquivos restantes via parent do commit ECO. Nenhuma migração de dados existente. Novos dados são IndexedDB pulso-eco-v1 por owner/context; preservar antes de remover bancada. Identidade anterior proof/eco-v01/agent-identity.before.md; renomear somente Name/prosa do IDENTITY se desfizer, ID ressonancia/glifo ≈ não mudam. Sem serviço reiniciado ou config de agente alterada. Laboratório SoundCraft no Air em ~/Library/Application Support/PULSO/labs/eco-v01, sem tocar sessões autorais.

## ECO/RITMO motores v0.1 · 25/11/2026
Antes da mudança: backups dos dois componentes em proof/studio-engines-v01/*.before.tsx e baseline Git 5440e208 (confirmar HEAD antes de restaurar). Nenhuma instalação, configuração de serviço, credencial ou deploy alterado. Reverter somente as linhas desta entrega nos componentes/lib eco.ts/ritmo.ts, remover imports StudioGeneration; preservar IndexedDB pulso-studio-jobs-v1 e mídia existente. Novos arquivos são módulos isolados, CLI de execução única e testes. Não apagar pedidos/resultados ao reverter UI. Não usar git reset global: há trabalho prévio de outras frentes.

## Voz canária 26/11/2026
Restauração seletiva: copiar proof/voice-route-20261126/preview.before.cjs para scripts/preview-ambientes.cjs e recarregar somente runner 3115/33115 com as mesmas variáveis/origem. Não reiniciar Gateway nem alterar produção. Novo adapter scripts/voice-transcription-proxy.cjs fica inerte ao restaurar runner.

### TRAMA desempenho / Studio · candidata 71156540
Base9725b045; implementação isolada46c9e96c; patch integrado sem sobrescrever notas/provas anteriores. Reverter71156540 e recarregar somente runner temporário com .preview-private/trama-v02-launch.json. Preservar origem, sessão, .preview-private, pautas, recibos e publicação. Cache de insights é privado e separado; não há cron ou nova permissão.

## Studio dock v0.8 · 27/11/2026
Alteração visual pequena sobre 689a6d3e, na candidata existente com hot reload. Snapshots em proof/studio-dock-v08/{StudioLanding,LivePage}.before.tsx. Restaurar somente os dois hunks do dock/header a partir dos snapshots; não sobrescrever mudanças concorrentes. Sem mudança em serviços, conta, banco ou aplicativo instalado.

Complemento Studio v0.8: fade finito dock/bancadas, main/composer. CSS anterior em proof/studio-dock-v08/globals.before.css; remover somente bloco “Studio dock <-> bench” e restaurar os hunks de estado do LivePage se for necessário reverter. Não restaurar arquivo inteiro sobre trabalho concorrente.

## Dock/bench glass and Ambiente boundary v0.9 · 27/11/2026
Baseline6987cc88. Snapshots em proof/studio-glass-v09. Restaurar somente hunks de changeAmbiente, glass e consumers; manter dados e alterações concorrentes. Sem mudanças no servidor, auth ou app instalado.

## LIVE/MESA motion v1.1 · 27/11/2026
Baseline e76ca11a. Reverter apenas o commit de motion v1.1; preservar alterações de outras frentes. Backups dos três arquivos alterados em proof/live-motion-v11/*.before.*. Sem migração, serviço ou nativo alterado.

## Contextos v1 · 27/11/2026
Baseline 724bc827; código de contexto integrado por cherry-pick da linha isolada feat/pulso-context-links-20261127. Reverter somente os commits deste piloto, mantendo trabalho alheio. Nenhuma migração remota; não apagar a chave local pulso-context-relations-v1:<uid>. Preservar fonte pelo baseline Git e dados locais antes de qualquer futura migração.

## Contexto proativo v2 · 27/11/2026
Fonte isolada 3231c4d0, integrada 47fcb4f9 sobre fe1a89e5. Reversão: reverter apenas 47fcb4f9, preservando mudanças concorrentes e dados locais/Firestore. Novos campos de relações são opcionais; não apagar storage. Mesmo processo e origem privada, sem atualização nativa. Detalhes em docs/PULSO-CONTEXT-PROACTIVE-v2.md.

## EIXO v3 / TRAMA largura · 27/11/2026
Base c50fbf29; reverter commit de EIXO v3 sem tocar dados de Tasks ou demais frentes. Sem novo motor, restart ou migração. Procedimento e limites: docs/PULSO-EIXO-v3.md.

## VÍNCULO Gmail · 28/11/2026
Fonte-base fdb57744; trabalho isolado feat/vinculo-mail-20261128. Antes da integração, manter cópias de preview-ambientes.cjs e OperationsWorkspace.tsx em .preview-private/vinculo-mail-backup. Reversão: reverter apenas commit desta capacidade e reiniciar somente o preview com .preview-private/trama-v02-launch.json, na mesma porta/origem; preservar dados locais e todos os serviços/motores. Nenhum segredo, conta Google ou dados de correio são alterados. Retirar capacidade não remove acompanhamentos locais criados pelo usuário.

## 28/11/2026 · SnappyMail status
Restore only files from .preview-private/mail-connected-backup. OAuth and volume are separate, preserved. No native app promotion.

## Bancadas como apps · 28/11/2026
Fonte isolada9221296c, base0c33656c. Reverter somente o commit integrado, mantendo dados e mudanças concorrentes. Procedimento completo em docs/PULSO-BENCH-APPS-v1.md. Mesma candidata; pacote nativo intacto.

## Navegação / descrições · 28/11/2026
Baseline d5c4e446; fonte353eff76 integrada c1fe9ecd. Reverter apenas c1fe9ecd, preservando alterações de outras sessões e dados locais. Não restaurar a árvore inteira nem apagar armazenamento. Descrições centrais; slot applications opcional; mesmos IDs de vistas. Candidata retomada em3115 após comprovar ausência de listeners3115/33115, com ambiente protegido preexistente; nenhuma credencial exibida ou alterada. Processo gerenciado amber-wharf, origem privada44989 preservada. Nativo/motores não alterados.

## VÍNCULO · email v2 · 28/11/2026
Baseline fa51e2bb. Nova bancada e adaptador em commit isolado; preservar os rascunhos locais e dados do motor. Backup do manifesto e snapshots dos objetos remotos antes de modificar os drafts. Reverter commits de interface/API; restaurar somente rascunhos alterados via API com revisão comprovada. Não apagar campanhas, contatos, volumes, credenciais ou dados pessoais. Origem privada mantida, nativo e função pública preservados.

## CORRESPONDÊNCIAS · corte de integração autorizado 28/11/2026
- Um teste de envio exclusivamente para Fe; campanha1 permanece rascunho, sem ativação da lista.
- Antes de aplicar: backup protegido do config/local.php do Mautic e do vhost FIO. Não copiar segredos para Git.
- Reverter ingresso: remover somente o bloco /correspondencias/ do vhost FIO, nginx -t e reload. Não alterar rotas Matrix/FIO existentes.
- Parar/desabilitar somente pulso-autoresponder-public.service e pulso-autoresponder-source.timer; preservar os dados de reconciliação e recibo de envio para impedir repetição.
- Restaurar config Mautic protegido (transporte null), limpar apenas cache prod do Mautic; desconectar web da rede pulso-autoresponder-egress. DB permanece na rede interna.
- Não repetir teste já submetido. Ler journal e Gmail/estatística nativa antes de qualquer nova ação externa.

- Recibos v2: docs/PULSO-VINCULO-v2.md e proof/vinculo-v2. Backup protegido confirmado em /root/backups/pulso-autoresponder-20261128. Preservar journal recebido e consentimentos ao reverter. Intervalo da reconciliação vigente: 30 s, AccuracySec=1.

## WEB UX 28/11/2026
Baseline0dcdeb88. Reverter o commit f14a763f/equivalente integrado para restaurar BrowserMesaPanel e rótulos LivePage. Preservar localStorage v1, perfis e estado remoto. Nenhum runtime ou CSP/CORS foi alterado.

## WEB runtime 28/11/2026
Correção de origem privada fontea7ea5104/integrada c7c59d1f. Backup e procedimento em docs/PULSO-WEB-RUNTIME-v1.md. Restaurar ponte e script de preview de .preview-private/web-runtime-backup; reiniciar só ponte/preview, mesma origem e ambiente protegido. Chromium/perfis/contas/volumes preservados.


## Lab voz · 28/11/2026
Baseline 24f52f48; reverter apenas commits 061841d4, 75176acf e o recibo subsequente de voz, em ordem inversa. Preservar alterações concorrentes; nenhum serviço ou app nativo foi trocado. Detalhes em docs/PULSO-LAB-VOICE-REPAIR-v1.md.

## Presença social · 28/11/2026
Baseline 914263b2. Correção isolada 54670551: classificação social única para roteamento e reprodução. Reversão seletiva pelo commit integrado, preservando os demais ajustes. Diagnóstico/provas em docs/PULSO-PRESENCE-SOCIAL-AUDIO-v1.md. Nenhum serviço, app nativo, volume ou gravação comum alterado.

## 28/11/2026 · latest-entry / LIVE gesture / sequential navigation
Baseline lab 74ca4108. Feature 447ae9f1, worktree fix/live-reading-motion-20261128.
Revert only the feature commit; do not restore the whole tree or touch Presence/runtime/services. Before-images: /root/proofs/pulso-live-reading-motion-20261128. No data migration, native installation or external publishing.

Refinamento v1.4 de movimento: reverter somente 59d9a4cd para voltar aos tempos de v1.3; preservar os ajustes de última mensagem, gesto e portal. Retorno de Fe pediu menos vazio e blur finito; não restaurar filtros/loops legados.

## Cópia/seleção e aviso de vínculo · 29/11/2026
Baseline e5826107; reverter somente 3cd8451c e preservar armazenamento de vínculos/contextos. Fonte integrada no lab existente, sem reinício/instalação.


## Presença contexto · 29/11/2026
Corte ac233ee9; baseline51b979e5. Backup seletivo .preview-private/presence-context-20261129-backup e variáveis privadas preservadas. Reverter só esse corte; reiniciar só a prévia usando runtime-env.json, sem mudar origem, dados ou apps. Ver docs/PULSO-PRESENCE-CONTEXT-REPAIR-v1.md.


## Presença e relay factual · 29/11/2026
Baseline3d380201; cortes ea7598c6 e5f7e17e1. Reverter apenas estes diffs, preservando trabalho paralelo. Adapter anterior e recibos em /root/proofs/pulso-presence-relay-20261129. Detalhes docs/PULSO-PRESENCE-RELAY-FACTS-v1.md. Não reiniciar serviços nem alterar app instalado como parte da reversão sem mandato.


## WhatsApp direto · 29/11/2026
Baseline2f88f7c2. Reverter commit de integração5eab0808 equivalente e reiniciar apenas a prévia com ambiente anterior preservado em /root/proofs/pulso-presence-silence-20261129/preview-environment.json (0600). Preservar alterações paralelas e origem; Gateway/worker/sync/app instalado intocados.

## 29/11/2026 · aviso único da Presença
Corte71f3925f, baselinee12c43ba. Backup seletivo: .preview-private/presence-cue-20261129-backup/manifest.json. Reverter somente este commit; preservar alterações anteriores de ROLLBACK e demais arquivos. App instalado e serviços não alterados.

## Presença compacta · 29/11/2026
Baseline82683494; fonte444366c8. Backup seletivo .preview-private/rollback-presence-workspace-20261129. Reverter somente o commit de integração desta fonte (git revert), preservando alterações concorrentes; não restaurar repositório inteiro. Mesma candidata3115, HMR, sem restart ou troca de origem.

## EIXO OpenTodo v1 · 29/11/2026
Commit7cbc8f38. Backup pré-promoção em proof/eixo-opentodo-v1/rollback. Reverter somente os14 arquivos deste commit, preservar fontes Tasks/Notion/Twenty e dados privados OpenTodo. Reiniciar apenas candidata com .preview-private/crm-felipe-runner.json; não mudar origem nem portas. Ver docs/PULSO-EIXO-OPENTODO-v1.md.

## 30/11/2026 · Presença/MESA/eco
Baseline 67d6c37b; fonte 3695f09f. Reverter seletivamente o commit integrado deste corte, preservando outras frentes e este ROLLBACK com edições prévias. Ponte WebRTC local, critério sem tamanho para MESA e contexto da última entrega. Sem restart de serviço, instalação nativa ou publicação. Detalhes/provas: docs/PULSO-PRESENCE-MESA-ECHO-v1.md e /root/proofs/pulso-presence-mesa-echo-20261130. Acústica física não homologada.

## Minimalismo · 30/11/2026
Baseline 7bb1e809; fonte 249b508f. Reverter apenas o commit de minimalismo para restaurar cores, divisórias, textos e animação ociosa. Preservar alterações alheias, dados, IndexedDB e origem privada. Produção pública e aplicativo nativo não alterados. Contrato em docs/PULSO-MINIMALISMO-v1.md.


## EIXO fluxo real · 30/11/2026
Código e regressões: commits 776dd077/cabe569c; detalhes docs/PULSO-EIXO-REAL-FLOW-v1.md. Backup SQLite coerente em /root/proofs/pulso-eixo-flow-20261130/bindings-before.sqlite. Metadados são aditivos. Reverter apenas commits deste corte, preservando mudanças concorrentes; não restaurar banco inteiro após novas tarefas. Ponte local eixo-bridge pode ser relançada com código anterior, sem segundo escritor nem troca de motor/credenciais.

## 30/11/2026 · áreas, avisos e gestos
Baseline candidata b456b22b. Reverter somente commits de feat/pulso-context-gestures-20261130; sem reiniciar motores. Preferências de banner são aditivas em pulso_notification_preferences por uid e ignoradas pelo cliente anterior. Antes de classificar áreas, guardar ambienteIds/originAmbiente existentes em /root/proofs/pulso-context-gestures-20261130/areas-before.json. Reversão de dados deve comparar a associação atual com a aplicada; não sobrescrever ajustes humanos posteriores. Nenhuma sessão, tarefa ou documento é migrado. Ordenação manual das tarefas é local por conta/Ambiente/contexto; mudança de coluna usa revisão canônica do motor. Nada enviado por WhatsApp nesta rodada.
