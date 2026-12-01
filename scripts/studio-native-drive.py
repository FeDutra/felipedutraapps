#!/usr/bin/env python3
"""Agent-side native result -> existing personal ARCA Drive. No browser OAuth or public sharing."""
import pathlib,json,sys,hashlib,subprocess,os
ROOT=pathlib.Path(__file__).resolve().parents[1]
PARENT='1raKV6LaEZulsPiCgiv9JeXtwZhLnlxqS'
ACCOUNT='felipemachadodutra@gmail.com'
def gog(*args):
 p=subprocess.run(['gog','drive',*args,'--account',ACCOUNT,'--json','--no-input'],capture_output=True,text=True,timeout=100)
 if p.returncode:raise ValueError('Drive operation failed: '+p.stderr[:200])
 return json.loads(p.stdout)
def files(reply):return reply if isinstance(reply,list) else reply.get('files',[])
def upload(directory):
 root=pathlib.Path(directory).resolve();allowed=(ROOT/'.preview-private/native').resolve();canary=(ROOT/'proof/studio-integration-v02').resolve()
 if not(root.is_relative_to(allowed) or root.is_relative_to(canary)):raise ValueError('native result outside authorized roots')
 r=json.loads((root/'result.json').read_text());receipt=root/'drive.json'
 if receipt.exists():return json.loads(receipt.read_text())
 lock=root/'drive.lock';fd=os.open(lock,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600)
 try:
  project=str(r.get('projectId','integration-canary'));scope=hashlib.sha256(str(root.parent).encode()).hexdigest()[:16];folder_name='STUDIO · '+scope
  found=files(gog('ls','--parent',PARENT,'--query',"trashed = false and mimeType = 'application/vnd.google-apps.folder' and name = '"+folder_name+"'"))
  if len(found)>1:raise ValueError('ambiguous Drive folder')
  folder=found[0] if found else gog('mkdir',folder_name,'--parent',PARENT)
  folder=folder.get('folder',folder);folder_id=folder['id'];out=[]
  for f in r['files']:
   name=f['name']
   if name not in ['preview.png','document.pcraft','document.psd','mix.wav','session.zip']:raise ValueError('unexpected native output')
   p=root/name;raw=p.read_bytes();sha=hashlib.sha256(raw).hexdigest()
   if sha!=f['sha256']:raise ValueError('native file hash changed')
   remote_name=root.name+'_'+sha[:12]+'_'+name
   matches=files(gog('ls','--parent',folder_id,'--query',"trashed = false and name = '"+remote_name+"'"))
   if len(matches)>1:raise ValueError('ambiguous Drive file')
   file=matches[0] if matches else gog('upload',str(p),'--parent',folder_id,'--name',remote_name)
   file=file.get('file',file);out.append({'name':name,'sha256':sha,'id':file['id'],'url':file.get('webViewLink','https://drive.google.com/file/d/'+file['id']+'/view')})
  result={'account':ACCOUNT,'projectId':project,'folderId':folder_id,'files':out,'publicSharingChanged':False}
  receipt.write_text(json.dumps(result,indent=2));return result
 finally:os.close(fd);lock.unlink()
if __name__=='__main__':
 try:print(json.dumps(upload(sys.argv[1])))
 except Exception as e:print(json.dumps({'error':str(e)}));sys.exit(1)
