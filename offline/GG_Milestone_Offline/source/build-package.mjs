import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const parts=['engine','native-insert','cad'].map(f=>fs.readFileSync(path.join(root,'source',f+'.lsp'),'utf8'));
const code=';;; GG COORD MILE OFFLINE 2.8.4\n;;; Keep this file beside data/. See README.txt before loading.\n\n'+parts.join('\n\n');
// Chinese prompts WITHOUT any non-ASCII byte in the LSP file.
// Field reports: progeCAD reads/displays LSP bytes in the PC's ANSI code page,
// which differs between PCs (a Big5 file and a UTF-8 file each showed garbage or
// broke parsing on one of the user's PCs). CAD prompt text understands \U+XXXX,
// so every Chinese character is written as the ASCII escape \U+XXXX ("\\U+XXXX"
// inside a LISP string). The file is pure ASCII on every PC.
function inStringsOnly(src){let s=false;for(let i=0;i<src.length;i++){const c=src[i];
 if(!s&&c===';'){while(i<src.length&&src[i]!=='\n'){if(src.charCodeAt(i)>127)throw Error('Non-ASCII in comment near '+src.slice(i-20,i+20));i++;}continue;}
 if(s&&c==='\\'){i++;continue;}if(c==='"')s=!s;else if(!s&&src.charCodeAt(i)>127)throw Error('Non-ASCII outside a string');}}
inStringsOnly(code);
const zh=code.replace(/[^\x00-\x7f]/gu,ch=>{const c=ch.codePointAt(0);if(c>0xFFFF)throw Error('Outside BMP');return '\\\\U+'+c.toString(16).toUpperCase().padStart(4,'0');});
// English fallback: same program, prompts mapped back to English.
const map=JSON.parse(fs.readFileSync(path.join(root,'source/zh-map.json'),'utf8')).en_to_zh;
let en=code;for(const [e,z] of Object.entries(map))en=en.split(z).join(e);
for(const [name,text] of [['GG_COORD_MILE_OFFLINE.lsp',zh],['GG_COORD_MILE_OFFLINE_EN.lsp',en]]){
 if(/[^\x00-\x7f]/.test(text))throw Error(name+' must be ASCII');
 fs.writeFileSync(path.join(root,name),text.replaceAll('\n','\r\n'),'ascii');}
for(const f of ['GG_COORD_MILE_OFFLINE_UTF8.lsp'])if(fs.existsSync(path.join(root,f)))fs.unlinkSync(path.join(root,f));
if(!fs.existsSync(path.join(root,'GG_COORD_MILE_V4.dxf')))throw Error('Editable DXF template is missing');
console.log('Built ASCII LSP with \\U+ Chinese prompts, and an English fallback.');
