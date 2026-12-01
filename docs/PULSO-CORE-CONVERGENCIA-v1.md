# PULSO · convergência soberana v1

Decisão de Fe, 01/12/2026. Uma PULSO, não uma experiência Core paralela. Preservar os cinco Ambientes, LIVE, voz, bancadas, MESA, dados e trabalho real. A independência passa a orientar cada incremento; não exige desligar hoje o runtime vigente.

## Domínio e fronteiras

PULSO possui identidade, agentes, áreas, sessões, memória, ferramentas, jobs, políticas, auditoria, sincronização e dados operacionais próprios. Serviços externos continuam fontes canônicas onde contratados. Modelos locais ou em nuvem são inferência substituível; executores como Codex são categoria separada. OpenClaw é adapter transitório, nunca autoridade necessária do produto final.

Instalação empresarial: licença/implantação e transferência operacional, com manutenção opcional explícita. Sem mensalidade obrigatória da PULSO é direção comercial, não promessa de custo operacional zero. Hardware, consumo de API, backups, atualizações e suporte têm responsáveis. Inferência local evita dependência de API para esse percurso; qualidade, contexto, ferramentas, concorrência e latência exigem benchmark na máquina-alvo. Tailscale é transporte, não scheduler, identidade, sync nem runtime. Homologar alternativa de rede caso soberania integral seja requisito do cliente.

## Auditoria desta rodada

- Produto publicado: linha 698d5728. sessionsService cria `agent:main:pulso:${id}`; questionReplies/formaRequests produzem `queued_for_openclaw`, handoff openclaw e openclawSessionKey; requestsService e LivePage interpretam estados/resultados do legado. Dependência real, não apenas marca na interface.
- Core existente: repositório pulso-core; linha soberana de voz faf62bd, versão 0.9.0. Identidade, event store, contratos, Foundry, provedores, outbox, conversas, importador e código de voz existem. Adaptador Ollama presente em model-adapters. Código existente não comprova paridade com bancadas e serviços atuais.
- Nesta rodada: 41 testes de core/provider harness/Foundry/conversa/identidade passaram. Incluem doubles/fakes; não equivalem a canária com LLM local, migração completa ou operação de produção sem OpenClaw.
- App instalado atual não foi convertido para Core por esta decisão. Atualização e limpeza de bundles não migram os bancos das antigas Previews; dados preservados.

## Sequência na mesma PULSO

1. Inventariar capacidades vivas e proprietários: mensagem/voz, eventos, tarefas, rotinas, agentes, conectores, arquivos, nós e entregas. Identificar canária, dependência, destino, último sucesso e rollback por classe.
2. Definir porta runtime-neutral de sessão/run/evento/ferramenta; IDs da PULSO permanecem estáveis. Particularidades do OpenClaw ficam no providerBinding/adapter. Novas capacidades não ganham dependências diretas do legado.
3. Conectar uma fatia completa da interface vigente ao Core: sessão → contexto → modelo → ferramenta local reversível → progresso → resultado → persistência → reabertura. Trocar modelo preservando identidade e histórico. OpenClaw indisponível no ensaio, não desligado em produção.
4. Integrar ferramentas, nós, memória, scheduler e sync por capacidade, evitando dois executores do mesmo efeito. Importação idempotente, checkpoint, comparação e rollback. Não copiar SQLite vivo ou credenciais entre Macs.
5. Gate de produto: instalação limpa em máquina de referência, sem pacote/processo/configuração OpenClaw. Conversar, operar ferramenta, reiniciar, restaurar backup e trocar modelo sem perder estado; provas independentes de voz, agendamento, conectores e múltiplos dispositivos.

## Limites e próximo corte

Arquitetura e direção registradas; nenhuma migração ou remoção de OpenClaw executada. Próximo corte técnico: inventário vivo + contrato de runtime no produto atual, reutilizando o Core existente. Isolamento de branch/teste é método de validação, não segunda PULSO. Não reconstruir casca nem voz ativa. Remover um fornecedor não pode remover identidade, sessão ou memória.
