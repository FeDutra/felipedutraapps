"""Materialize the exact official FilmCraft engine for web and desktop builds."""
import hashlib,io,urllib.request,zipfile,json
from pathlib import Path
VERSION='0.20.1'
SHA='1cf3072e3f3b6535fcd024d6f6ab2a16cf7776345d868037dc630de0ad0dbbb8'
URL=f'https://github.com/storytold/filmcraft/releases/download/v{VERSION}/filmcraft-web-{VERSION}.zip'
def prepare():
 root=Path(__file__).resolve().parent.parent/'public/engines'
 manifest=root/f'filmcraft-{VERSION}'/'pulso-engine.json'
 if manifest.exists():
  m=json.loads(manifest.read_text())
  if m.get('archiveSha256')==SHA and m.get('files') and all((manifest.parent/name).is_file() and hashlib.sha256((manifest.parent/name).read_bytes()).hexdigest()==digest for name,digest in m['files'].items()):
   print(f'FilmCraft {VERSION} cached bytes verified');return
 data=urllib.request.urlopen(URL,timeout=120).read()
 if hashlib.sha256(data).hexdigest()!=SHA: raise RuntimeError('Engine checksum mismatch')
 with zipfile.ZipFile(io.BytesIO(data)) as z:
  for name in z.namelist():
   p=Path(name)
   if p.is_absolute() or '..' in p.parts or p.parts[0]!=f'filmcraft-web-{VERSION}': raise RuntimeError('Unsafe archive path')
   target=root/f'filmcraft-{VERSION}'/Path(*p.parts[1:])
   if name.endswith('/'): target.mkdir(parents=True,exist_ok=True)
   else:
    target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(z.read(name))
 files={str(f.relative_to(manifest.parent)):hashlib.sha256(f.read_bytes()).hexdigest() for f in manifest.parent.rglob('*') if f.is_file() and f!=manifest}
 manifest.write_text(json.dumps({'version':VERSION,'archiveSha256':SHA,'files':files},indent=2))
 print(f'FilmCraft {VERSION} verified: {SHA}')
if __name__=='__main__': prepare()
