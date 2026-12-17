# SELF · motores da ÂMAGO · 17/12/2026

## Mandato e corte

Fe autorizou seguir com os motores no padrão PULSO após estudo e correção da identidade. A frente continua ÂMAGO, sem novas agentes por hábito/aplicativo. Quatro aplicativos na biblioteca da mesma ProductionBench: registros anteriores (água/hábitos/cartografia nativos), hábitos (Beaver), leitura (Ryot), treino (wger). Vistas internas no topo; trabalho ao centro; fonte/exportação à direita. MESA usa o mesmo editor/objeto, não iframe do fornecedor. Identidade e voz existentes preservadas.

## Motores e proveniência

| Motor | Corte integrado | Fonte fixada | Licença |
| --- | --- | --- | --- |
| Beaver Habits0.10.1 | Nome e conclusão diária de hábitos | tagv0.10.1, git3d409e82ff04ffb4687aa38cc3b5a0bd3601a6ea, imagemsha256:a924af2bb5db56d44210b4cc8935233fb0a71731a6748c244391405ebd3cc3d2 | BSD-3-Clause |
| Ryot10.6.0 | Livro manual, notas textuais e progresso0–100% | git018a089634e029949bd2b716dc6b750661879bc2, imagemsha256:201185827042ff40cb60da8d436790f138be34e786ce3a09ec7500cf511dd118 | GPL-3.0 |
| wger2.7.0 | Nome/notas/período de rotina e sessões datadas | imagem oficial2.7, amd64sha256:112a5a87010d39124c8c31499745184c283f0e5bc56b672d2eda84c7131e8300; OCI83005f7d487c814833f3943784370bb0149fbaa8 | AGPL-3.0-or-later |

A imagem oficial wger2.7 contém correções posteriores à taggit65a1d405: diferença auditada, nunca afirmar igualdade silenciosa com a tag. Fontes upstream, contratos, licenças, digests e provas completas em artifacts/pulso-self-engines-20261217/{beaver,ryot,wger}/ no workspace operacional. Clientes PULSO usam APIs oficiais; não copiam frontends dos motores.

Serviços privados apenas127.0.0.1:3495/3496/3497; bancos sem porta externa. Credenciais técnicas novas próprias em /root/.openclaw/private/pulso-self-engines/, arquivos0600, nunca frontend/Git/logs. Não se alteram credenciais de contas existentes de Fe. Beaver autentica por bearer normal, sem TRUSTED_LOCAL_EMAIL; registro admin-only depois de bootstrap sem porta publicada. Ryot usuárioNORMAL, cadastro fechado e telemetria desligada; egress do app necessário ao bootstrap upstream público, DBinterno. wger usuário não-admin, fixtures/defaults inativos, e-mail/guest/cadastro/Celery/sync desligados. Limites de memória/CPU e recibos no diretório operacional. Instalação não é prova de integração.

## Fonte, vínculo e revisão

Objetos ficam no motor original. scripts/self-engines-engine.cjs guarda apenas vínculo [ownerUID,profileId,contextId,engine]→UUIDPULSO→sourceId, revisão/fingerprint e recibos. Toda leitura pede o objeto atual ao provider; não há cópia editável concorrente da base upstream. Recibos são snapshots imutáveis de operação, não uma segunda fonte operacional. care.sqlite anterior não é migrado nem reescrito pelo novo motor.

Endpoint POST /api/pulso/self-engines exige Firebase de Fe, profileFe e sessão canônica vinculada Self antes de abrir DB/provider. Não aceita owner fornecido pelo chamador nem sourceIdarbitrário. Outros perfis são recusados; compartilhar o motor não compartilha dados de Nati/clientes. JSON é montado por Buffers antes de UTF8 para preservar acentos entre chunks; limite2MB em bytes.

Cada operação adquire leaseSQLite durável por escopo, com token/renovação, abrangendo releitura/CAS/efeito; funciona entre API/candidata/CLI. Edição com revisão antiga é recusada e conserva rascunho. O provider recebe hash([scopeKey,requestId]), nunca requestIdglobal cru. O mesmo ID humano em contextos distintos não recupera o objeto do outro. O upstream privado não oferece CAS nativo universal: alterações fora da PULSO são detectadas por fingerprint na releitura; não alegar transação distribuída sobre editores externos.

Validar campos específicos antes de qualquer efeito. Beaver: conclusão0/1 e dia válido, sem notas gerais/volume/medicamento. Ryot:0–100%, livro manual/notas. wger: nome<=25, notas<=850(reserva proveniência), datas explícitas válidas, período0–120dias; progresso é contagem de sessões e não aceita alteração numérica manual. appendSession exige horário com fuso e notas<=500; não inventa séries/cargas/duração. Registro pontual usa início=fim informado, não uma medição de tempo de treino.

Pedido é persistido pending antes de enviar. MesmoID+payload retorna recibo sem repetir efeito; IDcomoutropayload recusa. Timeout/erro parcial permanece pending, bloqueia nova escrita no escopo e pede reconciliação pelo mesmo recibo, jamais criar outro ID para forçar. Depois de um efeito possível,4xxposterior não significa rollback. Os providers podem devolver sourceId em hint para inspeção; quando não houver ID confirmado, manter bloqueio e investigar fonte, sem reconstruir por coincidência de título. Não alegar recuperação automática de toda operação incerta. Saúde/leituras continuam disponíveis.

## Operação pela agente e entrega

CLI node scripts/self-engines-client.cjs com JSONstdin, no checkout implantado e ambiente oficial existente. Ela resolve titular/contexto por APIs oficiais, não recebe owner.

```json
{"action":"read","contextId":"pulso_self","engine":"beaver"}
```

Ações read/get/health/export/receipt/save/demo e session(apenaswger). save exige requestIdestável, objectId/objectRevisionquandoexistente e value. Novoobjeto tem objectRevision0; engine cria/vincula depois da resposta. demoé explícito e retorna o mesmo exemplo vinculado ao repetir; não registra consumo/hábito/leitura/treino reais. Leia get com ID/revisão antes de devolver.

Contrato existente ampliado sem quebrar objetos nativos:

```xml
<pulso-care context-id="CONTEXTO" object-id="UUID" revision="NUMERO" engine="beaver" />
```

engineé opcional para os registros nativos e somente beaver/ryot/wger para motores. Mesmoalvo nos cartões, MESA, bancada e Presença. Para clientes instalados antigos, entregar URLHTTP real na candidata com client=fe,ambiente=self,bench=cuidado,context,care-object,care-revision,care-engine ecare-view=mesa|bench; não afirmar suporte da tag no app antigo. URLs validação origem/identidade/objeto/revisão; inválido não abre central. Editar atualiza apenas a URLviva do próprio objeto; a mensagem anterior é revisão imutável.

Rascunhos e seleção são por owner/context/engine/objeto; a hidratação de outro motor não os copia. Salvar é explícito. Notas/progresso em MESA e bancada leem a mesma fonte; evento local atualiza snapshot limpo, edição divergente permanece com aviso. Não ocultar rascunho por nova revisão. Exportação do app é snapshot contextual normalizado; não representa restoreuniversal de todos os bancos. Volume/banco de cada fornecedor tem seu backup operacional e prova de reinício próprios.

## Aceite e limites

Exigir APIreal create/update/get/progresso ou sessão, reinício próprio e persistência, auth/isolamento/CAS/recibo; depois editor autenticado integrado na candidata em desktop/móvel, salvar/recarga e ida/volta MESA/bancada no mesmo objeto. Provar build e fonte servida, não só menu/catálogo. Emulação não é Safari físico/aceite humano.

Sem Hosting/apps instalados, troca de voz, notificações, prescrições, compras, envio externo, importação de acervo pessoal ou ativação de outras suítes. Beaver/Ryot/wger servem o corte; Joplin/Monica/BookLore não entram por sobreposição, Anki/FSRS dependem de prática de revisão e SwissEphemeris de corte/licença próprios. Capacidade pode ser reutilizada em outro Ambiente com novo escopo explícito, nunca movendo dados pessoais por inferência.

Admissão da conversa amago e buscaGPT anterior continuam pendências independentes. Runtime e candidata precisam da mesma fonte desta integração; usar backup/reversão em artifacts/pulso-self-engines-20261217/ROLLBACK.md. FonteGit, revisão servida, provas e doislinks exatos ficam no recibo final, Notion e EIXO existente.

## Leitura transitória e campos acessíveis

Falha temporária de leitura em motor retorna503, distinta de400JSON/payload inválido e403escopo. Cliente repete uma única vez apenas read/get/health/history/receipt/export de motor; confere novamente titular/perfil antes do retry e nunca reenvia save/session/demo. Escrita tem janela de transporte suficiente para o worker e conserva recibo pendente quando incerta. Labels de notas são explícitos e o cabeçalho consome a descrição compartilhada da ÂMAGO.

A área rolável do editor de motor reserva o espaço do compositor persistente; a última ação precisa receber clique real sem force e sem ocultar conversa/voz.
