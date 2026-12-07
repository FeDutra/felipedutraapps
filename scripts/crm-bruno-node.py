#!/usr/bin/env python3
"""Fixed-purpose local consumer. Credential never leaves the canonical iMac."""
import base64, importlib.util, json, os, pathlib, sys
STATE=pathlib.Path.home()/'.local/state/pulso-twenty-bruno'
def main():
 token=STATE/'api-key.token'
 if token.stat().st_mode & 0o077:raise ValueError('credencial local sem proteção esperada')
 spec=importlib.util.spec_from_file_location('pulso_crm_engine',str(pathlib.Path(__file__).with_name('crm-engine.py')))
 engine=importlib.util.module_from_spec(spec);spec.loader.exec_module(engine)
 engine.ROOT=STATE/'pulso-connector';engine.ROOT.mkdir(mode=0o700,parents=True,exist_ok=True)
 if len(sys.argv)!=2:raise ValueError('pedido ausente')
 raw=base64.b64decode(sys.argv[1],validate=True)
 if len(raw)>16000:raise ValueError('pedido acima do limite')
 data=json.loads(raw)
 if data.get('workspace')!='bruno':raise ValueError('workspace indisponível neste consumidor')
 os.environ['TWENTY_BRUNO_AUTH_HEADER']='Bearer '+token.read_text().strip()
 try:return engine.run(data)
 finally:os.environ.pop('TWENTY_BRUNO_AUTH_HEADER',None)
if __name__=='__main__':
 try:result={'ok':True,'data':main()}
 except Exception as e:result={'ok':False,'error':str(e) if isinstance(e,ValueError) else 'CRM Bruno indisponível; rascunho preservado'}
 print(json.dumps(result,ensure_ascii=False))
