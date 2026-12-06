# Negócio e ferramentas leves · candidata de 06/12/2026

## Base e proveniência

- Requisito EIXO: `95a651b0-eecd-8570-ae88-b5c7c8b616f6`.
- Candidata anterior: `174d5a71e1c0e244b06f76ee4a95490b6fff6f68`.
- Hosting oficial consultado: `8c4907e7f2fc1c9dd13ebf5c4e8883304113ff5e`.
- `origin/main` consultado: `1117963f` (não era a versão efetiva do Hosting).
- Merge de ambas as linhas: `1ac8d393`.
- Nenhum build/edição foi feito na pasta da candidata servida. A publicação oficial não faz parte deste corte.

## Integração preservada

Anexos nativos, prévias PDF e entrega exata da linha oficial; isolamento de perfis, DNA do negócio, fontes, revisões e rascunhos da candidata. PRUMO retém documentos/contratos oficiais e motores Corvo/Meetily da candidata. O controlador persistente de gravação de reunião permanece, não volta ao hook anterior.

## Interface

- Perfis `kind=client`: ⋯ passa a CONTA E NEGÓCIO, com NEGÓCIO e CONTA. E-mail, tarefas e bastidor legados não aparecem. Regra genérica, sem criar novos perfis ou convites.
- Perfil pessoal Fe mantém as entradas anteriores.
- CONTA identifica acesso piloto e operador pelo nome; não mostra e-mail de Fe como se fosse cadastro do cliente. Convites/equipe ainda não existem.
- NEGÓCIO reabre pelo menu; fechamento remove apenas `business` da URL. Seções continuam endereçáveis por `?client=sara&business=identity`.
- Móvel: seletor de seção substitui dez abas comprimidas; fontes e revisão são disclosures. Preservados oito blocos, 51 campos, histórico e rascunho local.
- Tema fica no cabeçalho também no móvel. ÉDEN aparece discretamente no setup/conta, sem afirmar autonomia técnica não homologada.
- PRUMO recebe piloto conservador de ferramentas recolhíveis, mantendo anatomia e motores atuais.

## Verificação e limites

Evidências de execução ficam em `artifacts/pulso-business-menu-20261206/` no workspace operacional. Typecheck comparativo normaliza apenas linhas/colunas: candidata original tinha 33 diagnósticos distintos, integração 31, nenhum introduzido. Não é typecheck global aprovado; a configuração herdada ignora essa dívida no build. Testes focados de contratos passaram 40/40 antes da integração do piloto PRUMO. Testes visuais autenticados devem provar menu, conta, cor em 320/390 px e retorno ao negócio sem alterar dados canônicos.

Emulação móvel Chromium não equivale a Safari físico. Menu de ferramenta não prova integração de e-mail, WhatsApp, finanças nem envio externo.

## Correções encontradas na prova integrada

- CONTA adota o mesmo blur direto da lente NEGÓCIO; o backdrop por pseudo-elemento anterior deixava o dock competir visualmente com o conteúdo.
- Listener das sessões recebe `includeMetadataChanges:true`: `getDocs` aquece o cache antes da assinatura, e a confirmação do servidor pode ser somente metadado. Sem esse evento, um navegador novo sem sessão lembrada mantinha `sessionsHydrated=false` e o dock desabilitado apesar de sessões canônicas presentes. Mantida exigência de confirmação do servidor, sem sessão artificial, remoção de guarda ou mudança de isolamento.

## Reversão

Manter worktree e build estático anterior intactos. A promoção privada é de responsabilidade da Lótus: deve parar apenas o runner da candidata, apontar o mesmo endereço/portas/autenticação ao build validado e reler o manifesto. Para reverter, relançar o runner anterior na pasta `pulso-client-candidate-20261206` com o lançador/env protegidos existentes. Não executar reset, rollback de dados ou publicação no Hosting. Nenhuma migração de dados foi introduzida neste corte.
