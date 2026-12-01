# PULSO · alinhamento da candidata srv · v1

## Direção de Fe · 01/12/2026

Trabalhar na candidata srv existente antes dos próximos builds. PRUMO é nome aprovado; ⋈ é glifo proposto, sem aceite visual presumido. Glifo perpendicular rejeitado e retirado da identidade ativa.

## Matriz verificada

| Superfície | Fonte e estado |
|---|---|
| origin/main e web publicada 0.1.5 | be3a31068cb8fcd8bd016c03d28d132b3f7c24c8, conferido via fetch e pulso-release.json |
| Apps iMac, Pro, Air | recibo 0.1.5 / CI 46661782559; UI/Rust be3a3106 + correção local espeak-static-pool-v1, fonte 4f3b6bd7; sem reinstalação nesta revisão |
| srv anterior | 49db0fb7, linha pré-snapshot; ajustes locais preservados integralmente fora de Git e seletivamente importados |
| candidata de trabalho | feat/lastro-prumo-20261201, descendente de origin/main; LASTRO/PRUMO 7dbdc6be + glifo 5bb7fab6 + voz 17b95b9d (cherry-pick de 4f3b6bd7) + ajustes locais |
| produção financeira | Pluggy/Notion intactos; ERPNext/Sure em laboratório sintético, sem migração ou onboarding bancário concluído |

Não mesclar toda a antiga branch srv: main absorveu snapshot de produto sem histórico privado. O alinhamento usa main atual e os deltas explícitos. Mesma versão nominal não prova mesmo artefato. A candidata é deliberadamente mais nova que os apps, não distribuída.

## Origem e estado

Manter https://srv1499601.tailb70e29.ts.net:44989/pulso/live/ e portal protegido existente. Não mudar armazenamento do navegador. Diretório privado compartilhado por referência com o runner anterior; sem cópia de segredos ou importação de estado. Runtime /__pulso_preview identifica o commit efetivamente servido. Provas de transporte, renderização e aceite humano são distintas.

## Gate obrigatório antes de novos builds

1. Recuperar esta linha de trabalho, fetch de origin/main e confirmar ancestralidade; não compilar da antiga srv ou de main sem incorporar os deltas aprovados.
2. Congelar um SHA após validação da candidata; manter changelog/Notion e recursos pareados.
3. Incorporar e provar empacotamento da correção espeak: código Python sozinho não basta. Bibliotecas estáticas independentes, selagem Python.framework, modelos, catálogos e assinaturas devem ser verificados pelo fluxo oficial. Ainda não foi feito novo pacote nesta revisão.
4. CI headSha, manifesto, checksum do artefato e hash instalado precisam corresponder. Separar web de frontend embarcado; candidata não atualiza automaticamente Tauri.
5. Validar no destino e manter rollback. Não publicar, disparar CI nativa nem substituir apps nesta revisão.

## Reversão

Checkout antigo, dados privados e listener do portal preservados. Para desfazer a troca de candidata, restaurar runner do checkout anterior na mesma porta 3115 com seu ambiente protegido já existente; não reverter agentes nem finanças por consequência. Procedimento e PIDs no recibo privado de operação.
