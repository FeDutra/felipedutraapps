# Chat e compositor · correção de Fe · 12/12/2026

Substitui deslocamentos do compositor em função da coluna. O compositor compartilhado permanece no centro geométrico do viewport, com mesma largura, independente de bancada, MESA, splits ou proporções. Destino continua explícito e acompanha conversa selecionada, sem criar um compositor por split.

Foco da conversa amplia a mesma superfície montada: conteúdo solo centralizado, conjunto de splits simétrico no viewport, sem herdar largura/left da antiga coluna; sair restaura layout e rascunhos. Sidebar continua ancorada na janela, não em ancestral transformado.

Controles gerais de foco/recolher/preset ocupam faixa própria acima dos cabeçalhos dos splits. × pertence a cada conversa; nunca sobrepor alvos clicáveis. Solo mantém um ×; último fechamento recolhe sem apagar.

LENTE do compositor é plano real com backdrop-filter inline padrão e WebKit, transparência e máscara feather. Não depender de declaração CSS que o otimizador elimina. Validar blur computado, imagem sobre conteúdo, três temas, foco, móvel e rascunhos no compilado e na origem candidata. Sem promoção automática a Hosting ou aplicativos.
