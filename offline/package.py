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
target = root / 'GG_Milestone_Offline.zip'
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
print(target, version)
