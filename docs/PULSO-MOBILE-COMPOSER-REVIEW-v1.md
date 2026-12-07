# Compositor e navegação móvel · 07/12/2026

Origem: Fe não conseguia escrever no celular (MENA/TRAMA), apesar da prova anterior de `fill()`.

## Diagnóstico e corte

- Reproduzir entrada pela bancada real, não apenas `bench=trama`: esse parâmetro isolado pode deixar o dock aberto e o compositor deliberadamente inerte.
- Na base publicada 5bf674d9, Chromium e WebKit WPE autenticados aceitam toque/foco/escrita no textarea preciso. Isso não comprova Safari/iPhone físico.
- O textarea vazio não tinha nenhuma indicação e tinha apenas 36 px; o espaço entre controles, visualmente parte da escrita, não focava o campo. Agora há indicação curta, altura mínima móvel de 44 px e foco síncrono no gesto no espaço vazio, necessário para teclado iOS. Botões, texto selecionável e edição preservam seus gestos próprios.
- Em ProductionBench, a biblioteca sobrepunha o seletor móvel de vistas. O seletor agora reserva a faixa do botão, mantendo todas as opções.
- A biblioteca móvel só podia ser dispensada pelo mesmo botão encoberto ou Escape. Agora tem fechar explícito por toque com restauração de foco. Nenhum objeto, vista ou instrumento foi removido.

- A consulta inicial da FORMA WEB usava a mesma trava das gravações e impedia abrir outra bancada enquanto a fonte não respondia. A guarda agora permite sair de inicialização sem edição, mantendo a trava durante escrita e preservando salvamento de rascunho.

- A inicialização do FilmCraft criava um input de texto oculto fora da tela que tomava foco depois do toque no compositor. O canvas sozinho era inerte, mas o input irmão não. O motor agora nasce dentro de um host inteiramente inerte; controles visíveis da PULSO continuam usando a mesma API no mesmo documento. A guarda de foco também exclui todos os descendentes desse host.

## Provas

Artefatos da rodada: `artifacts/pulso-mobile-composer-hit-20261207/` no workspace operacional. Script autenticado: `agents/forja/tmp/mobile-composer-regression.cjs` (Chromium/WebKit, candidata compilada ou origem oficial).

Build: `next build --webpack` (Turbopack não aceita o symlink de dependências do laboratório). Gates de glifos/voz aprovados. Estado final dos percursos e capturas nos recibos da rodada; resultados de Safari físico não podem ser inferidos deles.

WebKit roda no Gateway com bibliotecas extraídas em laboratório privado, sem instalação global ou alteração de serviços. Não é Safari iOS.

## Reversão

Reverter o commit desta correção restaura os quatro arquivos de UI. Não há alteração de dados, runtime, sessões, gravação, credenciais ou publicação neste corte. A integração e promoção ficam com Lótus; alterações de dados não exigem build Tauri, mas este frontend empacotado só muda com artefato nativo correspondente.
