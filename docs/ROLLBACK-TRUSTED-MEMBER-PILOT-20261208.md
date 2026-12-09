# Reversão · piloto confiável Sara · 08/12/2026

Baseline `1d59c175a4574db2a9abc7bde3cf2a7a62d4f2c7`. Esta branch não foi ativada. Nenhum dado canônico, serviço, Rules, credencial ou frontend foi alterado.

Antes de integração, basta não montar os novos handlers nem aplicar o guard candidato; a fonte anterior permanece disponível no baseline. Depois de uma promoção autorizada, a integradora deve preservar o artefato/serviço/Rules anteriores e aplicar um revert do commit desta branch sobre a linha final, recompilar e provar owner intacto. Não apagar sessões/mensagens compartilhadas criadas durante o piloto: preservar histórico e IDs; eventual suspensão de acesso exige operação canônica de membership, nunca delete em lote ou retirada silenciosa de identidade.

Não copiar o guard candidato inteiro sobre runtime que mudou. Comparar `base-sha256.txt`, revisar o patch e integrar somente o ramo específico de membro. A restauração do frontend MESA não pertence a este patch e não deve ser revertida por associação.
