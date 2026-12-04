# ANX-01 · visualização e salvamento

## Causa

Unidade PDF/imagem saía do componente compartilhado e caía em preview legado. O PDF legado combinava iframe com fallback permanente sobreposto e quatro links cross-origin target=_blank; download não obrigava salvamento. O viewer de grupos restaurava estado de abertura ao carregar histórico. Seleção de arquivos não limpava input.value; reescolher o mesmo arquivo não emitia change. Botão enviar ignorava bandeja sem texto. Bandeja e upload usavam contextos diferentes no split.

## Mudança

- Unidade, grupo, links legados e preview de entrada reutilizam um viewer em portal, fora de filtros/transformações do histórico. Não restaura modais por recarga.
- PDFium WASM via clawpdf0.3.2 já disponível no host, copiado com MIT/avisos/proveniência/hashes, carregado em worker local somente ao abrir PDF. Uma página por vez, limites6MP e largura1600, anterior/próxima, texto acessível; original preservado. Sem CDN, iframe ou execução de conteúdo PDF.
- Original preparado ao abrir. Download por blob já pronto, sem nova aba. Compartilhar chama Web Share sincronamente no gesto quando canShare(files), sem claim falso de salvamento. Cancelar não dispara fallback/popups. Conjuntos geram ZIP único com nomes desambiguados; falha de um arquivo interrompe preparo e é exposta, sem pacote parcial silencioso.
- Seletor reseta value; aceita reseleção. Bandeja identifica conversa alvo do compositor/split e preserva outras conversas ao enviar. Enviar habilitado para anexo sem texto; remover acessível ao toque.
- Contrato compartilhado beneficia os cinco Ambientes sem misturar dados.

## Limites

Este corte não conclui ANX-01 inteira: reload da bandeja, matriz completa de formatos, acervo, nativo Tauri/SaveDialog e aparelhos físicos continuam independentes. Emulação não homologa iPhone físico. Runtime/transcript recovery não foi modificado aqui.

Provas de UI autenticada e promoção são responsabilidade da coordenadora; não são presumidas por este documento. Script test-attachment-ux-browser.cjs cobre renderer e gesto de salvar; test-release-reliability/test-conversation-parity protegem contratos existentes.
