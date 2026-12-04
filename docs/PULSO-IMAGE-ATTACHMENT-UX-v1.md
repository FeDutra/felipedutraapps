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

## Salvamento macOS

`attachment_save_original` recebe somente nome-base e bytes (até 64 MB). NSSavePanel roda na thread principal dentro do processo assinado. Só depois da escolha humana a API NSData escreve atomicamente na URL concedida pelo painel; leitura de confirmação compara os bytes. Cancelar não salva, não abre WEB e não dispara fallback. Uma guarda impede duas janelas simultâneas. Não há argumento de caminho arbitrário, shell, AppleScript ou bookmark persistente.

O entitlement adicionado é apenas `com.apple.security.files.user-selected.read-write`; sandbox permanece ativo. As dependências diretas objc2/AppKit/Foundation já estavam travadas no Cargo.lock. No Tauri os bytes chegam pelo plugin HTTP existente, evitando depender de CORS de tauri.localhost. Na web, fetch/download/compartilhamento continuam iguais. O recibo de runtime informa salvo apenas após escrita verificada; bridge antiga/ausente falha visivelmente em vez de simular download.

Build e teste físico do macOS continuam necessários. Reversão: reverter este commit nativo e restaurar o bundle assinado anterior. Não retirar sandbox ou instalar permissões amplas para fazê-lo passar.
