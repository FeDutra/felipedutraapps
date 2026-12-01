/** Source-informed planning only. No provider calls, enrollment, scheduling or financial writes.
 * Private source mapping stays in docs/PULSO-CAMPAIGN-MODELS-v1.md, outside client data.
 * A model is a versioned method, not an existing client's campaign or an execution grant.
 */
export type CampaignModelId = 'paid_immersion' | 'meteoric';
type Office = 'eixo' | 'trama' | 'vetor' | 'vinculo' | 'lastro' | 'prumo' | 'verbo' | 'forma' | 'ritmo' | 'eco';
type OfferRole = 'entry' | 'main';
type ModelAction = { key: string; title: string; offices: Office[]; output: string; objective: string; channel: string | null; audience: string | null };
type Phase = { key: string; label: string; objective: string; acceptance: string; actions: ModelAction[] };
export type CampaignModel = {
  id: CampaignModelId; version: 1; label: string; description: string;
  offerRoles: OfferRole[]; parameters: string[]; phases: Phase[];
};
const action = (key: string, title: string, offices: Office[], output: string, objective: string, channel: string | null = null, audience: string | null = null): ModelAction => ({key,title,offices,output,objective,channel,audience});
const models: Record<CampaignModelId, CampaignModel> = {
  paid_immersion: {
    id:'paid_immersion',version:1,label:'LANÇAMENTO PAGO',
    description:'Venda de acesso a uma experiência com entrega própria e oferta de continuidade. Aquisição paga é uma escolha independente.',
    offerRoles:['entry','main'],
    parameters:['produto da experiência','oferta de ingresso','produto principal','oferta principal','públicos','agenda e duração','canais','orçamento de aquisição, se houver','política de replay','condições e suporte'],
    phases:[
      {key:'preparation',label:'PREPARAÇÃO',objective:'Definir a relação entre experiência e produto principal.',acceptance:'Promessas, duas ofertas, custos, condições e públicos revisados.',actions:[
        action('offers','estruturar ofertas de ingresso e continuidade',['eixo','prumo','lastro'],'ofertas versionadas','definir entrega e economia'),
        action('narrative','preparar narrativa e roteiro da experiência',['verbo','ritmo'],'briefing e roteiro','ligar conteúdo, promessa e oferta'),
      ]},
      {key:'anticipation',label:'ANTECIPAÇÃO',objective:'Apresentar a experiência ao público adequado.',acceptance:'Conteúdo, destino e público definidos; nenhuma pessoa inscrita por inferência.',actions:[
        action('editorial','planejar antecipação editorial',['trama','verbo'],'pautas e variantes','gerar interesse'),
        action('invitations','preparar convites segmentados',['vinculo'],'mensagens e critérios de público','levar à apresentação da experiência'),
      ]},
      {key:'tickets',label:'VENDA DE INGRESSOS',objective:'Converter interesse em acesso à experiência paga.',acceptance:'Oferta de ingresso, página, pagamento, acesso e suporte conferidos separadamente.',actions:[
        action('sales-page','preparar página e destino de compra',['forma','verbo'],'página vinculada à oferta de ingresso','converter em inscrição'),
        action('acquisition','planejar aquisição orgânica ou paga',['trama','vetor'],'plano de aquisição','atrair público adequado'),
        action('entry-onboarding','preparar confirmação e acesso da experiência',['vinculo'],'jornada de acesso','acolher comprador do ingresso'),
      ]},
      {key:'experience',label:'EXPERIÊNCIA',objective:'Entregar o conteúdo contratado e apresentar a continuidade.',acceptance:'Roteiro, áudio/vídeo, suporte, material e condição de replay revisados.',actions:[
        action('session','preparar sessão, ensaio e materiais',['ritmo','eco','verbo'],'sessão de produção','entregar a experiência'),
        action('support','organizar participação e suporte',['vinculo'],'plano de interação','sustentar a experiência'),
        action('pitch','preparar apresentação da oferta principal',['verbo','forma'],'apresentação vinculada à oferta principal','apresentar continuidade'),
      ]},
      {key:'main-sales',label:'OFERTA PRINCIPAL',objective:'Operar a janela de decisão do produto principal.',acceptance:'Oferta, prazo verdadeiro, canais e atribuição definidos; venda distinta do ingresso.',actions:[
        action('main-followup','preparar respostas e acompanhamento',['vinculo','verbo'],'sequência de acompanhamento','esclarecer dúvidas e converter'),
        action('closing','preparar fechamento da janela',['eixo','vinculo'],'marco de fechamento','cumprir a condição anunciada'),
      ]},
      {key:'delivery',label:'ENTREGA E RESULTADO',objective:'Entregar o produto principal e reconciliar os dois circuitos econômicos.',acceptance:'Acesso ao produto correto e receitas/custos por oferta, sem dupla contagem.',actions:[
        action('main-onboarding','preparar entrada no produto principal',['vinculo','prumo'],'plano de acesso e boas-vindas','ativar o produto comprado'),
        action('economy','reconciliar ingresso, produto, custos e reembolsos',['lastro'],'leitura por oferta e consolidada','apurar resultado com fontes'),
        action('learning','registrar aprendizados da campanha',['eixo'],'revisão da campanha','orientar o próximo ciclo'),
      ]},
    ],
  },
  meteoric: {
    id:'meteoric',version:1,label:'METEÓRICO',
    description:'Mobilização de uma audiência para revelação e oferta em janela concentrada. Duração, horários e grau de revelação são próprios de cada campanha.',
    offerRoles:['main'],parameters:['produto ou composição do combo','oferta','públicos e elegibilidade','canal de concentração','cadência de convites','política de revelação','abertura e fechamento','condições de bônus','prazo e formato de entrega'],
    phases:[
      {key:'preparation',label:'PREPARAÇÃO',objective:'Definir oferta, jornada e condições verificáveis.',acceptance:'Composição, condições por público, entrega e destino revisados.',actions:[
        action('offer','estruturar oferta e composição do produto',['eixo','lastro','prumo'],'oferta versionada','definir valor e entrega'),
        action('group','preparar canal e regras de participação',['vinculo'],'plano de canal e público','organizar a audiência'),
      ]},
      {key:'invitations',label:'CONVITES',objective:'Concentrar interesse no destino escolhido.',acceptance:'Cada peça tem público, canal e CTA; informação revelada corresponde à fase.',actions:[
        action('editorial','preparar conteúdo de convite',['trama','verbo','forma'],'pautas e criativos','levar ao destino da revelação'),
        action('messages','preparar convites de relacionamento',['vinculo','verbo'],'mensagens por público','mobilizar a audiência'),
      ]},
      {key:'reveal',label:'REVELAÇÃO',objective:'Apresentar a proposta e a condição de abertura.',acceptance:'Produto, benefícios sustentados, preço e elegibilidade conferidos antes de circular.',actions:[
        action('presentation','preparar revelação da oferta',['verbo','forma'],'apresentação da oferta','esclarecer proposta e condição'),
        action('interaction','preparar perguntas e respostas',['vinculo'],'plano de interação','tratar dúvidas'),
      ]},
      {key:'sales',label:'VENDAS',objective:'Operar a janela definida para a oferta.',acceptance:'Links e condições corretos por público; abertura é marco explícito, não efeito de salvar.',actions:[
        action('opening','preparar abertura e mensagens por público',['vinculo','trama'],'plano de abertura','converter com condição correta'),
        action('support','organizar suporte e acompanhamento',['vinculo'],'fila de dúvidas','acompanhar interessados'),
      ]},
      {key:'closing',label:'FECHAMENTO',objective:'Cumprir o encerramento e as condições anunciadas.',acceptance:'Prazo e bônus verdadeiros; datas não copiadas de exemplo histórico.',actions:[
        action('last-call','preparar comunicação de fechamento',['vinculo','trama','verbo'],'mensagens e marco final','informar encerramento'),
      ]},
      {key:'delivery',label:'ENTREGA E RESULTADO',objective:'Entregar os componentes adquiridos e apurar a campanha.',acceptance:'Acesso, suporte e resultado vinculados à compra correta.',actions:[
        action('access','preparar entrega e acesso por produto',['vinculo','prumo'],'plano de entrega','ativar os itens adquiridos'),
        action('economy','reconciliar vendas, custos e reembolsos',['lastro'],'resultado da campanha','apurar consequência financeira'),
        action('learning','registrar aprendizados',['eixo'],'revisão da campanha','orientar nova edição'),
      ]},
    ],
  },
};
/** A fresh snapshot prevents an editor or a new model revision from changing other plans. */
export function campaignModel(id: CampaignModelId): CampaignModel {
  const m = Object.hasOwn(models,id) ? models[id] : undefined;
  if (!m) throw new Error('modelo de campanha desconhecido');
  return structuredClone(m);
}
export function campaignModelCatalog() { return Object.keys(models).map(id=>campaignModel(id as CampaignModelId)); }
export type EconomicReference = { ownerId:string; businessId:string; source:string; productId:string; offerId:string; revision:string };
type DraftInput = { ownerId:string; businessId:string; campaignId:string; title:string; modelId:CampaignModelId; offers?:Partial<Record<OfferRole,EconomicReference>> };
export function createCampaignPlan(input: DraftInput) {
  for (const value of [input.ownerId,input.businessId,input.campaignId,input.title]) {
    if (typeof value!=='string'||!value.trim()) throw new Error('titular, negócio, ID e nome da campanha são obrigatórios');
  }
  const model=campaignModel(input.modelId);
  const offers=structuredClone(input.offers||{});
  for(const [role,ref] of Object.entries(offers)) {
    if(!model.offerRoles.includes(role as OfferRole)||!ref||ref.ownerId!==input.ownerId||ref.businessId!==input.businessId) throw new Error('oferta fora do titular, negócio ou papel da campanha');
    if([ref.source,ref.productId,ref.offerId,ref.revision].some(v=>typeof v!=='string'||!v.trim())) throw new Error('referência da oferta incompleta');
  }
  if(offers.entry&&offers.main&&offers.entry.source===offers.main.source&&offers.entry.offerId===offers.main.offerId) throw new Error('ingresso e oferta principal precisam de referências distintas');
  const prefix=[input.ownerId,input.businessId,input.campaignId].map(encodeURIComponent).join('/');
  return {
    schema:'pulso.campaign-plan.v1' as const, id:input.campaignId, ownerId:input.ownerId,businessId:input.businessId,title:input.title,
    state:'draft' as const,revision:1,model:{id:model.id,version:model.version},offers,
    timezone:'America/Sao_Paulo',budget:null,replayPolicy:null,
    unresolvedOffers:model.offerRoles.filter(role=>!offers[role]),parameters:model.parameters,
    phases:model.phases.map(phase=>({...phase,id:prefix+'/phase/'+phase.key,startsAt:null,endsAt:null,
      actions:phase.actions.map(a=>({...a,id:prefix+'/action/'+phase.key+'/'+a.key,state:'draft' as const,assignee:null,
        plannedAt:null,actualAt:null,assetRefs:[],providerBindings:[],executionReceipt:null})),
    })),
    execution:'not-dispatched' as const,
  };
}
