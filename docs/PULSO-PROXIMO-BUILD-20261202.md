# Preparação do próximo build · 02/12/2026 · v1.0

Fe pediu acumular ajustes para fazer build em breve. Estado: lista de preparação, sem disparo de build ou publicação. Instalações de bastidor autorizadas posteriormente são registradas abaixo. Revalidar origem/commit e provas antes de congelar a release. Datas/estados abaixo referem-se aos recibos existentes, não a novos testes desta pesquisa.

## Pacote a reconciliar

| Item | Estado conhecido | Condição antes de entrar no build |
| --- | --- | --- |
| Paridade solo/split | Candidata a77764f9/0832d120, recibo de11 verificações | Manter renderizador/projeção comuns e repetir regressões no SHA final |
| Ritmo móvel do chat | Candidata809c016f, larguras320/390/430/1440 conferidas | Validar junto das novas entregas; teste físico não inferido |
| LASTRO Business | Relatório nativo292aaf85; dados de demonstração; privacidade | Preservar escopo/fonte; não apresentar finanças reais |
| Configuração dos motores | Partida corrigida, recibo705a71f5; iMac conferido | Garantir runtime/configuração além do frontend; base de serviço transitória não prova reboot |
| Entrega exata + MESA | Contrato v1.1 aprovado para todas as bancadas presentes/futuras | Implementar camada comum e inventariar cobertura pelo registro central; não marcar pronto por documentação |
| Folheto FORMA | Correção source-id em outra conversa, alterações locais em curso | Recuperar commit/recibo e validação antes de absorver; escritor único |
| Voz empacotada | Correção espeak-static-pool-v1 local nos Macs; fontes na candidata | Provar bibliotecas, Python.framework, modelos, assinatura e pacote CI; código não basta |
| Dock esmaecido | Pendência anterior sem fechamento comprovado nesta rodada | Recuperar teste/correção, não inferir resolução |
| Estudo OpenDesign/nexu | Curadoria documental concluída | Não incluir dependências/serviços novos automaticamente; canária separada se adotada |

## Fechamento da release

1. Reconciliar main, candidata, alterações paralelas e módulos de runtime, sem publicar histórico privado nem copiar segredos.
2. Congelar SHA, lista de funções, limitações e provas. Repetir gates aplicáveis no mesmo SHA.
3. Validar entrega exata + MESA por objeto e por bancada, incluindo recarga/contextos/rascunhos. Cobertura ainda pendente deve permanecer explícita.
4. Gerar artefatos nas arquiteturas efetivas dos destinos e verificar CI/headSha/manifesto/checksum/assinatura e recursos de voz. iMac/Pro Intel; não presumir arquitetura do Air sem conferir.
5. Promoção e instalação são etapa posterior, com prova no cliente e reversão. O pedido atual não dispara esses efeitos.

Referências: PULSO-CANDIDATE-ALIGNMENT-v1.md; PULSO-ENTREGA-EXATA-MESA-v1.md; PULSO-OPENDESIGN-ECOSSISTEMA-v1.md; recibos de02/12 em memória e fontes Notion.

## Capacidade de bastidor instalada após pesquisa
Motion Package 0.2.0 instalado e testado no Gateway; não adiciona dependências ao frontend/app. Importador contextual MESA/FORMA/RITMO continua pendente e deve seguir o contrato universal de entrega. Nenhum estúdio externo entra automaticamente no build.
