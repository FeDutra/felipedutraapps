const OWNER_EMAIL='felipemachadodutra@gmail.com';
const NATI_EMAIL='natalia.bressan@gmail.com';
const SARA={id:'sara',name:'SARA',businessName:'Escola das Visionárias',kind:'client',ambienteIds:['business','studio'],revision:1,capabilities:'all',access:'owner-pilot',
 setup:{business:'Sara Perondi · Escola das Visionárias. Planejamento do negócio e produção de campanhas.',voice:'Hipótese para revisar: lucidez, interioridade e precisão reflexiva; linguagem educativa com consequência concreta; símbolo sem fuga da realidade; sem tom de coach.',people:'Sara · direção e conteúdo\nFe · estratégia e produção\nGabi · operação',objective:'Planejamento 2027 e lançamento pago em janeiro. Ritual VIP em 22/01/2027; evento em 23 e 24/01/2027. Nome, promessa, preços e orçamento ainda abertos.',sourceNotes:'Vínculos canônicos, sem copiar íntegra nem importar memória pessoal de Fe. Confirmar os dados de negócio na reunião.'},
 sources:[{label:'central Sara',url:'https://app.notion.com/p/3745166d3105803ea420d86d38de4536'},{label:'posicionamento',url:'https://app.notion.com/p/4135166d310581afb128d659312f4308'},{label:'reunião de 03/12/2026',url:'https://app.notion.com/p/42b5166d310581358b98ce3a42359d07'}],
 contextIds:['client_sara_business','client_sara_studio','client_sara_comercial','client_sara_operacao'],areaIds:['client_sara_estrategia','client_sara_comercial','client_sara_operacao'],linkedContextIds:['trabalho_sara-perondi'],linkedProjectIds:['3d793387-0793-8b60-a082-fae4d82b8b72']};
function clientSeed(id,name,businessName,setup,sources){return {id,name,businessName,kind:'client',ambienteIds:['business','studio'],revision:1,capabilities:'all',access:'owner-pilot',modelBindings:[],setup:{business:'',voice:'',people:'',objective:'',sourceNotes:'Fontes canônicas vinculadas. Campos não confirmados permanecem em aberto.',...setup},sources,contextIds:['business','studio','comercial','operacao'].map(x=>'client_'+id+'_'+x),areaIds:['estrategia','comercial','operacao'].map(x=>'client_'+id+'_'+x),linkedContextIds:[],linkedProjectIds:[]};}
const JU=clientSeed('ju','JU','Ju Menz',{business:'Ju Menz · sistema de aquisição contínua e produção de conteúdo.',people:'Ju · método, produto e aprovações\nLu · interlocução e organização\nFe/PULSO · direção e produção',objective:'Primeira onda: página direta e VSL. Produto de entrada, público e metas devem ser confirmados na documentação do negócio.'},[{label:'central Ju Menz',url:'https://app.notion.com/p/41a5166d31058166a36ecdbea0a83cdf'},{label:'solicitações e onboarding',url:'https://app.notion.com/p/41a5166d310581e38c97c68671013d32'},{label:'arquivos do projeto',url:'https://drive.google.com/drive/folders/12sG82TKqXzOXEdarzaR6i0qnSgqb461A'}]);
const BRUNO=clientSeed('bruno','BRUNO','Bruno Aracaty',{business:'Bruno Aracaty · operação de conteúdo e relacionamento comercial.',sourceNotes:'Notion exclusivo BRUNO ARACATY, workspace dea115d1-82be-815a-85fe-0003c9a0400f. Não usar cópias históricas no workspace Fe. CRM Twenty próprio: workspace fc85f7c4-bfcd-473b-88d1-7d623ba44610. Vínculo identificado; integração precisa ser verificada, sem herdar outra conta.'},[{label:'central Bruno Aracaty',url:'https://app.notion.com/p/b2c115d182be839db627010c2b7e71ce'},{label:'evento',url:'https://app.notion.com/p/3fb115d182be8308b9de01c0044cf748'},{label:'CRM Bruno',url:'https://bruno.crm.felipedutra.com'}]);
const MENA=clientSeed('mena','MENA','MENA',{
 business:'MENA · gestão executiva, propostas comerciais e produção de projetos.',
 objective:'Dar continuidade aos projetos existentes da MENA, preservando fontes, decisões e versões de cada trabalho.',
 sourceNotes:'Notion MENA PLAN 2026–2027 é a operação compartilhada; Notion de Fe guarda a memória institucional; PULSO mantém conversas e coordenação. Materiais importados são cópias de trabalho identificadas, não sincronização automática nem nova aprovação.'
},[{label:'MENA PLAN 2026–2027',url:'https://app.notion.com/p/409e04cd8f7e80ec8005cede5b0e3257'},{label:'contratação e transição MENA',url:'https://app.notion.com/p/4055166d31058183bb30e4ec66d8f3ed'}]);
MENA.linkedContextIds=['trabalho_mena','mena_operacao','mena_reunioes'];
MENA.linkedProjectIds=['070fb567-5318-8e3f-a03e-bb2168cd9dfe'];
const {DESPERTAR}=require('./despertar-profile-seed.cjs');
const CLIENTS=[SARA,JU,BRUNO,MENA,DESPERTAR];
const FE={id:'fe',name:'FE',businessName:'Felipe Dutra',kind:'owner',ambienteIds:['business','studio','self','home','out'],revision:1,setup:{business:'',voice:'',people:'',objective:'',sourceNotes:''},sources:[],contextIds:[],areaIds:[],linkedContextIds:[],linkedProjectIds:[],capabilities:'all',access:'owner-pilot'};
const NATI={id:'nati',name:'NATI',businessName:'Nati',kind:'personal',primaryEmail:NATI_EMAIL,ambienteIds:['business','studio','self','home','out'],privateAmbienteIds:['business','studio','self'],sharedOwnerAmbienteIds:['home','out'],revision:2,
 setup:{business:'',voice:'',people:'',objective:'',sourceNotes:''},sources:[],contextIds:[],areaIds:[],linkedContextIds:[],linkedProjectIds:[],modelBindings:[],capabilities:'all',access:'personal-primary',accessRole:'primary',runtimeAccess:'personal-isolated'};
const PERSONALS=[NATI];
function validatePatch(input){const patch={};if(typeof input.businessName!=='string'||!input.businessName.trim()||input.businessName.length>120)throw Error('informe o nome do negócio');patch.businessName=input.businessName.trim();patch.setup={};for(const key of ['business','voice','people','objective','sourceNotes']){if(typeof input.setup?.[key]!=='string'||input.setup[key].length>6000)throw Error('configuração inválida');patch.setup[key]=input.setup[key];}return patch;}
// Source attachment is additive: existing references and user labels are preserved.
function appendSources(profile, input){
 if(!Array.isArray(input)||!input.length||input.length>32)throw Error('fontes inválidas');
 const sources=[...profile.sources],known=new Set(sources.map(s=>s.url));
 for(const source of input){
  if(!source||typeof source.label!=='string'||!source.label.trim()||source.label.length>240||typeof source.url!=='string'||source.url.length>2000)throw Error('fonte inválida');
  let url;try{url=new URL(source.url)}catch{throw Error('endereço da fonte inválido')}
  if(url.protocol!=='https:'||url.username||url.password)throw Error('fonte exige HTTPS sem credenciais');
  if(!known.has(source.url)){sources.push({label:source.label.trim(),url:source.url});known.add(source.url);}
 }
 if(sources.length>64)throw Error('limite de fontes atingido');
 return sources;
}
function contextBelongs(profile,context){return typeof context==='string'&&(profile.contextIds.includes(context)||context.startsWith('client_'+profile.id+'_'));}
module.exports={SARA,JU,BRUNO,MENA,CLIENTS,FE,NATI,PERSONALS,OWNER_EMAIL,NATI_EMAIL,validatePatch,appendSources,contextBelongs};
