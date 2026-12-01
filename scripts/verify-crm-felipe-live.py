import socket,json,hashlib
from pathlib import Path
def call(x):
 with socket.socket(socket.AF_UNIX) as s:
  s.settimeout(120);s.connect('/root/.openclaw/private/pulso-crm/engine-felipe-v1.sock');s.sendall(json.dumps(x).encode()+b'\n');parts=[]
  while b:=s.recv(65536):parts.append(b)
 r=json.loads(b''.join(parts))
 if not r['ok']:raise RuntimeError(r.get('error'))
 return r['data']
def hash_data(d):return hashlib.sha256(json.dumps({k:d[k] for k in ['records','people','companies','tasks','notes']},sort_keys=True).encode()).hexdigest()
g=call({'workspace':'guayi','action':'read'});f=call({'workspace':'felipe','action':'read'})
assert g['workspaceId']!=f['workspaceId']
assert not ({x['id'] for x in g['people']} & {x['id'] for x in f['people']})
x={'workspace':'felipe','action':'createTask','requestId':'pulso-felipe-onboarding-20261129-v1','title':'Organizar a entrada de contatos reais no CRM pessoal','body':'Workspace Felipe Dutra conectado à PULSO. Os cinco contatos, cinco organizações e seis oportunidades iniciais são exemplos do Twenty. Definir quais relações pessoais importar ou cadastrar e revisar os exemplos com Fe antes de qualquer exclusão. Não copiar dados da GUAYI nem enviar mensagens.','status':'TODO'}
r=call(x);replay=call(x);assert r==replay and r['verified']
f2=call({'workspace':'felipe','action':'read'});assert sum(t['id']==r['id'] for t in f2['tasks'])==1
g2=call({'workspace':'guayi','action':'read'});assert hash_data(g)==hash_data(g2)
proof={'felipe':{'workspaceId':f2['workspaceId'],'counts':f2['counts'],'stages':f2['stages']},'guayi':{'workspaceId':g2['workspaceId'],'counts':g2['counts'],'hashBefore':hash_data(g),'hashAfter':hash_data(g2)},'task':r,'replaySameId':True,'peopleIdsDisjoint':True}
Path('proof/crm-felipe-v1/live.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2));print(json.dumps(proof,ensure_ascii=False))
