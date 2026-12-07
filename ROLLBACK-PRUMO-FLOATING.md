# Reversão do piloto PRUMO flutuante

Base preservada: 2b74afdde0883772dafd1688b08a32d1a5328163, checkout servido não modificado.

Este corte altera PrumoRecordsWorkspace, PrumoWorkspace e PrumoImmersive.module.css; adiciona PrumoFloatingTools. Sem schema, credencial, serviço, origem, migração ou escrita canônica. Reverter o commit deste corte restaura a composição anterior. Não remover nem regravar `pulso:prumo:immersive-demo:v1:*`.

A coordenação deve reverter separadamente eventual integração do callback de foco no LivePage e a promoção do artefato. O callback opcional ausente preserva compatibilidade.

## Refinamento glass/identidade

Base e41fb0cd3474bb0d7e9ea13c0d92e7ea8a65e7ce preservada no checkout servido. Reverter apenas o commit de refinamento retorna discos/identidade/salvar anteriores, sem mexer em dados ou rascunhos. Integração LivePage/retorno ao dock pertence a commit separado da coordenação.
