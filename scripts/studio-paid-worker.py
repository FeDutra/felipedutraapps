#!/usr/bin/env python3
"""Higgsfield official API, one-shot. No daemon or implicit billable generation.
Credentials are resolved by the invoking protected operator, never read from browser requests.
"""
import argparse, hashlib, importlib.util, json, os, pathlib, re, sys, urllib.parse, urllib.request
spec=importlib.util.spec_from_file_location('studio_engine',pathlib.Path(__file__).with_name('studio-engine-worker.py'))
engine=importlib.util.module_from_spec(spec);spec.loader.exec_module(engine)
ORIGIN='https://api.higgsfield.ai'
MODEL='higgsfield/cinema-studio/4.0'
def validate(r):
    if r.get('engine')!='higgsfield' or r.get('checkpoint')!=MODEL: raise ValueError('higgsfield_model_required')
    # Reuse scope and bounds validation in the shared worker.
    engine.ENGINES['higgsfield']=('ritmo',MODEL,4,30);engine.validate(r)
    if r.get('aspectRatio','16:9') not in ['16:9','9:16','1:1']:raise ValueError('unsupported_higgsfield_aspect_ratio')
    if r['variations']!=1 or type(r['seconds'])!=int:raise ValueError('one_integer_duration_take_per_paid_request')
def payload(r):
    validate(r)
    return {'prompt':r['prompt']+ ('\nProject system reference: '+r['system'] if r['system'] else ''),'duration':r['seconds'],'aspect_ratio':r.get('aspectRatio','16:9')}
def checked_url(url):
    u=urllib.parse.urlsplit(url)
    if u.scheme!='https' or u.netloc!='api.higgsfield.ai' or u.username or u.password or u.fragment:raise ValueError('untrusted_provider_url')
    return url
def call(url,body=None,key=None):
    checked_url(url)
    kid,secret=os.environ.get('HF_API_KEY_ID',''),os.environ.get('HF_API_KEY_SECRET','')
    authorization=os.environ.get('HF_AUTHORIZATION','')
    if not authorization and (not kid or not secret):raise ValueError('protected_higgsfield_credentials_required')
    headers={'Authorization':authorization or 'Key '+kid+':'+secret,'Content-Type':'application/json'}
    if key:headers['Idempotency-Key']=key
    req=urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,headers=headers)
    with urllib.request.build_opener(engine.NoRedirect).open(req,timeout=40) as response:
        b=response.read(1024*1024+1)
        if len(b)>1024*1024:raise ValueError('response_too_large')
        return json.loads(b)
def execute(action,r,raw,out,charge=False):
    validate(r);out=pathlib.Path(out);out.mkdir(parents=True,exist_ok=True,mode=0o700)
    fingerprint=hashlib.sha256(raw).hexdigest();f=out/'state.json'
    state=engine.read(f) if f.exists() else {'state':'prepared','requestHash':fingerprint,'requestId':r['id']}
    if state['requestHash']!=fingerprint:raise ValueError('output_directory_belongs_to_another_request')
    if action=='prepare':
        engine.save(out/'payload.json',payload(r));engine.save(out/'request.json',r);engine.save(f,state)
        return {'state':state['state'],'executed':False}
    if action=='submit':
        if not charge:raise ValueError('explicit_billable_execution_required')
        if state['state']!='prepared':raise ValueError('already_submitted_or_uncertain_do_not_repeat')
        if not os.environ.get('HF_AUTHORIZATION') and (not os.environ.get('HF_API_KEY_ID') or not os.environ.get('HF_API_KEY_SECRET')):raise ValueError('protected_higgsfield_credentials_required')
        data=payload(r);state['state']='submission_uncertain';engine.save(f,state)
        reply=call(ORIGIN+'/'+MODEL,data,hashlib.sha256((r['id']+fingerprint).encode()).hexdigest())
        task=reply.get('request_id','');status=reply.get('status_url','')
        if not re.fullmatch(r'[A-Za-z0-9-]{1,200}',task):raise ValueError('invalid_provider_request_id')
        checked_url(status)
        if urllib.parse.urlsplit(status).path!='/requests/'+task+'/status':raise ValueError('unexpected_status_path')
        state.update(state='submitted',providerRequestId=task,statusUrl=status);engine.save(f,state)
    elif action=='poll':
        if state['state']=='completed':return {'state':'completed','providerRequestId':state['providerRequestId']}
        if not state.get('statusUrl'):raise ValueError('no_confirmed_submission')
        reply=call(state['statusUrl'])
        if reply.get('request_id')!=state['providerRequestId']:raise ValueError('provider_request_mismatch')
        status=reply.get('status')
        if status not in ['queued','in_progress','completed','failed','nsfw','canceled']:raise ValueError('unknown_provider_state')
        state['state']=status
        if status=='completed':
            url=reply.get('video',{}).get('url','');u=urllib.parse.urlsplit(url)
            if u.scheme!='https' or not u.hostname or u.username or u.password:raise ValueError('invalid_media_url')
            # URL may be bearer-capable: save privately, do not print. Retrieval requires storage adapter.
            engine.save(out/'provider-result.json',{'videoUrl':url,'requestId':state['providerRequestId'],'requestHash':fingerprint})
        engine.save(f,state)
    return {'state':state['state'],'providerRequestId':state.get('providerRequestId'),'mediaCollection':'pending_private_storage_adapter'}
def main():
    p=argparse.ArgumentParser();p.add_argument('action',choices=['prepare','submit','poll']);p.add_argument('request');p.add_argument('--out',required=True);p.add_argument('--allow-charge',action='store_true');a=p.parse_args()
    raw=pathlib.Path(a.request).read_bytes();r=json.loads(raw)
    print(json.dumps(execute(a.action,r,raw,a.out,a.allow_charge)))
if __name__=='__main__':
    try:main()
    except Exception as e:
        print(json.dumps({'state':'blocked','error':str(e) if isinstance(e,ValueError) else type(e).__name__}),file=sys.stderr);sys.exit(1)
