# PRUMO · instrumentos contextuais · piloto v1

06/12/2026. Mandato de Fe: primeira versão imersiva com ferramentas flutuantes que abrem opções e ações no trabalho. REG-02 45964de1-ccf0-8b55-b05a-ed49ae0054b0 permanece aberta para a revisão universal.

## Corte

PRUMO documentos mantém acervo/aplicativos à esquerda, registro em foco no centro, instrumentos à direita. No móvel, a mesma anatomia usa os painéis existentes e instrumentos junto ao trabalho. Tipos de registro, estado, prazo/responsável, fonte/revisão e vínculos permanecem editáveis; salvar usa o mesmo store transacional e revisão canônica. Contagens vêm só do acervo carregado. Motor fiscal e reuniões não foram remodelados nem confundidos com integração nova.

`FloatingInstrumentDock` é componente compartilhável: cada ícone abre seus controles reais em portal, sem desmontar o editor. Escape devolve foco; clique exterior fecha só a lente. Material acompanha pigmento/blur do tema. Não cria outra Orbe, não inicia microfone, não troca voz, não apresenta animação como execução da agente.

Demonstração `prumo-demo-immersive-v1` é claramente local: conteúdo editável salvo em localStorage por titular/contexto, com revisão e proteção contra sobrescrita concorrente. Nunca entra em Firestore ou nos números do acervo canônico. `com PRUMO` prepara pedido explícito na conversa, com objeto/edição/revisão e indicação de demonstração quando aplicável; não envia nem alega execução automática. Ação viva de agente sobre objeto canônico continua no seu contrato dedicado.

## Retomada e entrega

`PrumoWorkspace.requestedRecordId` abre o registro demonstrativo se solicitado. O consumidor LivePage deve resolver a rota exata `?bench=prumo&prumo-record=prumo-demo-immersive-v1` na candidata após hidratar contexto. Implementação da rota e prova autenticada pertencem à integração FORJA, não a este commit. Não emitir tag MESA genérica como se houvesse preview exato deste registro. Apps instalados/Hosting não herdam piloto.

## Provas

`scripts/test-prumo-immersive.cjs` renderiza componentes reais com auth/store/motores isolados: editar/salvar/reabrir demonstração, prazo/responsável, três pigmentos, Escape/foco, preparação contextual sem envio, troca de apps e estado preservado em1280/390/320. Nenhum registro canônico escrito. `test-prumo-contract.cjs` preserva validação/revisão. Capturas e recibo em `artifacts/pulso-prumo-immersive-20261206/` no workspace; testes não provam Safari físico nem a candidata integrada.

Skill operacional: pulso-miniapp-workflows e pulso-minimalismo. Sem novo motor, instalação, credential, publicação ou promoção automática. Reversão: reverter commit do piloto; sem schema/dados canônicos alterados. Não excluir as edições de demonstração ao reverter.
