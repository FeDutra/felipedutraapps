# HOME/OUT: hidratação compartilhada

Baseline de fonte: b885c837a1a292d6fdd6eceea5a45dcbd4906ab6, contendo origin/main db25a1a8 e reparos publicados anteriormente. Não repetir backfill nem alterar Rules/dados/agentes.

Alteração: HOME/OUT não aguardam preparação das sessões privadas para assinar a coleção canônica. Efeitos assíncronos antigos não podem instalar assinaturas nem sobrescrever a sessão depois de trocar Ambiente/perfil.

Reversão: reverter apenas o commit desta mudança na fonte integrada e republicar pelos workflows oficiais; preservar dados e recursos de voz. Hosting e app nativo são destinos separados. Sem prova de ambos, a tarefa permanece aberta.

Inclui continuidade de novos objetos: metadados de compartilhamento em criações owner estritamente HOME/OUT e requests owner em sessão canônica já compartilhada. Não muda escopos privados nem identidade/runtime. O módulo de autoridade precisa de admissão oficial e backup fresco; não substituir o servidor inteiro. Testes específicos cobrem identidade owner, escopos mistos e terceiros.
