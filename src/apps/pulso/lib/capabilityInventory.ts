export type CapabilityState='implemented'|'configured_unverified'|'not_integrated';
export type Capability={id:string;label:string;state:CapabilityState;scope:string;evidence:string;next:string};

const inventory:Record<'vinculo'|'trama'|'vetor'|'forja'|'studio',Capability[]>={
 vinculo:[
  {id:'scopes',label:'escopos de app e campanha',state:'implemented',scope:'conta · Ambiente · contexto',evidence:'seleção e rascunho preservados por chave de escopo',next:'provar troca em cliente instalado'},
  {id:'sequences',label:'sequências e funis',state:'implemented',scope:'rascunho local revisável',evidence:'FlowCanvas + validação de condições e etapas',next:'conectar executor somente após conta verificada'},
  {id:'email',label:'e-mail e autoresponder',state:'configured_unverified',scope:'Business · conta individual',evidence:'editor, campanhas e adapter existem; conta precisa de prova nesta sessão',next:'provar leitura e recibo sem enviar'},
  {id:'crm',label:'CRM',state:'configured_unverified',scope:'pessoas do contexto',evidence:'leitura da fonte e acompanhamento local separados',next:'verificar conta Twenty antes de declarar integração'},
  {id:'whatsapp-chat',label:'WhatsApp e chat',state:'not_integrated',scope:'canal por conta',evidence:'rascunho preservado; nenhum canal remoto presumido',next:'vincular canal oficial sem envio automático'},
 ],
 trama:[
  {id:'editorial',label:'conteúdo, calendário e revisão',state:'implemented',scope:'perfil · campanha · contexto',evidence:'objetos versionados, revisão e recibos',next:'provar seleção exata no cliente instalado'},
  {id:'postiz',label:'distribuição Postiz',state:'configured_unverified',scope:'perfil social',evidence:'engine consulta canais e exige confirmação separada',next:'revalidar autenticação e recibo sem republicar'},
 ],
 vetor:[
  {id:'imports',label:'relatórios de mídia',state:'implemented',scope:'arquivo · plataforma · período',evidence:'CSV/JSON validado, atribuição e moeda preservadas',next:'provar importação e recarga no cliente instalado'},
  {id:'official-apis',label:'Meta, Google e TikTok',state:'not_integrated',scope:'conta de anúncios',evidence:'inventário e documentação apenas; nenhuma conta presumida',next:'configurar credenciais e coleta por conta em decisão separada'},
 ],
 forja:[
  {id:'bench',label:'bancada FORJA',state:'not_integrated',scope:'ofício técnico',evidence:'entrada preservada como bancada em preparação',next:'definir objeto canônico e motor antes de entregar destino exato'},
 ],
 studio:[
  {id:'sources',label:'projetos e fontes reais',state:'implemented',scope:'conta · contexto · app',evidence:'objetos versionados por ID, revisão, arquivos e acesso autenticado',next:'provar seleção e recarga nos apps instalados'},
  {id:'agent-edit',label:'edição por agente',state:'implemented',scope:'objeto e revisão selecionados',evidence:'edições usam fila, leitura e revisão preservadas por WorkspaceAssistant',next:'provar conflito e retomada no cliente instalado'},
  {id:'paid-generation',label:'geração paga',state:'configured_unverified',scope:'provedor · conta · projeto',evidence:'metadados e referência protegida ficam separados de autenticação e execução',next:'verificar cada conta antes do primeiro pedido real'},
 ],
};

export function capabilitiesForBench(bench:keyof typeof inventory){return inventory[bench].map(item=>({...item}));}
export function capabilityStateLabel(state:CapabilityState){return state==='implemented'?'implementado · prova física pendente':state==='configured_unverified'?'configurado · não verificado nesta sessão':'não integrado';}
export function validateCapabilityInventory(){for(const[bench,rows]of Object.entries(inventory)){if(!rows.length)throw Error(`inventário vazio: ${bench}`);const ids=new Set<string>();for(const row of rows){if(ids.has(row.id)||!row.label||!row.scope||!row.evidence||!row.next)throw Error(`capacidade inválida: ${bench}:${row.id}`);ids.add(row.id);if(row.state==='implemented'&&!row.evidence.includes('versionados')&&!row.evidence.includes('preservad')&&!row.evidence.includes('validado')&&!row.evidence.includes('FlowCanvas'))throw Error(`implementação sem evidência: ${bench}:${row.id}`);}}return true;}
