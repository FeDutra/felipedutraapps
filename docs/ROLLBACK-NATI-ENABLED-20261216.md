# Nati · bancadas e conexões próprias

Mandato explícito de Fe em16/12/2026: corrigir operação pelo perfilFe, concluir HOME/OUT, habilitar bancadasNati e conexõesGoogle/WhatsApp próprias na mesma instância. Não é criação de outro OpenClaw nem autorização para Nati controlar infraestrutura.

Baseline fonte deste corte:980a61cfd2cf29637752fd8c9a778fc164e501e3 (b885c837 + reparoHOME/OUT). Fonte/runtime anterior, unidade/launcher/env protegido e SHAWeb/App devem ser registrados no recibo fresco antes de aplicar.

Antes da promoção: salvar hashes/bytes dos módulosAPI alterados e backup da unidade oficial, sem imprimir segredos ou copiar material de credencial para artefato de release. Configuração de plugin/agente usa ativação oficial por artefato empacotado/SHA, backup e merge específico de nati; nenhum allow administrativo global. Preserve demais agentes, voz, login, origem, dados e rascunhos.

Reversão: restaurar apenas módulos/unidade alterados pelo recibo fresco e reiniciar somente serviço afetado; redeploy do bundle anterior para Hosting e restauração do appPULSO anterior pelo workflow oficial. Para plugin, reverter entrada pulso-personal-tools e tools da Nati ao backup oficial. Credenciais novasGoogle/WhatsApp ficam preservadas no keyring/store próprio, não apagar/deslogar como rollback automático. Não repetir backfill/migração de documentos.

Critério de entrega:Fe perfilFe opera sem transferência de canal; Nati/Fe-operador abrem bancadas em Ambiente vazio com contexto canônico; EIXO/VERBO não herdam fonteFe; HOME quatro chats+histórico; Google aponta só contaNati e callback legítimo; WhatsApp só storeNati e QR renderizado, autenticação depende do telefone. Só declarar contas conectadas após leitura com titular real. Web publicada e app nativo são destinos independentes.
