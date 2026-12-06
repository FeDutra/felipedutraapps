# Reversão ANX-01 · 04/12/2026

Base publicada: f57192a92a5113c13a1440c2346a210291189fd8 (0.1.7).

Esta alteração é frontend, sem migração nem atualização de documentos. Reverter o commit deste hotfix e reconstruir/republicar a base autorizada, ou restaurar o release Hosting anterior pela coordenação. Não alterar runtime/Storage/credenciais. Apps instalados não são atualizados por esta mudança.

Bytes originais, identidade e cronologia de anexos não mudam. O renderer usa cópia em memória e é destruído ao fechar. Bibliotecas vendorizadas e WASM saem junto da reversão do commit.
