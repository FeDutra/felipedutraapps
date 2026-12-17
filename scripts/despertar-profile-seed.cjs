// Institutional bootstrap authorized by Fe on 17/12/2026. No personal history,
// account binding or external membership is inferred from this seed.
const nuclei=[['central','CENTRAL E OPERAÇÃO'],['dani','DANI DE MARIA'],['murilo','MURILO GUN'],['gunzito','GUNZITO']];
const contexts=[...nuclei.map(([id])=>'client_despertar_'+id),'client_despertar_studio'];
const DESPERTAR={id:'despertar',name:'DESPERTAR',businessName:'Despertar',kind:'client',ambienteIds:['business','studio'],revision:1,capabilities:'all',access:'owner-pilot',modelBindings:[],
 setup:{business:'Operação institucional Despertar. Continuidade dos produtos, projetos, conteúdo e acervo existentes.',voice:'Preservar as vozes próprias de Dani de Maria, Murilo Gun e GUNZITO. Consultar os materiais de cada projeto antes de produzir.',people:'Responsáveis citados nas fontes são históricos até confirmação atual. Não inferir sucessão nem conceder acesso por menção.',objective:'Reunir o acervo institucional e demonstrar um fluxo real de conteúdo entre organização e produção. Business e Studio usam os mesmos projetos.',sourceNotes:'Importação incremental autorizada em 17/12/2026. Fontes e fichas históricas identificadas; não representam sincronização ou homologação dos motores. Contas e modelos exclusivamente institucionais. Memória pessoal de Fe, administrativo privado e conversas mistas excluídos.'},
 sources:[{label:'central institucional',url:'https://app.notion.com/p/36543874b73580839c45ead9f636dd5b'},{label:'cockpit institucional',url:'https://app.notion.com/p/39d43874b735814c9325d8d74e8ef5d8'},{label:'produtos e projetos',url:'https://app.notion.com/p/36743874b735800fbf80eff680623efe'},{label:'Drive institucional',url:'https://drive.google.com/drive/folders/1vxycBfRQ1nLFe4ue0cnBgwCjkYyGGZGa'}],
 contextIds:contexts,areaIds:nuclei.map(([id])=>'client_despertar_'+id+'_area'),linkedContextIds:[],linkedProjectIds:[],
 areaSeeds:nuclei.map(([id,name])=>({suffix:id+'_area',name})),
 sessionSeeds:[...nuclei.map(([id,label])=>({suffix:id,label,area:id+'_area',ambiente:'business'})),{suffix:'studio',label:'ESTÚDIO',area:null,ambiente:'studio'}]};
module.exports={DESPERTAR};
