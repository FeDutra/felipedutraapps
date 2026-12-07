#!/usr/bin/env python3
"""Private lab bridge. Run via Gateway protected egress; no credentials on disk."""
import os,json,hashlib,socketserver,urllib.request,urllib.parse,urllib.error,sqlite3,datetime,re
from pathlib import Path
from contextvars import ContextVar
ROOT=Path(os.environ.get('PULSO_CRM_ROOT','/root/.openclaw/private/pulso-crm'))
STAGES={'NEW':'Novo interesse','SCREENING':'Orientação inicial','MEETING':'Intenção de vaga','PROPOSAL':'Análise pedagógica','OPTION_CRECHE':'Creche','CUSTOMER':'Aprovado · sem bolsa','OPTION_6':'Assistência social · com bolsa','OPTION_7':'Documentação','OPTION_8':'Matrícula concluída','OPTION_9':'Nutrição','ETAPA_DA_MATRICULA':'Encerrado'}
WORKSPACE='52a2f83d-f2dc-4cb5-b479-cc676c21757c'
CONFIGS={
 'guayi':{'id':WORKSPACE,'name':'GUAYI','secret':'TWENTY_GUAYI_AUTH_HEADER','origin':'https://crm.felipedutra.com','stages':STAGES},
 'felipe':{'id':'bb2cf6f2-5d52-4a7a-a2fd-1eed3c018bd8','name':'Felipe Dutra','secret':'TWENTY_FELIPE_AUTH_HEADER','origin':'https://crm.felipedutra.com','stages':{'NEW':'New','SCREENING':'Screening','MEETING':'Meeting','PROPOSAL':'Proposal','CUSTOMER':'Customer'}},
 'bruno':{'id':'fc85f7c4-bfcd-473b-88d1-7d623ba44610','name':'BRUNO ARACATY','secret':'TWENTY_BRUNO_AUTH_HEADER','origin':'https://bruno.crm.felipedutra.com','stages':{'NEW':'Novo','SCREENING':'Qualificação','MEETING':'Reunião','PROPOSAL':'Proposta','CUSTOMER':'Cliente'}}
}
CONTEXT=ContextVar('crm_workspace',default='guayi')
def digest(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()
VERIFIED=set()
def api(path,method='GET',body=None):
 workspace=CONTEXT.get();config=CONFIGS[workspace]
 if workspace not in VERIFIED:
  req=urllib.request.Request(config['origin']+'/metadata',headers={'Authorization':os.environ[config['secret']],'Content-Type':'application/json'},data=json.dumps({'query':'{ currentWorkspace { id displayName } }'}).encode())
  identity=json.load(urllib.request.urlopen(req,timeout=30))
  if identity.get('data',{}).get('currentWorkspace',{}).get('id')!=config['id']:raise ValueError('credencial não corresponde ao workspace esperado')
  VERIFIED.add(workspace)
 req=urllib.request.Request(config['origin']+'/rest/'+path,method=method,headers={'Authorization':os.environ[CONFIGS[CONTEXT.get()]['secret']],'Content-Type':'application/json'},data=json.dumps(body).encode() if body is not None else None)
 return json.load(urllib.request.urlopen(req,timeout=30))
def listing(kind):
 rows=[];after=None
 for _ in range(100):
  d=api(kind+'?limit=200'+('&starting_after='+urllib.parse.quote(after) if after else ''))
  rows+=d['data'][kind]
  if not d.get('pageInfo',{}).get('hasNextPage'):return rows
  nxt=d['pageInfo']['endCursor']
  if nxt==after: raise ValueError('paginação não avançou')
  after=nxt
 raise ValueError('limite de consulta atingido')
def projection(o,people):
 p=people.get(o.get('pointOfContactId'),{})
 return {'id':o['id'],'name':o.get('name',''),'person':(' '.join(p.get('name',{}).values())).strip(),'personId':p.get('id'),'companyId':o.get('companyId'), 'stage':o.get('stage',''),'history':o.get('contactHistory',''),'nextAction':o.get('nextAction',''),'nextActionDate':o.get('nextActionDate') or '', 'updatedAt':o.get('updatedAt'), 'revision':digest(o), 'email':o.get('familyEmail',{}).get('primaryEmail') or p.get('emails',{}).get('primaryEmail',''), 'phone':p.get('phones',{}).get('primaryPhoneNumber',''),'origin':o.get('origin',''),'year':o.get('schoolYear',''),'segment':o.get('segment','')}
def bounded(value,limit,label):
 if not isinstance(value,str) or len(value)>limit:raise ValueError(label+' inválido')
 return value

def required(value,limit,label):
 text=bounded(value,limit,label).strip()
 if not text:raise ValueError(label+' obrigatório')
 return text

def record_id(value):
 if not isinstance(value,str) or not re.fullmatch('[a-f0-9-]{36}',value):raise ValueError('registro inválido')
 return value

def task_projection(t):
 return {'id':t['id'],'title':t.get('title',''),'status':t.get('status',''),'dueAt':t.get('dueAt'),'body':(t.get('bodyV2') or {}).get('markdown',''),'revision':digest(t)}

def run(x):
 workspace=x.get('workspace')
 if workspace not in CONFIGS:raise ValueError('workspace indisponível')
 if x.get('workspaceId',CONFIGS[workspace]['id'])!=CONFIGS[workspace]['id']:raise ValueError('identidade do workspace divergiu')
 token=CONTEXT.set(workspace)
 try:return run_scoped(x)
 finally:CONTEXT.reset(token)

def run_scoped(x):
 workspace=CONTEXT.get();config=CONFIGS[workspace]
 if workspace!='guayi' and x.get('action')=='saveFollowup':raise ValueError('este CRM usa tarefas nativas; campos de acompanhamento institucional indisponíveis')
 action=x.get('action')
 if action=='read':
  people=listing('people');opps=listing('opportunities');tasks=listing('tasks');companies=listing('companies');notes=listing('notes');targets=listing('noteTargets')
  pmap={p['id']:p for p in people}
  return {'workspace':workspace,'workspaceId':config['id'],'name':config['name'],'supportsFollowup':workspace=='guayi','engine':'Twenty','readAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'stages':config['stages'],'records':[projection(o,pmap) for o in opps], 'people':[{'id':p['id'],'name':' '.join(p.get('name',{}).values()).strip(),'email':p.get('emails',{}).get('primaryEmail',''),'phone':p.get('phones',{}).get('primaryPhoneNumber',''),'companyId':p.get('companyId')} for p in people], 'companies':[{'id':c['id'],'name':c.get('name','')} for c in companies], 'notes':[{'id':n['id'],'title':n.get('title',''),'body':(n.get('bodyV2') or {}).get('markdown',''),'createdAt':n.get('createdAt'),'targets':[{'opportunityId':t.get('targetOpportunityId'),'personId':t.get('targetPersonId'),'companyId':t.get('targetCompanyId')} for t in targets if t.get('noteId')==n['id']]} for n in notes], 'tasks':[task_projection(t) for t in tasks], 'counts':{'people':len(people),'opportunities':len(opps),'companies':len(companies),'tasks':len(tasks),'notes':len(notes)}}
 if action not in ['saveFollowup','createTask','updateTask','createPerson','createCompany']:raise ValueError('ação não disponível')
 rid=x.get('requestId','')
 if not isinstance(rid,str) or not 16<=len(rid)<=100:raise ValueError('identidade de pedido inválida')
 db=sqlite3.connect(ROOT/'journal.sqlite');db.execute('CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY,intent TEXT,state TEXT,result TEXT)')
 intent=digest(x);old=db.execute('SELECT intent,state,result FROM requests WHERE id=?',(rid,)).fetchone()
 if old:
  if old[0]!=intent:raise ValueError('pedido reutilizado com outra intenção')
  if old[1]=='done':return json.loads(old[2])
  raise ValueError('resultado anterior incerto; reconciliar antes de repetir')
 if action=='saveFollowup':
  ident=x.get('id','')
  if not re.fullmatch('[a-f0-9-]{36}',ident):raise ValueError('registro inválido')
  before=api('opportunities/'+ident)['data']['opportunity']
  if digest(before)!=x.get('revision'):raise ValueError('registro mudou no Twenty; atualize antes de gravar')
  text=x.get('nextAction','');date=x.get('nextActionDate','')
  if not isinstance(text,str) or not text.strip() or len(text)>2000:raise ValueError('próximo passo obrigatório, até 2000 caracteres')
  if date:datetime.date.fromisoformat(date)
  body={'nextAction':text.strip(),'nextActionDate':date or None};path='opportunities/'+ident;method='PATCH'
 elif action in ['createTask','updateTask']:
  title=required(x.get('title'),200,'título')
  body={'title':title,'status':x.get('status','TODO')}
  if body['status'] not in ['TODO','IN_PROGRESS','DONE']:raise ValueError('estado de tarefa inválido')
  if 'dueDate' in x:
   date=x.get('dueDate') or ''
   if date:datetime.date.fromisoformat(date)
   body['dueAt']=date+'T12:00:00-03:00' if date else None
  if 'body' in x:body['bodyV2']={'markdown':bounded(x['body'],10000,'descrição')}
  path='tasks';method='POST'
  if action=='updateTask':
   ident=record_id(x.get('id'));path+='/' +ident;method='PATCH'
   before=api(path)['data']['task']
   if digest(before)!=x.get('revision'):raise ValueError('tarefa mudou no Twenty; atualize antes de gravar')
 elif action=='createCompany':
  name=required(x.get('name'),200,'nome da organização')
  if any(c.get('name','').strip().casefold()==name.casefold() for c in listing('companies')):raise ValueError('já existe uma organização com esse nome; confira a fonte')
  body={'name':name};path='companies';method='POST'
 else:
  name=required(x.get('name'),200,'nome da pessoa');parts=name.split(' ',1)
  email=required(x.get('email'),254,'e-mail').lower()
  if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',email):raise ValueError('e-mail inválido')
  if any((p.get('emails',{}).get('primaryEmail') or '').lower()==email for p in listing('people')):raise ValueError('já existe uma pessoa com esse e-mail; confira a fonte')
  body={'name':{'firstName':parts[0],'lastName':parts[1] if len(parts)>1 else ''},'emails':{'primaryEmail':email,'additionalEmails':[]}}
  if x.get('companyId'):
   company=record_id(x['companyId']);api('companies/'+company);body['companyId']=company
  path='people';method='POST'
 db.execute('INSERT INTO requests VALUES(?,?,?,?)',(rid,intent,'pending','{}'));db.commit()
 result=api(path,method,body)
 if action=='saveFollowup':
  after=api(path)['data']['opportunity']
  if after.get('nextAction')!=body['nextAction'] or (after.get('nextActionDate') or '')[:10]!=(body['nextActionDate'] or ''):raise ValueError('gravação não reconciliada')
  result={'id':ident,'revision':digest(after),'nextAction':after['nextAction'],'nextActionDate':after.get('nextActionDate'),'verified':True}
 else:
  kind,singular,created={'createTask':('tasks','task','createTask'),'updateTask':('tasks','task',None),'createCompany':('companies','company','createCompany'),'createPerson':('people','person','createPerson')}[action]
  if created:ident=result['data'][created]['id']
  after=api(kind+'/'+ident)['data'][singular]
  for key,value in body.items():
   actual=after.get(key)
   if key=='dueAt':
    if (actual or '')[:10]!=(value or '')[:10]:raise ValueError('prazo não reconciliado')
   elif isinstance(value,dict):
    if not isinstance(actual,dict) or any(actual.get(k)!=v for k,v in value.items()):raise ValueError('gravação não reconciliada')
   elif actual!=value:raise ValueError('gravação não reconciliada')
  result={**(task_projection(after) if singular=='task' else {'id':ident,'name':after.get('name')}),'verified':True}
 db.execute('UPDATE requests SET state=?,result=? WHERE id=?',('done',json.dumps(result),rid));db.commit();return result
class Handler(socketserver.StreamRequestHandler):
 def handle(self):
  try:
   raw=self.rfile.readline(65537)
   if len(raw)>65536:raise ValueError('pedido muito grande')
   result={'ok':True,'data':run(json.loads(raw))}
  except ValueError as e:result={'ok':False,'error':str(e)}
  except Exception:result={'ok':False,'error':'Twenty indisponível ou resultado incerto; edição preservada'}
  self.wfile.write(json.dumps(result,ensure_ascii=False).encode()+b'\n')
if __name__=='__main__':
 ROOT.mkdir(parents=True,exist_ok=True,mode=0o700);os.umask(0o077)
 socket=ROOT/os.environ.get('PULSO_CRM_SOCKET','engine.sock')
 if socket.exists():raise SystemExit('socket já existe; não substituir executor ativo')
 server=socketserver.UnixStreamServer(str(socket),Handler)
 print('CRM bridge ready',flush=True)
 server.serve_forever()
