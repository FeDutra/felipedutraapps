#!/usr/bin/env python3
"""One-shot official native engines. Private scoped lab, immutable outputs; no shell/network."""
import sys,json,pathlib,subprocess,hashlib,base64,uuid,os,resource
BASE=pathlib.Path('/root/.openclaw/workspace/labs')
PHOTO=BASE/'photocraft-0.23.1/photocraft-0.23.1-linux-x86_64/bin/photocraft-cli'
SOUND=BASE/'soundcraft-0.20.1/soundcraft-0.20.1-linux-x86_64/bin/soundcraft-cli'
def bounded():
 resource.setrlimit(resource.RLIMIT_AS,(3*1024**3,3*1024**3));resource.setrlimit(resource.RLIMIT_CPU,(100,100));os.environ['RAYON_NUM_THREADS']='2'
def run(args):
 r=subprocess.run([str(v) for v in args],capture_output=True,text=True,timeout=110,preexec_fn=bounded)
 if r.returncode:raise ValueError(r.stderr[:500] or 'native engine failed')
 return r.stdout

def decode(value,limit=12*1024**2):
 b=base64.b64decode(value,validate=True)
 if not b or len(b)>limit:raise ValueError('native input size limit')
 return b

def result_file(root,name,mime):
 f=root/name;b=f.read_bytes();return {'name':name,'mime':mime,'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'data':base64.b64encode(b).decode()}
def position(s):
 return f'{int(s//3600):02}:{int(s//60)%60:02}:{s%60:09.6f}'
def execute(r,root):
 root=pathlib.Path(root);root.mkdir(parents=True,exist_ok=True,mode=0o700)
 if r['engine']=='photo':
  ext=r.get('extension','').lower()
  if ext not in ['png','jpg','jpeg','webp','psd','pcraft']:raise ValueError('unsupported native image')
  f=root/('source.'+ext);f.write_bytes(decode(r['data']))
  info=json.loads(run([PHOTO,'info',f]));size=info.get('size',{});width=info.get('width',size.get('width',0));height=info.get('height',size.get('height',0))
  if width and (width>4096 or height>4096):raise ValueError('native canvas exceeds 4096 pixels')
  args=[PHOTO,'run',f,'--out',root/'document.pcraft','--no-gpu']
  allowed=['image.adjustments.desaturate','image.adjustments.invert']
  op=r.get('operation')
  if op:
   if op not in allowed:raise ValueError('unsupported image operation')
   args+=['--cmd',op]
  run(args);run([PHOTO,'convert',root/'document.pcraft',root/'preview.png','--no-gpu']);run([PHOTO,'convert',root/'document.pcraft',root/'document.psd','--no-gpu'])
  return {'engine':'PhotoCraft','version':'0.23.1','info':json.loads(run([PHOTO,'info',root/'document.pcraft'])),'files':[result_file(root,'preview.png','image/png'),result_file(root,'document.pcraft','application/octet-stream'),result_file(root,'document.psd','image/vnd.adobe.photoshop')]}
 if r['engine']=='sound':
  clips=r.get('clips',[])
  if not 1<=len(clips)<=16:raise ValueError('use 1–16 clips')
  session=root/'session.scraft';end=0;total=0
  for i,c in enumerate(clips):
   for key,lo,hi in [('start',0,600),('offset',0,600),('duration',.01,600),('gainDb',-60,0)]:
    if type(c.get(key)) not in (int,float) or not lo<=c[key]<=hi:raise ValueError('invalid clip '+key)
   b=decode(c['data'],32*1024**2);total+=len(b)
   if total>32*1024**2:raise ValueError('native audio input max 32 MiB')
   if c.get('extension') not in ['wav','flac','mp3','ogg','aiff','m4a']:raise ValueError('unsupported audio')
   file=root/(str(i)+'.'+c['extension']);file.write_bytes(b)
   args=[SOUND,'run']+(['--in',session] if session.exists() else [])+['--cmd','file.import_audio='+json.dumps({'path':str(file),'at':0}),'--save',root/'imported.scraft']
   imported=run(args);line=next(l for l in imported.splitlines() if l.startswith('file.import_audio: '));item=json.loads(line.split(': ',1)[1])['imported'][0];clip=item['clip'];track=item['track'];rate=json.loads((root/'imported.scraft').read_text())['sample_rate']
   # Positions in seconds strings avoid assumptions about session sample rate.
   trim={'clip':clip,'start':round(c['offset']*rate),'end':round((c['offset']+c['duration'])*rate)}
   args=[SOUND,'run','--in',root/'imported.scraft','--cmd','edit.trim_clip='+json.dumps(trim),'--cmd','edit.move_clips='+json.dumps({'clips':[clip],'to':round(c['start']*rate)}),'--cmd','clip.gain='+json.dumps({'clips':[clip],'db':c['gainDb']}),'--cmd','mix.mute='+json.dumps({'tracks':[track],'value':bool(c.get('muted',False))}),'--save',session]
   run(args);end=max(end,c['start']+c['duration'])
  run([SOUND,'run','--in',session,'--bounce',root/'mix.wav','--start','0','--end',str(end)])
  # SoundCraft saves a portable Audio Files tree beside the native session.
  import zipfile
  with zipfile.ZipFile(root/'session.zip','w',zipfile.ZIP_DEFLATED) as z:
   z.write(session,'session.scraft')
   for f in (root/'Audio Files').rglob('*'):
    if f.is_file():z.write(f,str(f.relative_to(root)))
  return {'engine':'SoundCraft','version':'0.20.1','files':[result_file(root,'mix.wav','audio/wav'),result_file(root,'session.zip','application/zip')]}
 raise ValueError('unknown engine')
if __name__=='__main__':
 try:
  r=json.load(sys.stdin);out=execute(r,sys.argv[1]);print(json.dumps(out))
 except Exception as e:print(json.dumps({'error':str(e)}));sys.exit(1)
