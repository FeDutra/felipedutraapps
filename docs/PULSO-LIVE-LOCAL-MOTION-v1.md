# LIVE · movimento local e entrada manual

Decisão Fe03/12/2026. Fonte do corte: 125ec645a91e5a4f721b70b780d38c795cf93bad. Integrado na candidata privada com preservação da entrega exata anterior; não é promoção oficial/nativa.

Chat, split, MESA, navegador e menus mantêm shell visível, sem fade/blur global. Painéis movem localmente, com blur finito; abas recolhidas recebem clique e foco do LIVE segue o commit local. Troca de Ambiente e escolha do mesmo Ambiente entram no dock, sem iniciar Presença/microfone. Presença manual permanece. Cabeçalho móvel e posição da Orbe preservados; LIVE no Studio em estudo e rearranjo da Orbe adiado.

Provas da fonte isolada: build + testes de contrato/voz e UI autenticada, revisão v1.5-local-panels;7 gestos locais sem fase global, sem mudança de opacidade/filtro;0chamadas automáticas ao microfone; rascunho restaurado. Prova da candidata integrada: consultar recibos em artifacts/pulso-operating-rhythm-20261203 no workspace operacional. Não equivale a teste físico de iPhone/Tauri ou aceite humano.

Reversão: backups e SHA anteriores dos2arquivos em candidate-before/source.json no mesmo diretório de recibos. Restaurar somente após conferir hashes atuais contra candidate-integration-receipt.json; preservar edições posteriores e alterações prévias do checkout. Nenhum dado, schema, serviço ou runtime de voz mudou.
