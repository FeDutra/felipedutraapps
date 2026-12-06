# Perfis de negócio · piloto Sara v1

06/12/2026. Mandato: candidata privada, Business + Studio, todas as capacidades. Não é release dos apps nem convite à cliente.

## Contrato

- Perfil é o contexto do negócio; Ambiente é a vista; bancada é ofício; projeto/peça conserva sua identidade.
- Fe conserva cinco Ambientes e seus registros legados. Sara Perondi / Escola das Visionárias recebe Business e Studio, sem limites comerciais de agentes, skills ou ferramentas.
- Persistência canônica: `workspaces/felipe_dutra/pulso_client_profiles/sara`. Configuração mínima versionada: negócio, voz/identidade (hipótese revisável), pessoas/papéis, objetivo e notas das fontes.
- Área inicial Business: ESTRATÉGIA E MARCA, COMERCIAL E CAMPANHAS, OPERAÇÃO E FINANCEIRO. É ponto de partida editável, não catálogo obrigatório para todas as empresas. Studio não ganha taxonomia própria de áreas.
- Sessões novas `client_sara_*` em `pulso_sessions`, com `profileId`, contexto próprio e destino de runtime exato. Sessões dinâmicas recebem o mesmo `profileId`; o prefixo sozinho não autoriza uma API.
- A conversa antiga `trabalho_sara-perondi` permanece referência histórica; não é reutilizada como runtime do perfil. `pessoas_sara-cliente` não é importada.
- EIXO vincula o projeto existente `3d793387-0793-8b60-a082-fae4d82b8b72`, sem cópia. Novos projetos criados no perfil recebem vínculo canônico. O recorte valida projeto/tarefa antes de operar.
- Sources são links pertinentes, não cópias das páginas ou da memória Fe. Credenciais, Meta, bancos e emissão fiscal continuam a associar/verificar no negócio; não são herdados por haver capacidade disponível.

## Navegação e continuidade

Cabeçalho `[ fe ]` / `[ sara ]`; perfil abre seletor e configuração, não troca a bancada por uma nova arquitetura de abas. O deep link usa `?client=sara` na mesma origem privada. A escolha fica no servidor, e a URL explicita contexto por janela. Uma janela não troca silenciosamente as outras.

Trocar perfil preserva os rascunhos de texto e as guardas das bancadas; encerra a sessão de voz que pertence ao contexto anterior. Gravação ou anexo ainda pendente impede a troca e conserva o material. Configuração com edição pendente oferece salvar, continuar ou descartar somente a edição local. Navegação, split e vínculos locais têm namespace por perfil; conversas/objetos continuam identificados por contexto.

## Integração

A candidata oferece `/api/pulso/client-profiles` por autenticação Firebase pessoal de Fe. O seed é idempotente e não sobrescreve perfil existente. Salvamento exige revisão-base; conflito não descarta edição.

`workbenchFetch` inclui `X-Pulso-Client-Profile`. A fronteira HTTP lê o perfil canônico e confirma `pulso_sessions/{contextId}.profileId`; rejeita contexto de outro perfil. APIs já contextuais reutilizam escopo. Adaptadores pessoais globais não são apresentados como contas do cliente: precisam de associação própria. A transcrição de áudio permanece binária, sem reinterpretar como JSON.

Presence knowledge do perfil lê setup, fontes vinculadas e histórico da sessão nova. Não faz bootstrap com USER/SOUL/pessoas Fe; busca Notion fica nos vínculos e memória nos dados do perfil. A lane Web usa o serviço remoto existente, não exige Mac. Navegador ainda precisa de HTTPS, login, permissão de microfone e gesto para áudio; comportamento do Safari/iPhone físico não é comprovado por emulação.

Requests conservam fila canônica `pulso_requests`, com `profileId` no topo e envelope de dados `clientProfile` (também no contexto). O runtime precisa validar o registro server-side, não tomar o envelope cliente como permissão. Patch de runtime é coordenado separadamente pela Lótus.

EIXO: motor v1.13 anuncia `profileExecution`. O dispatch de cliente valida vínculo de projeto, cria sessão de especialista e request com `profileId` na mesma transação. Sem esse motor efetivamente carregado, a API conserva planejamento/edição e retorna pendência explícita para disparo/programação; não presume atualização por haver código no checkout. Novos lembretes de perfil permanecem pendentes de associação própria, especialmente canais externos.

## Limite desta versão

`owner-pilot` é propositalmente explícito: Fe operando o cliente na conta de Fe. Não equivale a isolamento multitenant. As regras Firestore existentes e a topologia runtime/serviços compartilhada não foram substituídas. Nenhum convite, conta cliente, VPS, assinatura, nova credencial, publicação ou mensagem a terceiro foi criado por esta implementação.

Os registros `client_*` de áreas/sessões e os pedidos com `profileId` permanecem em coleções compartilhadas. Apps instalados e a web oficial antigos não receberam esta filtragem e podem exibi-los nas listas pessoais. Portanto a segmentação deste piloto vale para a candidata atualizada, não para todos os consumidores; não promover nem reverter para um frontend sem o filtro supondo isolamento universal.

## Caminho de produto para a VPS do cliente

Pacote comum versionado: interface, agentes, catálogo de skills, contratos, adapters e migrações. Pacote privado do cliente: perfil, membros/permissões, fontes, projetos, arquivos, referências protegidas, histórico, parâmetros dos motores. Separar código/competência comum de dados/segredos. Cada instância precisa de autenticação própria, isolamento de coleções/armazenamento e conectores, backups/restauração, limites medidos e faturamento explícito. Crescimento de volume não deve copiar indiscriminadamente o workspace de Fe. Nenhuma infraestrutura foi provisionada nesta etapa.

## Hipóteses adiadas

- Allume/canvas: camada futura de planejamento e experimentação no Studio, com itens vinculáveis a LASTRO e outras bancadas. Não implementado.
- Abas/pilhas laterais: referências não aprovadas; aprofundamento visual adiado.
- Despertar, Murilo e Dani: próximos perfis, não seeds automáticos.

## Evidência técnica

`node --test scripts/client-profiles.test.cjs`: escopo canônico, contexto falso/legado rejeitado, contas globais não herdadas, EIXO delimitado, bootstrap/memória sem fontes pessoais e bytes de áudio preservados.

Typecheck global mantém a dívida preexistente; comparar `/tmp/pulso-profile-baseline-tsc.txt` e candidato normalizando linhas. Build webpack é necessário em worktree com node_modules compartilhado: Turbopack rejeita symlink fora da raiz. Publicação e prova no navegador pertencem ao recibo da Lótus, não são presumidas deste documento.

## Correção de continuidade · 06/12/2026

O guard de troca de perfil persiste o valor atual do compositor, não o ref legado alimentado principalmente por voz. Digitação manual também sincroniza esse ref. O teste de ida/volta entre Fe e Sara deve verificar conteúdo e chave de contexto em cada etapa, sem enviar mensagens e sem apagar rascunhos autorais.

## Voz e relay legado

A lane persistente usa `presence-knowledge-api`/pedido canônico. O atalho antigo `quickRead` do relay ainda conhece contas globais do proprietário. O cliente bloqueia o envio desse atalho em perfis de cliente (`allowLegacyQuickReads=false`); na lane antiga, o resultado indisponível prossegue pelo pedido canônico com contexto. Acrescentar `profileId` aos argumentos não resolveria o servidor antigo, que o ignora. Não houve alteração no serviço relay; sua segmentação server-side permanece requisito para acesso independente de clientes.
