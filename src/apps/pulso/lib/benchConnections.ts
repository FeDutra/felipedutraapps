/** Describes requirements, never claims live authentication from a catalogue. */
export type ConnectionBench='cuidado'|'eixo'|'trama'|'forma'|'verbo'|'ritmo'|'eco'|'forja'|'lastro'|'prumo'|'vinculo'|'vetor';
export type BenchConnection={id:string;name:string;purpose:string;requires:string;form?:'studio';operationalRoute?:{profileId:string;agentId:string;connection:string;siteId:string;siteName:string;mode:'agent-mediated';verifiedAt:string};status?:string;limitations?:string[]};
const item=(id:string,name:string,purpose:string,requires:string,form?:'studio'):BenchConnection=>({id,name,purpose,requires,form});
export const BENCH_CONNECTIONS:Record<ConnectionBench,BenchConnection[]>={
 cuidado:[{...item('native-self','PULSO','água, hábitos e cartografia','titular Fe, contexto Self e revisão do objeto'),status:'motor nativo · verificação por registro salvo',limitations:['sem medicamentos ou notificações; registros anteriores preservados']},...(['beaver','ryot','wger'] as const).map(id=>({...item(id,id==='beaver'?'Beaver Habits':id==='ryot'?'Ryot':'wger',id==='beaver'?'hábitos e conclusão diária':id==='ryot'?'livros manuais e progresso':'rotinas e sessões de treino','titular Fe, contexto Self e objeto vinculado'),status:'motor local · estado confirmado no aplicativo',limitations:['sem sincronização externa ou dados de outras pessoas']}))],
 eixo:[item('opentodo','OpenTodo','projetos e tarefas','projeto canônico, responsável e permissões'),item('notion','Notion','fontes e documentação','workspace e páginas autorizadas'),item('calendar','calendário','datas e compromissos','conta, calendário e escopo de acesso')],
 trama:[item('postiz','Postiz','planejamento e publicação','organização e canal social; publicação exige mandato'),item('social','canais sociais','contas e perfis de destino','perfil, organização e autorização oficial')],
 forma:[item('opendesign','Open Design','criação e edição de peças','projeto e motor operacional'),item('photocraft','Photocraft','imagem e composição','acervo autorizado e motor operacional'),item('generation','geração de imagem','provedores de criação','conta, método de acesso e capacidade do executor','studio')],
 verbo:[item('arca','ARCA','acervo e versões dos textos','titular e contexto do documento; verificar sincronização'),item('drive','Google Drive / Docs','fontes e documentos','conta, arquivo e escopo de leitura ou edição'),item('blocknote','BlockNote','editor e exportação','documento e formato; conferir operação no editor')],
 ritmo:[item('filmcraft','Filmcraft','montagem e timeline','projeto, mídia e motor operacional'),item('autoclip','AutoClip','cortes e legendas','vídeo autorizado, contexto, projeto e motor operacional'),item('remotion','Remotion','motion e render','composição, recursos e executor'),item('generation','geração de vídeo','provedores de tomadas','conta, cota e capacidade do executor','studio')],
 eco:[item('soundcraft','Soundcraft','edição de áudio','projeto, áudio e motor operacional'),item('audio','fontes de áudio','acervo e referências','arquivos autorizados e destino do projeto'),item('generation','provedores de criação','geração e processamento','conta, método de acesso e capacidade do executor','studio')],
 forja:[item('repository','repositório','código e revisões','repositório, branch e permissão'),item('executor','executor','build e validação','ambiente de execução e comandos do projeto')],
 lastro:[item('sure','Sure','finanças pessoais','fonte Self e titular; piloto não comprova contas reais'),item('erpnext','ERPNext','resultado empresarial','empresa, fonte Business e período; demonstração identificada'),item('openfinance','Open Finance','contas e movimentos','instituição, titularidade e consentimento de leitura'),item('statements','extratos e comprovantes','importação e conciliação','arquivo, conta e período; sem movimentação financeira')],
 prumo:[item('records','documentos','contratos e registros','registro e fonte canônica'),item('meetily','Meetily','importação de reuniões','exportação, áudio correspondente e contexto'),item('corvo','Corvo / Open-NFSe','fiscal e simulação','empresa, município e acesso oficial para emissão real; simulação não é emissão')],
 vinculo:[item('mail','caixas de e-mail','leitura e correspondência','conta e provedor; autorização oficial ou referência protegida'),item('mautic','Mautic','campanhas e sequências','organização, remetente e motor'),item('twenty','Twenty','pessoas e oportunidades','workspace e permissões'),item('chatbotx','ChatbotX','fluxos de conversa','workspace, canal e conta conectada; simulação não é atendimento ativo'),item('resend','Resend','entrega de correspondências','remetente, consentimento e mandato de envio; não é caixa de entrada'),item('chatwoot','Chatwoot','conversas e atendimento','conta, caixa e canal')],
 vetor:[item('meta','Meta','coleta e anúncios','organização, conta e permissão de leitura'),item('google','Google Ads / Analytics','métricas e desempenho','conta ou propriedade e escopo de leitura'),item('tiktok','TikTok','coleta e anúncios','conta e permissão de leitura')],
};
const MENA_WEBFLOW:BenchConnection={
 id:'webflow-mena',name:'Webflow',purpose:'site, páginas, CMS e acervo MENA',
 requires:'Mena 011 · conexão oficial limitada a este site. O pedido segue pela conversa; a bancada não chama o MCP diretamente.',
 status:'operacional via NEXO',
 operationalRoute:{profileId:'mena',agentId:'nexo-mena',connection:'webflow-mena',siteId:'67aba340bdf1ffd46141b67e',siteName:'Mena 011',mode:'agent-mediated',verifiedAt:'2026-12-07T13:58:00-03:00'},
 limitations:['CMS Corporates: coleção listada, leitura de itens indisponível.'],
};
/** A shared capability never inherits another profile's account or connection. */
export function connectionsForBench(bench:ConnectionBench,profileId='fe'):BenchConnection[]{
 const common=BENCH_CONNECTIONS[bench];
 return profileId==='mena'&&['eixo','forma','verbo','trama'].includes(bench)?[...common,MENA_WEBFLOW]:common;
}
/** Operational references travel with the request, not as a claim of integration. */
export const BENCH_SKILLS:Record<ConnectionBench,readonly string[]>={
 cuidado:['self-inner-mentoring','self-care-records','pulso-miniapp-workflows','pulso-minimalismo'],
 eixo:['pulso-product-portfolio','notion-product-project-operations','diagram-design'],
 trama:['instagram-operations','notion-campaign-operations'],
 forma:['opendesign-backstage','pulso-miniapp-workflows'],
 verbo:['humanizer','pulso-miniapp-workflows'],
 ritmo:['remotion-best-practices','mediabunny','pulso-miniapp-workflows'],
 eco:['symbolic-sound-direction','musical-reference-deconstruction','reversible-production-experiment'],
 forja:['pulso-frontend-release','software-product-reverse-engineering'],
 lastro:['financial-reconciliation-operations'],
 prumo:['nfse-recebimento-operacao','project-meeting-documentation','notion-product-project-operations'],
 vinculo:['twenty-crm-operations','email-autoresponder-operations','contatos-whatsapp','relationship-review-automation'],
 vetor:['paid-media-operations'],
};
export function connectionBench(name:string):ConnectionBench|null{
 const key=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 if(key==='ressonancia')return 'eco';
 if(key==='amago')return 'cuidado';
 return Object.hasOwn(BENCH_CONNECTIONS,key)?key as ConnectionBench:null;
}
export function connectionRequest(bench:ConnectionBench,item:BenchConnection,contextId:string,ambiente:string,profileId='fe'){
 const entry=connectionsForBench(bench,profileId).find(candidate=>candidate.id===item.id);
 if(!contextId||!entry)throw Error('conexão sem contexto válido');
 const route=entry.operationalRoute;
 const bound=route?`\nPerfil: ${route.profileId}\nOperadora: NEXO MENA (${route.agentId})\nConexão: ${route.connection}\nSite: ${route.siteName} (${route.siteId})\nRota: operacional via NEXO · pedido preparado, sem chamada MCP direta\nLeitura comprovada: 07/12/2026 às 13:58 (São Paulo)\nLimites: ${entry.limitations?.join(' ')||'conforme operação solicitada'}`:'';
 const task=route?'Verifique a identidade do site e use a conexão oficial existente pela operadora indicada, começando em leitura. Não abrir novo OAuth nem pedir credencial. Preserve perfil, contexto, agente, conexão e site no encaminhamento. O texto preparado não despacha a operadora automaticamente.':'Verifique a integração deste serviço neste contexto. Identifique a conta e as capacidades já disponíveis antes de solicitar o que falta. Prepare o caminho oficial de configuração quando necessário e informe o estado verificado.';
 return `[CONEXÕES · ${bench.toUpperCase()}]\nAmbiente: ${ambiente}\nContexto: ${contextId}\nServiço: ${entry.name}\nFinalidade: ${entry.purpose}\nProcedimentos: ${BENCH_SKILLS[bench].join(', ')}${bound}\n\n${task} ${entry.requires} Não presuma que uma conta de outro contexto está autorizada. Não peça segredos no chat. Este pedido não autoriza envio, publicação, contratação, exclusão ou movimentação financeira.`;
}
