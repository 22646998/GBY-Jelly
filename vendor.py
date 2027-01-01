"""Bundle only the offline icon artwork, motion functions and palette from madeofjelly."""
from pathlib import Path
import base64, hashlib, json, re, sys, tarfile

root = Path(__file__).resolve().parent
archive = Path(sys.argv[1])
expected = 'ZliJcIdKNJz3R5ZldWvq8XBsGaleAsBO/mGVCsOZfQ11e681TJK+QpKX9Zs1anBBC1zHnxYUieTHsxq5SH2pxQ=='
if hashlib.sha512(archive.read_bytes()).digest() != base64.b64decode(expected):
    raise ValueError('Expected the official madeofjelly 0.6.0 npm tarball')

with tarfile.open(archive) as package:
    def read(path):
        return package.extractfile('package/' + path).read().decode()
    notices = {}
    for src, dest in [('LICENSE','Jelly-LICENSE.txt'), ('octicons-LICENSE','octicons-LICENSE'), ('THIRD-PARTY.txt','THIRD-PARTY.txt')]:
        notices[src] = read(src)
        (root / dest).write_text(notices[src], encoding='utf-8')
    effects = read('effects.js')
    mount = read('mount.js')
    parts = ['/*! Made of Jelly 0.6.0\n' + notices['LICENSE'] + '*/',
             "window.Jelly=(()=>{'use strict';const icons=Object.create(null);",
             "const register=(_host,_opts,art,animate,_sound,name)=>{icons[name]={art,animate}};",
             effects[effects.index('function palette('):effects.rindex('export {')],
             mount[mount.index('function opticalBox('):]]
    names = json.loads(read('names.json'))
    for key in names:
        src = read('vanilla/Jelly' + key + '.js')
        m = re.fullmatch(r'import\{mount as (\w+)\}from"\.\./mount.js";(.*?)export\{(\w+) as Jelly(\w+)\};\s*',src,re.S)
        if not m or m[4] != key:
            raise ValueError(key)
        parts.append('((' + m[1] + ')=>{' + m[2] + ';' + m[3] + '();})(register);')
    parts.append("return {icons,paintSvg,opticalBox,version:'0.6.0',notices:" + json.dumps(notices) + "};})();\n")
    (root / 'jelly.js').write_text('\n'.join(parts), encoding='utf-8')
    print(len(names),'offline icons')
