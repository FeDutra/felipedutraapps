# iPhone · minimalismo v1 · 01/12/2026

Fe rejeitou a densidade da web oficial 0.1.4 no celular e relatou colisão da orbe com o menu do LIVE. Mandato: aplicar pulso-minimalismo à versão iPhone, reduzindo informação ao máximo sem retirar funções. A confiança de certificado/voz no Air continua pendência independente.

## Corte web

- Cabeçalho móvel em uma linha: conversas, orbe no LIVE, Ambiente, agentes e mais opções. ARCA, web e tema ficam em mais opções; nenhuma dessas capacidades é removida.
- Orbe do LIVE com área de toque de 44px e membrana dimensionada ao mesmo centro. A âncora fica no cabeçalho, não sobre mensagens. Presença imersiva conserva a mesma instância e a geometria própria.
- Bancadas: nome/glifo em uma linha, acervo à esquerda e ferramentas à direita da vista atual. Seletor nativo de vistas substitui a faixa extensa de abas. Painéis continuam montados.
- Conversa da bancada recolhível, rascunho mantido. Gravação, transcrição, envio e anexos pendentes impedem o recolhimento automático. Acompanhamento real permanece acessível, voz não é desmontada. Pedidos preparados pela bancada abrem o compositor.
- Opções de modelo, máquina e vínculo contextual recolhidas no compositor móvel; texto e áudio continuam imediatos.
- EIXO: indicadores em resumo expansível; próximas tarefas aparecem primeiro. Desktop conserva suas três colunas e abas, sem reduzir capacidade.
- Mesma casca para Business, Self, Studio, Home e Out; nenhuma cópia de dados por Ambiente.

## Verificação e limites

Provas privadas em /root/proofs/pulso-iphone-minimal-20261201. Validar toque por hit testing, 320/390/430px, acervo/mesa/ferramentas, troca de vistas, rascunho, oito bancadas e desktop. Voz é simulada nos testes de interface; Safari/iPhone físico e aceite estético de Fe são separados. Não declarar isso como revisão de voz nem atualização de Tauri. Sem mudanças de motor, credenciais, fontes, publicação social ou rotinas.

Reversão: baseline 4d07b639, Hosting 98c7837398df8fa7; ver ROLLBACK.md. A publicação web deste reparo segue o mandato da promoção em curso, sem nova instalação nos Macs.

## Revisão v1.1 · menus e compositor · 01/12/2026
Feedback físico de Fe: sanduíche fora do LIVE, leitura ruim nos dois menus, placeholder grande e compositor baixo. O sanduíche agora pertence somente ao LIVE expandido. Ambos os menus usam MenuLens: portal no body, backdrop-filter diretamente na superfície, pigmento do tema a 12%, sem pseudo-lente dentro de animação/filtro ancestral. Escape, foco contido, retorno ao acionador e controles de fechar nomeados. Ações secundárias usam click, incluindo teclado e toque.

No móvel, placeholder13px com campo16px para evitar zoom automático; respiro inferior24px + safe-area. Painéis/agentes e contexto preservados. Provas em /root/proofs/pulso-iphone-lens-20261201; emulação autenticada não é homologação de Safari/iPhone físico. Somente web, sem mudança nos aplicativos dos Macs.

O artefato otimizado também removia a propriedade padrão backdrop-filter quando pareada com o prefixo WebKit. MenuLens preserva ambas no estilo do elemento; prova no artefato final, não apenas no servidor de desenvolvimento.
