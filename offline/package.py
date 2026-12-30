"""Package only end-user files, with stable timestamps and sorted tiles."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import hashlib, json
root = Path(__file__).resolve().parent
cad = root / 'GG_Milestone_Offline'
manifest = (root.parent / 'data/manifest.json').read_bytes()
digest = hashlib.sha256(manifest).hexdigest()
version = 'web-' + digest[:12] + '-g3-t7c500'
files = [cad / name for name in ('GG_COORD_MILE_OFFLINE.lsp','GG_COORD_MILE_OFFLINE_EN.lsp',
         'GG_COORD_MILE_V4.dwg','GG_COORD_MILE_V4.dxf','README.txt','INSTALL.txt')]
files += sorted((cad / 'data').glob('*.ggd'))
index = (cad / 'data/index.ggd').read_text('ascii')
if index.count('("road" ') != len(json.loads(manifest)['roads']):
    raise ValueError('Road count mismatch')
import re
archives = list(root.glob('GG_Milestone_Offline_v*.zip'))
if len(archives) != 1:
    raise ValueError('Expected exactly one existing CAD archive')
previous = archives[0]
serial = int(re.fullmatch(r'GG_Milestone_Offline_v(\d+)\.zip', previous.name)[1])
target = root / f'GG_Milestone_Offline_v{serial+1:03d}.zip'
docs = {}
for doc in (root / 'README.md', root.parent / 'README.md'):
    text = doc.read_bytes()
    if previous.name.encode() not in text:
        raise ValueError(f'Missing download link in {doc}')
    docs[doc] = text.replace(previous.name.encode(), target.name.encode())
def add(archive, name, data):
    entry = ZipInfo(cad.name + '/' + name)
    entry.create_system = 3
    entry.external_attr = 0o100644 << 16
    archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
with ZipFile(target.with_suffix('.tmp'), 'w') as archive:
    add(archive, 'VERSION.txt', ('Data: '+version+'\r\nWebsite manifest SHA256: '+digest+'\r\n').encode())
    for f in files:
        data = f.read_bytes()
        if f.suffix == '.ggd' and not data.startswith(('("GGO5" "'+version+'" ').encode()):
            raise ValueError(f'Wrong data version in {f}')
        add(archive, f.relative_to(cad).as_posix(), data)
target.with_suffix('.tmp').replace(target)
for doc, text in docs.items():
    doc.write_bytes(text)
previous.unlink()
print(target, version)
