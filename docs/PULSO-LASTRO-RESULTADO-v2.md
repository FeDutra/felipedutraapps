# LASTRO Business · resultado nativo · v2

02/12/2026. Continuação autorizada após balanço Business/Core. Escopo deste corte: leitura empresarial na candidata privada; não migração financeira nem promoção oficial.

## Fonte e semântica

ERPNext 16.61.0, relatório padrão Profit and Loss Statement, query_report.run em modo síncrono e somente leitura. Company, moeda e credencial vêm do binding autorizado no servidor. Período explícito, Date Range, sem acumulado e sem template/customização de relatório. Totais nativos na ordem versionada income/expense/profit; rótulos traduzidos não são IDs. Valores decimais preservados antes da conversão para unidades menores. Conferir consistência dos totais e conta/moeda/período das linhas; recusar relatório inconsistente em vez de inferir zero ou somar GL como lucro.

Resultado por competência, não fluxo de caixa nem saldo disponível. Contas contábeis não são contas bancárias. DRE fiscal/apuração brasileira, balanço, recebíveis e conciliação não são homologados por esta leitura.

## Contexto e dimensões

Centro de custo é referência opaca e vinculada ao mesmo proprietário, entidade, binding e company. Enumerar somente centros-folha autorizados; filtrar partidas e relatório com a mesma referência. Centro externo ou forjado é recusado. Não criar centros nem classificar registros. Troca de vista preserva fonte, mês e centro; seleção de fonte salva por usuário/escopo. Reload restaura a fonte e oculta valores novamente; período/centro não são persistidos neste corte.

## Laboratório e candidato

A candidata anterior não recebia PULSO_FINANCE_ENGINES_CONFIG: UI podia listar zero motores, embora estes estivessem instalados. Registro dedicado candidate-read-bindings.json referencia as credenciais de leitura existentes, sem copiar valores, com acesso apenas à conta canônica de Fe e dataClass=synthetic. O registro original permanece intacto. SELF mantém fonte existente Pluggy; Sure de laboratório aparece apenas ao escolher consulta aos motores.

Bancada exibe permanentemente demonstração/dados fictícios, valores ocultos de início, relatório, composição por contas e filtro por centro. Não apresentar estes números como atividade econômica de Fe. Motor real e integração real, dados sintéticos.

## Provas e limites

23 testes de contrato: escopo, acesso, decimais, período/moeda, relatório inválido/indisponível, centros estrangeiros e consistência. Prova no ERPNext instalado: empresa1000/300/700; despesas dos centros A180 e B120. Nenhum novo lançamento. TypeScript preserva49diagnósticos legados; nenhum nos arquivos alterados. Lint do componente sem erros.

Conferência bancária real somente leitura: conexão conhecida UPDATED com1conta; coletor contém guarda fixa de conta única. Não enumerou segunda conexão e não prova inexistência. Sem alteração de fonte, consentimento, cron, classificação, saldo ou projeção.

Canária autenticada e integração srv devem registrar resultado próprio em /root/proofs/pulso-business-result-20261202. Teste emulado não é Safari/iPhone/Tauri físico nem aceite humano.

Próximo corte econômico continua: inventário/catálogo negócio-produto-oferta, documentos reais de contrato/recebimento/custo, correspondências revisáveis e fonte de cada número. Não foram migrados dados reais nem fechados BIZ-01/BIZ-02. Core, Hosting, apps e serviços bancários não fazem parte deste corte.

Skills operacionais: financial-reconciliation-operations e pulso-miniapp-workflows. A operação humana usa LASTRO no Business, não a interface administrativa do fornecedor.

### Canária local concluída
13 verificações autenticadas passaram: origem/sessão, identificação sintética, privacidade, totais nativos, filtro de centro e GL, seleção entre vistas, quatro larguras e recarga com privacidade restabelecida. Zero exceções de página. Conferência na origem srv ainda será registrada separadamente.

### Entrega na candidata srv verificada
Fonte292aaf85 na origem privada vigente.13verificações autenticadas passaram novamente, incluindo recarga/reabertura com valores ocultos; zero exceções. Requisição da API sem autenticação recusada401. Registro sintético ativado apenas no runner candidato; processo anterior substituído preservando ambiente/origem e portas. Canária auxiliar encerrada. Oficial permanecebe3a3106/0.1.5; apps/Core intocados. Patch das duas alterações financeiras preexistentes preservado por SHA-256 idêntico. Tentativas anteriores com timeout de navegação/hidratação preservadas; ensaio final esperou o controle real de saída da Presença, sem alterar o produto para acomodar teste.

### v2.1 · registro perdido ao reiniciar a candidata · 02/12/2026

Fe reportou bancada vazia após a entrega. Reproduzido na própria aba autenticada do Arc no iMac: nenhum motor configurado. O runner havia sido substituído às 13h51 (São Paulo) pela unidade transitória pulso-candidate-3115.service, sem PULSO_FINANCE_ENGINES_CONFIG. A prova anterior era válida para outro processo, não garantia continuidade da configuração.

Correção operacional, sem alteração do frontend: drop-in persistente finance-registry.conf no serviço existente, apontando ao mesmo cadastro sintético somente leitura. ExecStartPre valida que o arquivo existe e é legível. Apenas candidata reiniciada, mantendo origem, portal, sessão e portas. Configuração comprovada no novo PID e resultado nativo 1000/300/700 conferido na aba física do iMac, incluindo hit-test do relatório visível; não houve captura de tela. API sem autenticação continua 401. Dados, credenciais, deltas financeiros paralelos, motores, apps e oficial preservados.

Provas e reversão: /root/proofs/pulso-lastro-empty-20261202/receipt.json e ROLLBACK.md. O drop-in sobrevive à recriação da mesma unidade; mudança de nome/gestor exige transportar explicitamente o contrato. Não alegar disponibilidade após reboot do servidor: a unidade base ainda é transitória.

