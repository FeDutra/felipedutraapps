# Tela ativa durante voz web

Decisão Fe em 06/12/2026. A web deve prevenir suspensão automática durante gravação comum, reunião, Presença e escuta. Uma lease Screen Wake Lock compartilhada cobre consumidores concorrentes; TTS observa o player real (inclusive Audio desconectado do DOM), mídia em MESA e chat usa eventos reais de reprodução. Terminar uma atividade não libera a tela de outra.

A aba visível readquire ao retornar; respostas tardias após parar ou esconder são liberadas. Revogação visível tem uma tentativa automática por ciclo, sem laço contra política do sistema. Falha aparece sem interromper gravação. O botão de recuperação é gesto explícito. Nenhum vídeo silencioso, alteração de sistema ou fallback de voz é criado.

Limites: depende de HTTPS/API/permissão do navegador, aba visível, bateria e política do OS. Não impede bloqueio manual nem garante execução em background. Safari/iPhone físico requer validação real; emulação não a substitui. Tauri desktop mantém proteção nativa existente.

## Rollback

Reverter o commit deste corte ou voltar a candidata privada ao runner anterior com fonte 8d51b53ba082501608214851f1d39a2655e5a114. Manter mesma origem, login e ingresso proprietário. Nenhuma alteração de dados, billing, Hosting público ou aplicativo instalado.
