# ChatbotX · conexões de canais v1

05/12/2026 · complemento do editor de fluxos. A PULSO mantém a experiência; cada motor conserva suas contas e dados. Publicação segue na TRAMA/Postiz; CRM e e-mail não são migrados.

## Estado observado

- API de conexões do workspace Business: nenhuma conta conectada.
- Catálogo real: 13 provedores após correção local reproduzível. Instagram, Instagram via Facebook, Messenger, Threads, TikTok e Zalo retornam `credentialMissing`.
- WhatsApp retorna `notImplemented` **na API genérica de conexões**. O produto possui rotas específicas; isso não prova integração de WhatsApp na PULSO e não substitui a conexão existente do ecossistema.
- Disponibilidade de um provedor não significa uma conta conectada. A interface consulta o motor e mostra requisitos, sem botão de autorização fictício.
- Não houve cópia de tokens do Postiz, exposição pública do builder, configuração Meta, autorização OAuth ou envio nesta etapa.

## Correção de compatibilidade

Origem Community `c9e9476d2d04f5a2c53f2ceca923ecd052429108`. O catálogo incluía o provedor interno `chatbotx`, sem handler de conexão, mas tentava convertê-lo para `ChannelType`, cujo enum não inclui esse literal. Resultado: HTTP 422 para o catálogo inteiro.

Imagem derivada `pulso-chatbotx-builder:c9e9476d-catalog2` omite apenas esse provedor interno não implementado do catálogo. Duas cópias compiladas do catálogo são corrigidas. O restante do motor, permissões e banco não muda. Base por digest, antes/depois e Dockerfile preservados em `artifacts/chatbotx-advanced-20261205/catalog-hotfix/` no workspace operacional. Compose anterior protegido, reversão documentada. O GET passou a HTTP 200; nenhuma conta foi criada por esse ajuste.

## Próximo ato externo preparado: Instagram

Proposta: reutilizar o aplicativo Meta existente (Instagram app ID público `2015713242470441`, parent `2252475318875359`), preservando o retorno OAuth da TRAMA. Conta inicial sugerida: `@felipedutra____`; identidade final deve ser verificada no retorno do provedor, nunca inferida da sessão do navegador.

1. Configurar a credencial existente no consumidor protegido do ChatbotX pela API/action oficial; não importar tokens de contas do Postiz e não escrever diretamente no banco.
2. Usar o host HTTPS já existente `atendimento.72-62-105-195.nip.io` exclusivamente para rotas específicas. Retorno proposto: `https://atendimento.72-62-105-195.nip.io/integrations/instagram/callback`. Não expor `/api`, `/space`, login ou administração do builder.
3. Webhook proposto: `https://atendimento.72-62-105-195.nip.io/integrations/instagram/webhook/c/{credentialId}`; o ID só existe depois da configuração oficial. Verificar o callback Meta vigente antes de alterá-lo: webhook é configuração de aplicativo e pode afetar outro consumidor. Preservar a rota da TRAMA.
4. Configurar o broker do motor para a origem HTTPS e provar retorno/state e validação de assinatura nativa antes de solicitar autorização da conta.
5. A integração upstream pede `instagram_business_basic`, `instagram_business_manage_messages`, `instagram_business_manage_comments` e também `instagram_business_content_publish`. Como publicação continua na TRAMA, o recorte recomendado é retirar a permissão de publicação deste consumidor antes de autorizar, com teste específico. Não é mudança aplicada nesta etapa.
6. Só depois de credencial e callback verificáveis, emitir uma sessão OAuth oficial e entregar o link real. Atualmente não existe link válido a entregar.
7. Reabrir a conexão pela API e conferir conta, workspace, estado e permissões. Manter fluxos/gatilhos inativos; conexão não equivale a autorização de disparos.

## Decisão indispensável

Autorizar o novo consumidor da credencial Meta e o callback/webhook público restrito, escolhendo a primeira conta. Essa fronteira não está implícita na edição interna de fluxos. Nenhum desses efeitos externos foi aplicado; o editor e seus testes podem avançar independentemente.

## Compartilhamento entre Ambientes

Componente e contrato reutilizáveis; o vínculo contexto→workspace permanece único, titularidade/contatos isolados. Não replicar as contas Business nos demais Ambientes nem compartilhar tokens entre contextos.
