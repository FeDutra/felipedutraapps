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

## v2 · correção da referência · 06/12/2026

Fe rejeitou a v1: o empilhamento de cabeçalho, painéis, contagens e instrumentos seguia uma lógica de formulário, não a dinâmica flutuante de Freeform/Sketchbook. Esta revisão substitui a **apresentação do piloto de documentos**, sem generalizar a mudança às outras bancadas ou motores.

- A superfície é o documento: sem barra de vistas, contadores, formulário enquadrado ou painéis permanentes.
- Acervo e aplicativos abrem pelo instrumento no canto esquerdo, em lente local; retorno mantém posição/edição. O canto direito mantém saída explícita.
- Um instrumento na base revela as ações de registro, prazo, fonte e revisão em arco. Os parâmetros abrem em cápsula acima delas; fechar mantém o trabalho. Mouse, toque e Escape/foco preservados.
- Salvar permanece separado e sempre acessível; estado/erro fica discreto na base. Não há salvamento automático ou mudança no contrato transacional.
- Mesmo `prumo-demo-immersive-v1`, chave por titular/contexto, revisão e conteúdo persistido. Sem alteração do conteúdo padrão ou limpeza do localStorage.
- `PrumoWorkspace.onFocusModeChange` informa à casca integrada quando a vista de documentos está ativa. A integração pode liberar espaço de topo apenas nessa vista; motores recuperam navegação normal. Não substitui LIVE, Orbe ou voz.

Provas de componentes: 320/390/430/1280px, três pigmentos, edição/salvamento/recarga, controle de prazo, blur real, retorno de foco, recusa de revisão concorrente e ida/volta por aplicativo; altura de500px com parâmetros acessíveis. Quando field-sizing não existe, textareas usam scrollHeight com recomposição por largura, preservando leitura de60linhas e título longo; fallback simulado aprovado, sem alegação de Safari físico. Fonte/store/motores isolados para não escrever dados canônicos. Recibo em `artifacts/pulso-prumo-floating-20261207/forma/`. Prova integrada e promoção pertencem à coordenação; estes testes não homologam Safari físico nem aceite de Fe.

Reversão: restaurar componentes/styles do SHA2b74afdd e remover o consumidor da prop de foco na integração. Os registros e a demonstração local ficam intactos.

## v2.1 · refinamento explícito de Fe · 06/12/2026

Fe rejeitou os discos cinza, a identidade pequena, o salvar isolado e a pouca clareza dos aplicativos. A composição radial não constitui aceite humano. Este corte mantém a posição do conjunto: mover à direita/ao centro continua hipótese, não ação autorizada nesta revisão.

- Botões em lente: pigmento da superfície com18% de opacidade,30% emhover/ativo, blur16px real; sem preenchimento pela tinta que formava discos cinza. Cápsulas/acervo seguem material translúcido, blur24px e contorno mínimo. Alvos48px, foco e ícones preservados.
- PRUMO15px, glifo17px e app corrente “documentos” na mesma identidade, sem faixa adicional.
- “salvar revisão” fica dentro do instrumento registro, com estado alterado/salvo/rascunho visível junto ao documento; erro, busy e recusa de revisão concorrente mantidos. Nenhum autosave novo.
- Acervo explicita os quatro aplicativos existentes e sua finalidade: documentos/contratos e registros, reuniões/gravações e atas, fiscal simulado/ensaios sem emissão, conexões/serviços e contas. Não cria app/motor.
- Saída local nomeada “voltar aos agentes”; destino efetivo do callback pertence à integração LivePage, que não é alterada neste commit.

Prova: componentes compilados e vistos em320/390/430/1280px, três pigmentos, medidas dos materiais computados, controle salvar contextual, edição→salvar→reload, conflitos e motores preservados.53diagnósticos TypeScript já existentes, nenhum PRUMO; gate de glifos e contratos passaram. Altura500px e fallback de field-sizing/60linhas aprovados. Evidência em `artifacts/pulso-prumo-glass-chat-20261207/forma/`. Não comprova Safari físico, app instalado, integração final ou aceite de Fe.

A prova de salvar contextual revelou perda de foco para `body` quando o botão se torna desabilitado. Escape agora fecha a lente local também nessa condição e devolve foco ao instrumento; não captura Escape da edição de texto. O mesmo teste faz salvar→Escape→Escape em todos os tamanhos, além da persistência.
