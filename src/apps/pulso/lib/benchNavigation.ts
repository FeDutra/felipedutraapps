/** Applications select a domain; the top menu only selects views of that domain.
 * Existing view IDs and data keys stay unchanged so navigation never migrates work.
 */
export function vinculoApplications(business:boolean){
 return [
  {id:'relations',label:business?'relações / CRM':'relações',views:business?['crm','funnels']:['overview','crm','funnels']},
  {id:'chatbotx',label:'automações de conversa',views:['chatbotx']},
  {id:'whatsapp',label:'WhatsApp',views:['whatsapp']},
  {id:'chat',label:'chat',views:['chat']},
  {id:'email',label:'e-mail',views:business?['overview','campaigns','audiences','automations','reports','drafts']:['email','drafts','campaigns','automations','reports']},
  {id:'calendar',label:'agenda',views:['calendar']},
  {id:'connections',label:'conexões',views:['connections']},
 ];
}

export function vinculoViewLabel(id:string,fallback:string){
 const labels:Record<string,string>={overview:'visão geral',crm:'pessoas',email:'caixa de entrada',whatsapp:'mensagens',chat:'mensagens',calendar:'planejamento',connections:'serviços'};
 return labels[id]||fallback;
}
