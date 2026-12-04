# Imagens de conversa · ANX-01 · 04/12/2026

## Correção

O active_message derivado guardava o mesmo anexo da resposta canônica. A projeção já ocultava seu texto por originRequestId, mas ainda mostrava seus anexos: uma segunda mensagem apenas com a mesma imagem. O seletor compartilhado agora aplica a mesma regra, preservando integralmente os registros.

LIVE solo/split usam MessageAttachments em vez de cópia própria por tipo. O visualizador compartilhado oferece ampliar/reduzir, ajustar à tela, duplo clique, arraste e pinça. O original preparado conserva nome e bytes e nunca passa por WEB. Links com atributo download não são capturados pela navegação web. Markdown com imagem e anexo equivalente não cria segunda miniatura; imagem markdown vinculada abre o mesmo visualizador.

No nativo f57192a9, o botão download era um link HTTP com atributo download. O capturador global de links ignorava esse atributo e abria WEB. A web 64725017 já havia substituído o modal por AttachmentViewer, mas não oferecia zoom e mantinha a duplicação de projeção.

## Prova

- scripts/test-conversation-parity.cjs: regressão do active_message derivado, fonte canônica e mensagem proativa independente.
- scripts/test-image-ux-browser.cjs: imagem única, abertura sem WEB/pop-up, zoom, arraste, reset, bytes/nome do download e Escape em desktop e toque emulado.
- scripts/test-attachment-ux-browser.cjs: páginas PDF, download e gesto de compartilhamento preservados.
- Prova autenticada na conversa Bruno, publicação e testes físicos sob custódia de Lótus. Teste de navegador não homologa salvamento do WKWebView/iPhone.

## Reversão

Baseline 64725017d8507f4f9f4d00482c5797b30e9b96dd. Reverter o commit desta correção na mesma linha de release; não tocar registros de conversa. Nenhuma migração, credencial ou configuração de acesso mudou. Artefato web não atualiza aplicativo instalado.
