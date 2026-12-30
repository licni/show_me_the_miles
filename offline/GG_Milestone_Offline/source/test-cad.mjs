import {createRequire} from 'node:module';const require=createRequire(import.meta.url);
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {Runtime,parse,sym} from './lisp-test-runtime.mjs';
const root=path.resolve(import.meta.dirname,'..');
const runtime=new Runtime();
const forms=parse(fs.readFileSync(path.join(root,'GG_COORD_MILE_OFFLINE.lsp'),'latin1'));
// Load every delivered function, without executing the interactive startup.
for(const f of forms)if(f?.[0]?.sym==='DEFUN')runtime.eval(f);
runtime.set('ggo:app','GG_OFFLINE_V2');runtime.set('ggo:version','test-v2');runtime.set('ggo:cells',[['test',1]]);
runtime.set('ggo:errors',0);
runtime.set('ggo:markers',[{car:'Circle',cdr:'GG_COORD_POINT_V13'},{car:'X',cdr:'GG_COORD_X_V21'},{car:'Arrow',cdr:'GG_COORD_ARROW_V21'}]);runtime.set('ggo:marker','Circle');runtime.set('ggo:arrow-angle',Math.atan2(1.2,3.6));runtime.set('ggo:block','GG_COORD_LABEL_V13');runtime.set('ggo:anchor-block','GG_COORD_POINT_V13');
const defs=new Map(forms.filter(x=>x[0]?.sym==='DEFUN').map(x=>[x[1].sym,x]));
const syntax=[];
function check(x){if(!Array.isArray(x))return;const name=x[0]?.sym;if(name==='QUOTE')return;
 if(name==='IF'&&![3,4].includes(x.length))syntax.push([name,x.length]);
 if(name==='SETQ'&&x.length%2!==1)syntax.push([name,x.length]);
 if(defs.has(name)){const p=defs.get(name)[2]||[],i=p.findIndex(x=>x.sym==='/'),n=i<0?p.length:i;if(x.length-1!==n)syntax.push([name,x.length-1,n]);}
 for(const y of x)check(y);
}
forms.forEach(check);assert.deepEqual(syntax,[],'function arity and special-form shape');
assert.ok(!/vlax-|vla-|vlr-|XMLHTTP|WinHTTP|https?:\/\//i.test(fs.readFileSync(path.join(root,'GG_COORD_MILE_OFFLINE.lsp'),'latin1')),'no COM, reactors, network');

const pair=(key,value)=>({car:key,cdr:value});
const get=(code,d)=>{const p=d?.find(x=>(Array.isArray(x)?x[0]:x.car)===code);return p?Array.isArray(p)?p.slice(1):p.cdr:null;};
const set=(code,value,d)=>{const i=d.findIndex(x=>(Array.isArray(x)?x[0]:x.car)===code);if(i<0)d.push(pair(code,value));else d[i]=pair(code,value);};
const entities=new Map(),next=new Map(),locked=new Set();let calls=0,lastXY=null,queryRows=null;
const b=(n,f)=>runtime.funcs.set(n.toUpperCase(),f);
b('entget',(id,apps)=>{const d=entities.get(id);return d?(apps?d:d.filter(x=>(Array.isArray(x)?x[0]:x.car)!==-3)):null;});
b('entnext',id=>next.get(id)||null);
b('entmod',data=>{const id=get(-1,data);if(!entities.has(id))return null;const old=entities.get(id).filter(x=>(Array.isArray(x)?x[0]:x.car)===-3);entities.set(id,get(-3,data)?data:[...data,...old]);return data;});
b('entupd',()=>true);b('regapp',()=>true);
b('handent',handle=>[...entities].find(([id,data])=>get(5,data)===handle)?.[0]||null);
b('tblsearch',(table,name)=>table==='LAYER'?[pair(70,locked.has(name)?4:0)]:[pair(-2,'definition-circle'),pair(10,[0,0,0])]);
b('vl-string-trim',(chars,text)=>text.trim());
b('ssget',()=>[...entities].filter(([id,d])=>get(0,d)==='INSERT'&&get(-3,d)).map(([id])=>id));
b('sslength',s=>s.length);b('ssname',(s,i)=>s[i]);
const draws=[];b('grdraw',(...a)=>{draws.push(a);return null;});b('trans',p=>p);b('initget',()=>null);b('getkword',()=>null);b('angle',(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0]));
b('getvar',name=>name==='CMDACTIVE'?0:name==='CMDECHO'?1:null);
b('setvar',(name,v)=>v);b('initdia',()=>true);b('command',(...a)=>{runtime.effects.push(a);return null;});
b('ggo:query',xy=>{calls++;lastXY=xy;return queryRows;});
const define=(id,kind,extra=[])=>{const d=[pair(-1,id),pair(0,kind),pair(5,id.toUpperCase()),pair(8,'0')];for(const p of extra)set(p.car,p.cdr,d);entities.set(id,d);};
define('definition-circle','CIRCLE',[pair(8,'GG_ANCHOR'),pair(10,[0,0,0])]);
define('definition-end','ENDBLK');next.set('definition-circle','definition-end');
define('anchor','INSERT',[pair(2,'GG_COORD_POINT_V13'),pair(10,[195321,2506234,0])]);
define('label','INSERT',[pair(2,'GG_COORD_LABEL_V13'),pair(10,[195331,2506244,0]),pair(66,1)]);
const attrs=[['attr-x','X_COORD','X:0'],['attr-y','Y_COORD','Y:0'],['attr-mile','LABEL','394K+999']];
for(const [id,tag,text] of attrs)define(id,'ATTRIB',[pair(2,tag),pair(1,text)]);
define('seqend','SEQEND');next.set('label','attr-x');next.set('attr-x','attr-y');next.set('attr-y','attr-mile');next.set('attr-mile','seqend');
const row=(road,mile)=>[road,mile,2,[195321,2506234],null,2,1];
queryRows=[row(0,394999)];runtime.call('ggo:link-pair',['label','anchor',queryRows[0],[195321,2506234,0]]);
let tests=0;const test=(name,fn)=>{fn();tests++;console.log('PASS',name);};
test('reciprocal persistent point/label link',()=>{assert.equal(runtime.call('ggo:linked-point',['label',runtime.call('ggo:metadata',['label'])]),'anchor');});
test('unchanged save avoids mileage query',()=>{assert.equal(runtime.call('ggo:update-one',['label',null]).sym,'UNCHANGED');assert.equal(calls,0);});
test('moving or rotating frame does not move query point',()=>{set(10,[190000,2510000,0],entities.get('label'));set(50,1.3,entities.get('label'));runtime.call('ggo:update-one',['label',null]);assert.equal(calls,0);});
test('moving circle updates coordinates and mileage',()=>{set(10,[195322,2506244,0],entities.get('anchor'));queryRows=[row(0,395009)];runtime.call('ggo:update-one',['label',null]);assert.deepEqual(lastXY,[195322,2506244,0]);assert.equal(get(1,entities.get('attr-mile')),'395K+009');assert.equal(get(1,entities.get('attr-x')),'X:195322');});
test('all moved instances refresh before original QSAVE',()=>{set(10,[195323,2506244,0],entities.get('anchor'));queryRows=[row(0,395010)];runtime.effects=[];runtime.call('c:GGSAVE');assert.equal(get(1,entities.get('attr-mile')),'395K+010');assert.deepEqual(runtime.effects,[['_.QSAVE']]);});
test('blank mileage stops query but XY still follows point',()=>{set(1,'',entities.get('attr-mile'));set(10,[195324,2506244,0],entities.get('anchor'));const before=calls;runtime.call('ggo:update-one',['label',null]);assert.equal(calls,before);assert.equal(get(1,entities.get('attr-mile')),'');assert.equal(get(1,entities.get('attr-x')),'X:195324');});
test('deleted mileage stops query and is not recreated',()=>{next.set('attr-y','seqend');entities.delete('attr-mile');set(10,[195325,2506244,0],entities.get('anchor'));const before=calls;runtime.call('ggo:update-one',['label',null]);assert.equal(calls,before);assert.ok(!entities.has('attr-mile'));});
define('attr-mile','ATTRIB',[pair(2,'LABEL'),pair(1,'?')]);next.set('attr-y','attr-mile');next.set('attr-mile','seqend');
test('unsupported location replaces old station',()=>{queryRows=null;runtime.call('ggo:update-one',['label',null]);assert.equal(get(1,entities.get('attr-mile')),'[NO MILEAGE]');});
test('a single new road can be selected after moving',()=>{set(10,[195326,2506244,0],entities.get('anchor'));queryRows=[row(14,6000)];runtime.call('ggo:update-one',['label',null]);assert.equal(get(1,entities.get('attr-mile')),'6K+000');assert.equal(runtime.call('ggo:metadata',['label'])[2],14);});
test('ambiguous new junction is never silently assigned',()=>{set(10,[195327,2506244,0],entities.get('anchor'));queryRows=[row(1,1010),row(2,5555)];runtime.call('ggo:update-one',['label',null]);assert.equal(get(1,entities.get('attr-mile')),'[CHOOSE ROAD]');});
test('previous explicit road is retained at a junction',()=>{runtime.call('ggo:write-meta',['label','LABEL','ANCHOR',2,[195326,2506244], '?']);runtime.call('ggo:update-one',['label',null]);assert.equal(get(1,entities.get('attr-mile')),'5K+555');});
test('copying only label cannot silently use original circle',()=>{define('copy','INSERT',[pair(66,1)]);runtime.call('ggo:write-meta',['copy','LABEL','ANCHOR',2,[195327,2506244],'5K+555']);assert.equal(runtime.call('ggo:linked-point',['copy',runtime.call('ggo:metadata',['copy'])]),null);});
test('copied pair with remapped handles is valid',()=>{define('anchor-copy','INSERT',[pair(2,'GG_COORD_POINT_V13'),pair(10,[196000,2506000,0])]);runtime.call('ggo:write-meta',['anchor-copy','POINT','COPY',2,[196000,2506000],'']);runtime.call('ggo:write-meta',['copy','LABEL','ANCHOR-COPY',2,[196000,2506000],'5K+555']);assert.equal(runtime.call('ggo:linked-point',['copy',runtime.call('ggo:metadata',['copy'])]),'anchor-copy');});
entities.delete('copy');entities.delete('anchor-copy');
test('layer lock prevents false successful save',()=>{set(8,'LOCKED',entities.get('attr-mile'));locked.add('LOCKED');set(10,[195328,2506244,0],entities.get('anchor'));queryRows=[row(2,5556)];runtime.effects=[];runtime.call('c:GGSAVE');assert.deepEqual(runtime.effects,[]);assert.equal(get(1,entities.get('attr-mile')),'5K+555');set(8,'0',entities.get('attr-mile'));});
test('database failure does not save stale mileage',()=>{b('ggo:query',()=>{throw Error('data missing');});runtime.effects=[];runtime.call('c:GGSAVE');assert.deepEqual(runtime.effects,[]);});
test('missing circle invalidates label and coordinates',()=>{entities.delete('anchor');runtime.call('ggo:update-one',['label',null]);assert.equal(get(1,entities.get('attr-mile')),'[NO POINT LINK]');assert.equal(get(1,entities.get('attr-x')),'X:?');});
test('circle-centre transform includes rotation and nonuniform/mirrored scale',()=>{define('anchor','INSERT',[pair(2,'GG_COORD_POINT_V13'),pair(10,[195000,2500000,0]),pair(41,-2),pair(42,3),pair(50,Math.PI/2)]);set(10,[5,2,0],entities.get('definition-circle'));const q=runtime.call('ggo:point-of',['anchor']);assert.ok(Math.abs(q[0]-194994)<1e-8);assert.ok(Math.abs(q[1]-2499990)<1e-8);});
const R3=[['_.REDEFINE','QSAVE'],['_.REDEFINE','SAVE'],['_.REDEFINE','SAVEAS']],U3=[['_.UNDEFINE','QSAVE'],['_.UNDEFINE','SAVE'],['_.UNDEFINE','SAVEAS']];
test('load only marks save hooks as wanted; GGOFF restores all original commands',()=>{
 runtime.effects=[];runtime.set('ggo:hooks',null);runtime.set('ggo:hooks-live',null);runtime.call('ggo:install-save');
 assert.deepEqual(runtime.effects,U3,'load issues only UNDEFINE (REDEFINE of a defined command is noisy)');assert.equal(runtime.global.get('GGO:HOOKS'),true);assert.equal(runtime.global.get('GGO:HOOKS-LIVE'),null);
 runtime.call('ggo:install-save');assert.equal(runtime.effects.length,3,'a second load does not repeat');
 runtime.call('c:GGOFF');assert.deepEqual(runtime.effects.slice(3),R3);
 assert.equal(runtime.global.get('GGO:HOOKS'),null);assert.equal(runtime.global.get('GGO:HOOKS-LIVE'),null);
});
test('field bug: the FIRST GGAUTO after load really installs the hooks (no GGOFF needed)',()=>{
 runtime.set('ggo:hooks',null);runtime.set('ggo:hooks-live',null);runtime.call('ggo:install-save');
 runtime.effects=[];runtime.call('c:GGAUTO');
 assert.deepEqual(runtime.effects,[...R3,...U3]);assert.equal(runtime.global.get('GGO:HOOKS-LIVE'),true);
 runtime.effects=[];runtime.call('c:GGAUTO');assert.deepEqual(runtime.effects,[...R3,...U3],'GGAUTO always re-applies');
});
test('the first GG command makes wanted hooks live once',()=>{
 runtime.set('ggo:hooks',true);runtime.set('ggo:hooks-live',null);runtime.effects=[];
 runtime.call('ggo:ensure-hooks');assert.deepEqual(runtime.effects,[...R3,...U3]);
 runtime.call('ggo:ensure-hooks');assert.equal(runtime.effects.length,6);
 runtime.call('c:GGOFF');
});
test('pre-existing custom save command is not replaced',()=>{
 runtime.set('c:QSAVE',true);runtime.effects=[];runtime.call('ggo:install-save');assert.deepEqual(runtime.effects,[]);runtime.set('c:QSAVE',null);
});
test('partial save-wrapper setup failure rolls back to native commands',()=>{
 b('command',(...a)=>{runtime.effects.push(a);if(a[0]==='_.UNDEFINE'&&a[1]==='SAVE')throw Error('simulated setup failure');return null;});
 runtime.set('ggo:hooks',null);runtime.effects=[];runtime.call('c:GGAUTO');
 assert.equal(runtime.global.get('GGO:HOOKS'),null);
 assert.deepEqual(runtime.effects.slice(-3),[['_.REDEFINE','QSAVE'],['_.REDEFINE','SAVE'],['_.REDEFINE','SAVEAS']]);
 b('command',(...a)=>{runtime.effects.push(a);return null;});
});
// progeCAD 2021 was observed to call *error* and then continue the command.
// A query that reported any CAD error must never be written or saved.
const continuingError=()=>{runtime.set('ggo:errors',runtime.global.get('GGO:ERRORS')+1);return [row(0,1)];};
test('query error reported by a continuing CAD is not written or saved',()=>{
 runtime.call('ggo:link-pair',['label','anchor',row(0,394999),[195321,2506234,0]]);
 b('ggo:query',continuingError);set(1,'?',entities.get('attr-mile'));set(10,[195400,2506244,0],entities.get('anchor'));
 assert.equal(runtime.call('ggo:update-one',['label',null]).sym,'FAILED');assert.equal(get(1,entities.get('attr-mile')),'?');
 runtime.effects=[];runtime.call('c:GGSAVE');assert.deepEqual(runtime.effects,[]);
});
test('GG inserts nothing after a query error, and inserts after a clean query',()=>{
 const inserted=[];b('ggo:begin',()=>null);b('ggo:ensure-data',()=>null);b('ggo:import',()=>null);b('ggo:definition',()=>'info');
 b('getpoint',()=>[195321.3,2506234.5,0]);b('trans',p=>p);b('ggo:restore',()=>null);b('ggo:insert',(p,info,r)=>{inserted.push(r);return 'new';});
 b('ggo:query',continuingError);runtime.call('c:GG');assert.equal(inserted.length,0);
 b('ggo:query',()=>[row(0,394999)]);runtime.call('c:GG');assert.equal(inserted.length,1);assert.equal(inserted[0][1],394999);
});
test('X and arrow markers read a POINT on GG_ANCHOR (not only a circle)',()=>{
 define('pt-def','POINT',[pair(8,'GG_ANCHOR'),pair(10,[2,1,0])]);next.set('pt-def','definition-end');
 b('tblsearch',(table,name)=>table==='LAYER'?[pair(70,0)]:[pair(-2,'pt-def'),pair(10,[0,0,0])]);
 const rot=0.7,ins=runtime.call('ggo:origin-rot',[[195000,2500000,0],[0,0,0],[2,1,0],2,rot]);
 define('arrow','INSERT',[pair(2,'GG_COORD_ARROW_V21'),pair(10,ins),pair(41,2),pair(42,2),pair(50,rot)]);
 const q=runtime.call('ggo:point-of',['arrow']);assert.ok(Math.abs(q[0]-195000)<1e-8&&Math.abs(q[1]-2500000)<1e-8);
});
test('GGX and GGARROW insert the chosen marker; arrow rotation follows the picked tail',()=>{
 const inserted=[];b('ggo:insert',(p,info,r,name,rot)=>{inserted.push([name,rot]);return 'new';});b('ggo:query',()=>[row(0,394999)]);
 runtime.call('c:GGX');assert.deepEqual(inserted.pop(),['GG_COORD_X_V21',0]);
 runtime.call('c:GG');assert.deepEqual(inserted.pop(),['GG_COORD_X_V21',0],'GG = GGINSERT, default last marker');
 const picks=[[100,100,0],[100,110,0]];b('getpoint',()=>picks.shift());
 runtime.call('c:GGARROW');const [name,rot]=inserted.pop();assert.equal(name,'GG_COORD_ARROW_V21');
 assert.ok(Math.abs(rot-(Math.PI/2-Math.atan2(1.2,3.6)))<1e-12);
 b('getpoint',()=>[195321.3,2506234.5,0]);runtime.call('c:GG');assert.equal(inserted.pop()[0],'GG_COORD_ARROW_V21','GG default = last marker');
});
test('GGHELP prints help; GGINSERT, GGMILE, GGCHECK, GGLINK and GGSIZE are removed',()=>{
 let text='';b('prompt',x=>{text+=x;return null;});b('textscr',()=>null);runtime.call('c:GGHELP');b('prompt',()=>null);
 for(const c of ['GG ','GGX','GGARROW','GGUPDATE','GGSAVE','GGAUTO','GGOFF','GGDIAG','GGHELP'])assert.ok(text.includes(c),c);
 for(const c of ['C:GGINSERT','C:GGMILE','C:GGCHECK','C:GGLINK','C:GGSIZE'])assert.ok(!runtime.funcs.has(c),c);
});
test('candidates farther than 20 m are not shown',()=>{
 const rows=[[0,1000,0.5],[1,2000,19.99],[2,3000,20],[3,4000,20.01],[4,null,35]];
 assert.deepEqual(runtime.call('ggo:within',[rows,20]).map(r=>r[0]),[0,1,2]);
});
test('labels written under an older rule re-query on the next save',()=>{
 runtime.set('ggo:max-dist',20);b('ggo:query',()=>[row(0,394999)]);
 runtime.call('ggo:link-pair',['label','anchor',row(0,394999),runtime.call('ggo:point-of',['anchor'])]);
 runtime.call('ggo:update-one',['label',null]);
 assert.equal(runtime.call('ggo:update-one',['label',null]).sym,'UNCHANGED');
 const meta=runtime.call('ggo:metadata',['label']);
 runtime.call('ggo:write-meta',['label','LABEL',meta[1],meta[2],[meta[3],meta[4]],meta[6]]);
 // simulate a label saved by 2.3.x: version without the rule suffix
 const d=entities.get('label');const x=d.find(p=>Array.isArray(p)&&p[0]===-3);const g=x[1];const i=g.findIndex(p=>p.car===1000&&String(p.cdr).includes('|max'));g[i]={car:1000,cdr:'test-v2'};
 assert.equal(runtime.call('ggo:update-one',['label',null]).sym,'UPDATED');
});
test('road menu: Enter = last chosen road, 0 = XY only, a pick becomes the new default',()=>{
 const rows=[row(1,1010),row(2,5555)];let answers=[null];b('getint',()=>answers.shift());
 runtime.set('ggo:last-road',2);assert.equal(runtime.call('ggo:choose',[rows])[0],2,'Enter keeps last road');
 answers=[1];assert.equal(runtime.call('ggo:choose',[rows])[0],1);assert.equal(runtime.global.get('GGO:LAST-ROAD'),1);
 answers=[0];assert.equal(runtime.call('ggo:choose',[rows]),null,'0 = XY only');
 runtime.set('ggo:last-road',99);answers=[null];assert.equal(runtime.call('ggo:choose',[rows]),null,'no default when last road is not a candidate');
});
test('GGUPDATE asking for a road centres the view on the point and highlights it',()=>{
 const draws=[];b('redraw',(e,mode)=>{draws.push([e,mode]);return null;});b('trans',p=>p);b('getint',()=>2);
 runtime.effects=[];runtime.set('ggo:last-road',null);
 const r=runtime.call('ggo:select-update-row',[[row(1,1010),row(2,5555)],7,true,['anchor','label'],[195000,2500000,0],'1K+000']);
 assert.equal(r[0],2);assert.deepEqual(runtime.effects[0].slice(0,3),['_.ZOOM','_C',[195000,2500000,0]]);
 assert.deepEqual(draws,[['anchor',3],['label',3],['anchor',4],['label',4]]);
 runtime.effects=[];assert.equal(runtime.call('ggo:select-update-row',[[row(1,1010),row(2,5555)],7,null,['anchor','label'],[0,0,0],'1K+000']),null,'saving never prompts');
 assert.deepEqual(runtime.effects,[]);
});
test('a tile read incompletely (line split or dropped) is refused, never used',()=>{
 const os=require('node:os');const tmp=path.join(os.tmpdir(),'gg-tile-test.ggd');
 const good=['("GGO5" "test-v2" "0,0")','("R" "center" 0 "c" 0)','("Q" (0 0 0) (10 0 10))','("E")','("eof" 5)'];
 fs.writeFileSync(tmp,good.join('\n')+'\n');assert.ok(runtime.call('ggo:read-tile',[tmp]));
 fs.writeFileSync(tmp,good.filter((_,i)=>i!==2).join('\n')+'\n');assert.throws(()=>runtime.call('ggo:read-tile',[tmp]),/行數不符|\\U\+884C|line count/);
 fs.writeFileSync(tmp,[...good.slice(0,2),'("Q" (0 0 0)','(10 0 10))',...good.slice(3)].join('\n')+'\n');assert.throws(()=>runtime.call('ggo:read-tile',[tmp]));
 fs.unlinkSync(tmp);
});
test('hairpin: saving keeps the leg of the same road closest to the previous mileage',()=>{
 assert.equal(runtime.call('ggo:display-mile',['12K+345']),12345);assert.equal(runtime.call('ggo:display-mile',['0K+050']),50);
 assert.equal(runtime.call('ggo:display-mile',['[NO MILEAGE]']),null);assert.equal(runtime.call('ggo:display-mile',['']),null);
 const legs=[row(18,8936.5),row(18,9011.0),row(3,100)];
 assert.equal(runtime.call('ggo:select-update-row',[legs,18,null,[],[0,0,0],'9K+010'])[1],9011.0,'closest to 9010');
 assert.equal(runtime.call('ggo:select-update-row',[legs,18,null,[],[0,0,0],'8K+940'])[1],8936.5,'closest to 8940');
 assert.equal(runtime.call('ggo:select-update-row',[legs,18,null,[],[0,0,0],'[NO MILEAGE]'])[1],8936.5,'unknown previous -> nearest leg');
});
test('road menu marks each candidate with a coloured cross and names the colour',()=>{
 let text='';b('prompt',x=>{text+=x;return null;});b('getint',()=>1);draws.length=0;
 const rows=[[18,8936.5,2,[100,200],null,2,3],[18,9011,9,[110,205],null,2,3]];
 runtime.call('ggo:choose',[rows]);b('prompt',()=>null);
 assert.equal(draws.length,4,'two crosses, two strokes each');assert.deepEqual([...new Set(draws.map(d=>d[2]))],[1,2]);
 assert.ok(/\[(red|\\U\+7D05)\]/.test(text)&&/\[(yellow|\\U\+9EC3)\]/.test(text),text);
 draws.length=0;runtime.call('ggo:show-used',[[0,0,0],rows[1]]);assert.deepEqual(draws[0].slice(2),[1,1],'red dashed line');
});
test('every updated marker shows its centre line and point used; GGSHOW redraws markers in view',()=>{
 const line=[{car:'pieces',cdr:[[[195000,2506200,0],[195100,2506200,100],[195300,2506200,300],[195500,2506200,500]]]}];
 const qrow=[0,394999,3,[195050,2506200],line,2,1];b('ggo:query',()=>[qrow]);b('getvar',name=>name==='CMDACTIVE'?0:name==='CMDECHO'?1:null);
 set(1,'394K+999',entities.get('attr-mile'));runtime.call('ggo:link-pair',['label','anchor',qrow,runtime.call('ggo:point-of',['anchor'])]);
 set(10,[195050,2506203,0],entities.get('anchor'));draws.length=0;
 assert.equal(runtime.call('ggo:update-one',['label',null]).sym,'UPDATED');
 const cyan=draws.filter(d=>d[2]===4),red=draws.filter(d=>d[2]===1);
 assert.equal(cyan.length,2,'segments with an end within 80 m; the 300-500 m segment is not drawn');
 assert.ok(red.some(d=>d[3]===1),'red dashed line to the point used');assert.equal(red.filter(d=>d[3]!==1).length,2,'red cross');
 draws.length=0;let said='';b('prompt',x=>{said+=x;return null;});runtime.call('c:GGSHOW');b('prompt',()=>null);
 assert.ok(draws.some(d=>d[2]===4)&&draws.some(d=>d[2]===1&&d[3]===1),'GGSHOW draws centre line and point');assert.ok(/ 1 /.test(said),said);
 set(1,'',entities.get('attr-mile'));draws.length=0;runtime.call('c:GGSHOW');assert.equal(draws.length,0,'blank LABEL (XY only) shows nothing');
 set(1,'394K+999',entities.get('attr-mile'));
});
test('data folder from another version is refused at load and never used (progeCAD-safe, no exit)',()=>{
 const os=require('node:os');const tmp=path.join(os.tmpdir(),'gg-index-test.ggd');
 fs.writeFileSync(tmp,['("GGO4" "old-version" 1000)','("road" 0 "Tai1")','("cell" "195,2506" (0))','("eof")'].join('\n')+'\n');
 runtime.set('ggo:cells',[['x',1]]);assert.equal(runtime.call('ggo:read-index',[tmp]),null);
 assert.equal(runtime.global.get('GGO:CELLS'),null,'old data not loaded');
 assert.ok(/GGO4 old-version/.test(runtime.global.get('GGO:DATA-ERROR')));
 runtime.eval(defs.get('GGO:ENSURE-DATA')); // earlier tests stubbed it
 assert.throws(()=>runtime.call('ggo:ensure-data'),/GGO4 old-version/);
 fs.writeFileSync(tmp,['("GGO5" "new" 1000)','("tilesize" 500)','("road" 0 "Tai1")','("cell" "195,2506" (0))','("eof")'].join('\n')+'\n');
 assert.equal(runtime.call('ggo:read-index',[tmp]),true);assert.equal(runtime.global.get('GGO:DATA-ERROR'),null);
 fs.unlinkSync(tmp);runtime.set('ggo:version','test-v2');runtime.set('ggo:cells',[['test',1]]);
});
test('save-command changes run with NOMUTT=1 when the CAD has it, then restore it',()=>{
 const sv=[];let mutt=0;b('getvar',n=>n==='NOMUTT'?mutt:n==='CMDECHO'?1:n==='CMDACTIVE'?0:null);b('setvar',(n,v)=>{if(n==='NOMUTT'){mutt=v;sv.push(v);}return v;});
 let during=null;b('command',(...a)=>{runtime.effects.push(a);during=mutt;return null;});
 runtime.set('ggo:hooks',null);runtime.call('c:GGAUTO');assert.equal(during,1,'quiet while commands run');assert.equal(mutt,0,'restored');
 runtime.call('c:GGOFF');assert.deepEqual(sv,[1,0,1,0]);
 b('getvar',name=>name==='CMDACTIVE'?0:name==='CMDECHO'?1:null);b('setvar',(n,v)=>v);b('command',(...a)=>{runtime.effects.push(a);return null;});
});
test('block template: previous choice, else GG_COORD_MILE_V4.dwg in the package folder, else ask',()=>{
 const os=require('node:os');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ggtpl-'))+'/';const own=dir+'mine.dwg';
 let env=null;b('getenv',()=>env);runtime.set('ggo:root',dir);
 assert.equal(runtime.call('ggo:template-file',[]),null,'nothing found -> ask');
 fs.writeFileSync(dir+'GG_COORD_MILE_V4.dwg','x');assert.equal(runtime.call('ggo:template-file',[]),dir+'GG_COORD_MILE_V4.dwg');
 fs.writeFileSync(own,'x');env=own;assert.equal(runtime.call('ggo:template-file',[]),own,'a previously chosen template wins');
 env=dir+'gone.dwg';assert.equal(runtime.call('ggo:template-file',[]),dir+'GG_COORD_MILE_V4.dwg','stale choice falls back');
 fs.rmSync(dir,{recursive:true});b('getenv',()=>null);
});
const report={tests,arityChecked:true,forbiddenAPIChecked:true,nativeCADExecuted:false,limitations:'Native menu macros, DWG persistence and ProgeCAD 2021 execution still require host verification.'};
fs.writeFileSync(path.join(root,'source/cad-test-report.json'),JSON.stringify(report,null,2));console.log(report);
