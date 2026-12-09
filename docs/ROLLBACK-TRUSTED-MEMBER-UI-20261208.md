# Reversão · piloto confiável de conversa e autoria · 08/12/2026

Base: 1d59c175. Recorte frontend interno, sem publicação/Rules/serviços por este commit. Remover este commit ou recompilar a base devolve membros à tela de documentos. Não revogar memberships nem apagar sessões/requests/documentos para reverter UI.

Integração exige backend trusted-pilot+API client-sessions e Rules que aceitem leitura somente de profileId+sharedWithMembers. O frontend não concede autoridade: sessão, actor, binding e modelo são definidos pelo servidor. Não publicar este commit desacompanhado de seus consumidores.

Autoria: actor canônico por request; autor legado owner-only permanece Fe; registro compartilhado sem actor exibe pessoa, sem usar o usuário atual para reautoria. LIVE/split/contextual usam mesmo componente. Estado de leitura de membros fica local, sem tocar read_status global de Fe.

Limites conhecidos: extração/anexos de membros não herda a rota owner; mutation de conteúdo nas bancadas exige seus próprios consumidores autenticados. Chat comum conserva casca e compositor, mas este commit sozinho não homologa todos os motores, voz física ou apps instalados.
