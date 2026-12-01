#!/usr/bin/env python3
"""One-shot official HTTP adapters. No daemon, dependency install, model download or automatic resubmit.
Requests originate in StudioGeneration or an agent using the identical contract.
"""
import argparse, hashlib, json, os, pathlib, sys, urllib.request, urllib.parse, urllib.error
VERSION = '0.1.0'
ENGINES = {'ace-step':('eco','acestep-v15-turbo',10,60), 'ltx':('ritmo','LTX-2.5',1,15), 'wan':('ritmo','Wan2.2',1,15), 'stable-sfx':('eco','stable-audio-3-small-sfx',1,30)}

def digest(b): return hashlib.sha256(b).hexdigest()
def read(p): return json.loads(pathlib.Path(p).read_text())
def save(p, value):
    tmp=p.with_suffix('.tmp'); tmp.write_text(json.dumps(value,ensure_ascii=False,indent=2)); tmp.replace(p)
def validate(r):
    e=ENGINES.get(r.get('engine')); t=r.get('target',{})
    if not e or r.get('schema')!='pulso.studio.request.v1' or t.get('app')!=e[0] or r.get('checkpoint')!=e[1]: raise ValueError('unsupported_request')
    if not all(isinstance(t.get(k),str) and 0<len(t[k])<=200 for k in ['ownerId','contextId','projectId','baseRevision']): raise ValueError('missing_target')
    if not isinstance(r.get('id'),str) or not r['id'] or len(r['id'])>200: raise ValueError('invalid_request_id')
    if not isinstance(r.get('prompt'),str) or not r['prompt'].strip() or len(r['prompt'])>4000 or not isinstance(r.get('system'),str) or len(r['system'])>4000: raise ValueError('invalid_prompt')
    if type(r.get('seconds')) not in (int,float) or not e[2]<=r['seconds']<=e[3] or type(r.get('variations'))!=int or r['variations'] not in [1,2] or type(r.get('seed'))!=int or not 0<=r['seed']<=2147483647: raise ValueError('invalid_parameters')
    return e

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): raise ValueError('redirect_refused')
def call(base,path,body=None,binary=False):
    url=urllib.parse.urljoin(base.rstrip('/')+'/',path)
    if urllib.parse.urlsplit(url).netloc!=urllib.parse.urlsplit(base).netloc or urllib.parse.urlsplit(url).scheme!=urllib.parse.urlsplit(base).scheme: raise ValueError('cross_origin_output_refused')
    token=os.environ.get('PULSO_ENGINE_TOKEN',''); headers={}
    if token: headers['Authorization']='Bearer '+token
    if body is not None: headers['Content-Type']='application/json'
    req=urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,headers=headers)
    with urllib.request.build_opener(NoRedirect).open(req,timeout=40) as response:
        data=response.read(128*1024*1024+1)
        if len(data)>128*1024*1024: raise ValueError('output_too_large')
        return data if binary else json.loads(data)

def prepare(r,workflow=None):
    if r['engine']=='ace-step':
        return {'prompt':r['prompt']+ ('\nProject direction: '+r['system'] if r['system'] else ''),'model':r['checkpoint'],'lyrics':'[Instrumental]','task_type':'text2music','audio_duration':r['seconds'],'batch_size':r['variations'],'use_random_seed':False,'seed':r['seed'],'audio_format':'wav','thinking':False}
    if not workflow: raise ValueError('validated_workflow_and_bindings_required')
    # Exact workflow is supplied by operator; no invented node IDs or guessed LTX sampler schema.
    pack=read(workflow)
    if pack.get('engine')!=r['engine'] or pack.get('checkpoint')!=r['checkpoint']: raise ValueError('workflow_checkpoint_mismatch')
    graph=pack['prompt']; binds=pack['bindings']
    for key,value in [('prompt',r['prompt']),('seconds',r['seconds']),('seed',r['seed'])]:
        node,field=binds[key]; graph[str(node)]['inputs'][field]=value
    if r['variations']!=1: raise ValueError('workflow_single_variation_only')
    return {'prompt':graph,'client_id':r['id']}

def main():
    p=argparse.ArgumentParser();p.add_argument('action',choices=['prepare','submit','poll','collect']);p.add_argument('request');p.add_argument('--out',required=True);p.add_argument('--endpoint');p.add_argument('--workflow');a=p.parse_args()
    raw=pathlib.Path(a.request).read_bytes();r=json.loads(raw);validate(r)
    out=pathlib.Path(a.out).resolve();out.mkdir(parents=True,exist_ok=True,mode=0o700)
    statefile=out/'state.json';reqhash=digest(raw)
    if statefile.exists():
        state=read(statefile)
        if state.get('requestHash')!=reqhash: raise ValueError('output_directory_belongs_to_another_request')
    else:state={'requestHash':reqhash,'requestId':r['id'],'state':'prepared'}
    if a.action=='prepare':
        payload=prepare(r,a.workflow);save(out/'payload.json',payload);save(out/'request.json',r);save(statefile,state);print(json.dumps({'state':state['state'],'adapterPrepared':True,'executed':False}));return
    base=a.endpoint or os.environ.get('PULSO_ENGINE_ENDPOINT','')
    u=urllib.parse.urlsplit(base)
    if u.scheme not in ['https','http'] or not u.hostname or u.username or u.password or u.query or u.fragment: raise ValueError('operator_endpoint_required')
    if u.scheme=='http' and u.hostname not in ['localhost','127.0.0.1','::1']: raise ValueError('remote_endpoint_requires_tls')
    if state.get('endpoint') and state['endpoint']!=base: raise ValueError('endpoint_changed')
    ace=r['engine']=='ace-step'; adapter='ace-http' if ace else 'comfy-workflow'
    if a.action=='submit':
        if state['state']!='prepared': raise ValueError('already_submitted_or_uncertain_do_not_repeat')
        payload=prepare(r,a.workflow)
        # A failed/timeout POST is uncertain: persist BEFORE network and never retry it automatically.
        state.update(state='submission_uncertain',endpoint=base,adapter=adapter);save(statefile,state)
        reply=call(base,'/release_task' if ace else '/prompt',payload)
        if ace and (reply.get('error') or reply.get('code')!=200):raise ValueError('provider_rejected')
        task=reply.get('data',{}).get('task_id') if ace else reply.get('prompt_id')
        if not task: raise ValueError('provider_task_id_missing')
        state.update(state='submitted',taskId=task);save(statefile,state);print(json.dumps({'state':'submitted','taskId':task}));return
    if 'taskId' not in state:raise ValueError('no_confirmed_task_id')
    reply=call(base,'/query_result',{'task_id_list':[state['taskId']]}) if ace else call(base,'/history/'+urllib.parse.quote(state['taskId'],safe=''))
    outputs=[]
    if ace:
        if reply.get('error') or reply.get('code')!=200:raise ValueError('provider_status_error')
        task=next((x for x in reply.get('data',[]) if x.get('task_id')==state['taskId']),{})
        if task.get('status')==2:state['state']='failed'
        elif task.get('status')==1:
            result=task.get('result',[]);result=json.loads(result) if isinstance(result,str) else result
            for x in result:
                if x.get('dit_model')!=r['checkpoint']:raise ValueError('actual_checkpoint_mismatch')
                outputs.append((x['file'],'.wav','audio/wav'))
        else:state['state']='submitted'
    else:
        task=reply.get(state['taskId'],{});status=task.get('status',{})
        if status.get('status_str')=='error':state['state']='failed'
        elif status.get('completed'):
            # Output nodes differ; recognize actual media extensions, not previews/images as generated video.
            for node in task.get('outputs',{}).values():
                for values in node.values():
                    if not isinstance(values,list):continue
                    for f in values:
                        if not isinstance(f,dict) or 'filename' not in f:continue
                        ext=pathlib.Path(f['filename']).suffix.lower();mime={'.mp4':'video/mp4','.webm':'video/webm','.wav':'audio/wav','.flac':'audio/flac'}.get(ext)
                        if mime and mime.startswith('audio/' if r['target']['app']=='eco' else 'video/'):outputs.append(('/view?'+urllib.parse.urlencode({k:f[k] for k in ['filename','subfolder','type'] if k in f}),ext,mime))
    if a.action=='collect' and outputs:
        if len(outputs)>r['variations']:raise ValueError('unexpected_output_count')
        receipt_outputs=[]
        for i,(url,ext,mime) in enumerate(outputs):
            b=call(base,url,binary=True)
            if not b:raise ValueError('empty_output')
            name='take-'+digest(r['id'].encode())[:12]+'-'+str(i+1)+ext
            dest=out/name
            if dest.exists() and digest(dest.read_bytes())!=digest(b):raise ValueError('existing_output_conflict')
            if not dest.exists():dest.write_bytes(b)
            receipt_outputs.append({'name':name,'sha256':digest(b),'bytes':len(b),'mime':mime})
        receipt={'schema':'pulso.studio.receipt.v1','requestId':r['id'],'target':r['target'],'engine':r['engine'],'checkpoint':r['checkpoint'],'state':'succeeded','outputs':receipt_outputs,'execution':{'adapter':adapter,'version':VERSION,'requestHash':reqhash}}
        save(out/'receipt.json',receipt);state['state']='collected'
    elif outputs:state['state']='ready'
    save(statefile,state);print(json.dumps({'state':state['state'],'outputCount':len(outputs)}))
if __name__=='__main__':
    try:main()
    except Exception as e:
        # Never echo HTTP response bodies or endpoint credentials.
        print(json.dumps({'state':'blocked','error':str(e) if isinstance(e,ValueError) else type(e).__name__}),file=sys.stderr);sys.exit(1)
