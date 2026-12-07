# Perfis e entrada · 07/12/2026

## Mandato

Fe reportou falha ao trocar perfil e lente sobreposta ao texto, pediu glifo ativo em vez de “atual” e entrada web branca/minimalista. Compartilhamento restrito aos dados de Sara é tratado separadamente na integração; esta revisão visual não concede acesso.

## Frontend

- ContextGlass amostra o backdrop no elemento da lente, com propriedades padrão e WebKit inline preservadas na minificação. O pseudo-elemento foi desativado somente nessa lente de contexto. O tratamento vale para todas as larguras; a cor acompanha o tema e a restauração de foco não desloca o histórico.
- Menu de perfis conserva ação confirmada pela API, guarda de rascunhos/gravação e estado acessível. Perfil ativo recebe check SVG monocromático, demais ficam com menor opacidade e recuperam contraste no hover/foco.
- Entrada web branca com nome PULSO/assinatura ÉDEN, botão simples de Google, foco e erro visíveis. Formulário de e-mail do desktop continua disponível. Nenhum privilégio ou autenticação foi removido.

## Reversão

Reverter os arquivos desta mudança para a base a26fe51b, reconstruir a superfície correspondente e repetir o teste. Não reverter nem excluir dados de perfis; a mudança não os migra. Hosting e Tauri são artefatos diferentes.

## Validação

O recibo frontend em artifacts/pulso-profiles-access-20261207/frontend registra provas e limites. Validação em navegador não substitui prova no WebView instalado ou no iPhone físico.
