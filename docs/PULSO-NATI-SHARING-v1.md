# PULSO · Nati e Fe · Ambientes compartilhados v1

Data: 16/12/2026.

## Contrato

- `HOME` e `OUT` usam a árvore canônica já existente de Fe. Não existe cópia, espelho ou sincronização.
- `BUSINESS`, `SELF` e `STUDIO` permanecem na árvore privada `pulso_client_profiles/nati`.
- Nati vê somente o perfil `nati`. Fe vê o perfil `nati` como operador, além dos perfis que já possuía.
- O ator humano vem do login verificado em cada turno: Nati continua `nati/primary`; Fe continua `fe/operator`. Abrir o perfil Nati não transforma Fe em Nati nem libera controle de produto.
- Sessões não podem misturar Ambientes privados e compartilhados. Isso evita que uma referência a `HOME` carregue dados de `BUSINESS`, ou vice-versa.

## Persistência e runtime

O cliente resolve o path pela combinação perfil + Ambiente. Consultas de `HOME/OUT` exigem `profileId=fe`, `sharedWithPersonalNati=true` e o Ambiente corrente; as Rules validam também que todos os `ambienteIds` e o `originAmbiente` permanecem em `home/out`. Assim, conteúdo de Fe no mesmo Ambiente não é projetado para Nati sem compartilhamento explícito. A criação e atualização de sessões passam pela API autenticada; o navegador não recebe autoridade para forjar sessão ou queue.

A migração mínima não copia conteúdo: adiciona o contrato de origem aos dois registros canônicos existentes, `area_casa` e `area_viagens`, preservando IDs e payloads. O backup transacional guarda o perfil e esses registros antes da alteração.

Em `BUSINESS/SELF/STUDIO`, Nati e Fe operador usam o executor isolado `nati`; a autoria continua separada. Em `HOME/OUT`, a persistência é única e o runtime é derivado do ator: Nati usa `agent:nati`, Fe operador usa `agent:main`. A autoridade imutável registra ator, perfil efetivo e escopo de armazenamento; o documento de sessão compartilhado não concede, por si, acesso ao executor de Fe.

## Limites

- Nati não recebe `BUSINESS/SELF/STUDIO` de Fe, perfis de clientes, Macs, credenciais, contas/modelos ou autoridade owner.
- Fe não recebe identidade primária da Nati; opera com identidade própria.
- Anexos pessoais continuam bloqueados até a extração receber a mesma autoridade por ator.
- Apps instalados e Hosting oficial não são atualizados por esta candidata.
- A promoção exige Rules, runtime/API, worker e web coordenados; código local ou build isolado não prova a capacidade servida.

## Correção de continuidade · 16/12/2026

O Ambiente compartilhado é um espaço comum, com duas pessoas autenticadas e histórico único. Novas áreas e conversas criadas por Fe no próprio perfil em HOME/OUT devem herdar a participação já autorizada de Nati; requests de Fe em sessões explicitamente compartilhadas preservam essa visibilidade, sem trocar ator ou executor. Escopos privados, mistos e perfis de clientes não herdam esse acesso.

A assinatura do histórico compartilhado não depende de preparar sessões privadas. Uma navegação cancela a inscrição anterior, inclusive se a preparação dela terminar depois. Testes de aceite conferem os quatro chats CASA e um objeto novo criado por cada participante, leitura cruzada e recarga; apenas mostrar CASA/VIAGENS não basta.

Generalização ainda não implementada: compartilhar um Ambiente com qualquer pessoa deve oferecer escolha explícita da conta/pessoa, nível de acesso, alcance sobre histórico e novos objetos, revogação e autoria auditável. Não confundir o contrato atual Fe/Nati com um gerenciador genérico de participantes já disponível. O vínculo de casal não libera automaticamente SELF/BUSINESS/STUDIO, contas, credenciais ou dispositivos.
