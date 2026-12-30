import fs from 'node:fs';
import path from 'node:path';
import {tm} from '../../../engine/engine.mjs';
import {FORMAT,expr,recordLines} from './ggo3-format.mjs';

// Build once on the maintainer's computer. No Node/Python is used by CAD.
const root=path.resolve(import.meta.dirname,'..');
import {model,manifest,fingerprint} from './web-model.mjs';
const dest=path.join(root,'source/roads');
fs.mkdirSync(dest,{recursive:true});
for(const name of fs.readdirSync(dest))if(/^r\d+\.ggd$/.test(name))fs.unlinkSync(path.join(dest,name));
const version='web-'+fingerprint+'-g3';
// Drawing XDATA stores numeric road IDs. Never compact them when a road retires.
const roads=manifest.roads.map(r=>r.name);
const ids=new Map(manifest.roads.map(r=>[r.name,Number(r.id.slice(1))]));
if(new Set(ids.values()).size!==roads.length||[...ids.values()].some(v=>!Number.isInteger(v)))throw Error('Invalid road IDs');
function rid(name){if(!ids.has(name))throw Error('Unknown road: '+name);return ids.get(name);}
const alias=r=>r.replace(/^台/,'Tai').replace(/^縣/,'County').replace(/^屏/,'Ping').replace(/^高/,'Gao').replace(/臨/g,'Temp').replace(/[甲乙丙丁戊己庚辛壬癸]/g,c=>'ABCDEFGHIJ'['甲乙丙丁戊己庚辛壬癸'.indexOf(c)]);
const xy=p=>p.slice(0,2);
const round=v=>Number(v.toFixed(9));
const vertices=points=>{let s=0;return points.map((p,i)=>{if(i)s+=Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1]);return [...xy(p),s].map(round);});};
const bbox=points=>[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];
const isCounty=l=>['county50','county-gap-estimate'].includes(l.sourceKind);
// GGO3 records: (record type order id road), then field/flag/item rows; see ggo3-format.mjs.
function record(type,order,l,extra={},groups={}){
 const pts=l.xy||(l.ll||[]).map(p=>tm(...p)),v=vertices(pts);
 return {type,order,id:l.id||'',road:rid(l.road),bbox:pts.length?bbox(pts):null,length:l.length??v.at(-1)?.[2]??0,extra,groups:{...groups,...(v.length?{xy:v}:{})}};
}
const records=[];
for(const [i,l] of (model.centerlines||[]).entries())records.push(record('center',i,l,{start:!!l.extrapolateStart,end:!!l.extrapolateEnd}, {anchors:l.anchors.map(a=>[a.s,a.marker.m]),axis:l.axisSources||[]}));
for(const [i,l] of (model.lines||[]).entries())if(isCounty(l))records.push(record('county',i,l,{}, {anchors:l.anchors.map(a=>[a.s,a.marker.m])}));
for(const [i,r] of (model.centerlineRamps||[]).entries()){
 const allowed=(model.centerlines||[]).filter(l=>l.road===r.road&&(!r.centerlineId||l.id===r.centerlineId)&&(!r.allowedLineIds||r.allowedLineIds.includes(l.id))).map(l=>l.id);
 records.push(record('ramp',i,r,{from:r.fromM,to:r.toM},{allowed}));
 const rb=bbox(r.xy);
 for(const [j,p] of (r.carriageways||[]).entries()){
  const pb=bbox(p);
  if(pb[2]<rb[0]-121||pb[0]>rb[2]+121||pb[3]<rb[1]-121||pb[1]>rb[3]+121)continue;
  records.push(record('lane',i*10000+j,{road:r.road,xy:p},{ramp:i}));
 }
}
for(const [i,l] of (model.mapLines||[]).entries())if(l.road)records.push(record('reference',i,l,{province:l.kind==='省道',axis:l.axisId||''}));
for(const [i,l] of (model.centerlineCorridors||[]).entries())records.push(record('corridor',i,l,{}, {axis:l.axisIds||[]}));
for(const [i,l] of (model.endpointExtensions||[]).entries())records.push(record('extension',i,l,{from:l.marker.m,sign:l.sign,source:l.sourceLength,origin:l.marker.xy}));
for(const [i,b] of (model.countyBoundaries||[]).entries())records.push(record('boundary',i,{road:b.road,xy:[b.xy]}, {inside:b.inside,guard:b.gap?.guard||false,gap:b.gap?.xy||null}));
for(const [i,p] of (model.localIsolatedMarkers||[]).entries())records.push(record('isolated',i,{road:p.road,xy:[p.xy]},{mile:p.m}));
// A smaller per-road data format, with an independent 1 km road lookup index.
let total=0,maxRoad=0,maxLine=0;
for(const road of ids.values()){
 const rows=[expr([FORMAT,version,road])];
 for(const r of records.filter(r=>r.road===road)){
  rows.push(...recordLines(r));
 }
 rows.push(expr(['eof']));
 const data=rows.join('\n')+'\n';maxLine=Math.max(maxLine,...rows.map(r=>r.length));
 fs.writeFileSync(path.join(dest,`r${String(road).padStart(3,'0')}.ggd`),data);total+=Buffer.byteLength(data);maxRoad=Math.max(maxRoad,Buffer.byteLength(data));
}
const cells=new Map();
// Build conservatively from all position-relevant complete geometries, not centroids.
for(const r of records){
 if(r.road<0||!r.bbox||r.type==='lane')continue;
 const pts=r.groups.xy,margin=61;
 for(let i=0;i<pts.length;i++){
  const b=bbox([pts[i],pts[Math.min(i+1,pts.length-1)]]);
  for(let x=Math.floor((b[0]-margin)/1000);x<=Math.floor((b[2]+margin)/1000);x++)for(let y=Math.floor((b[1]-margin)/1000);y<=Math.floor((b[3]+margin)/1000);y++){
   const key=`${x},${y}`;if(!cells.has(key))cells.set(key,new Set());cells.get(key).add(r.road);
  }
 }
}
const index=[expr([FORMAT,version,1000]),...roads.map((name,i)=>expr(['road',rid(name),alias(name)])),...Array.from(cells,([key,ids])=>expr(['cell',key,[...ids].sort((a,b)=>a-b)])),expr(['eof'])].join('\n')+'\n';
if(/[^\x00-\x7f]/.test(index))throw Error('Non-ASCII index');
fs.writeFileSync(path.join(dest,'index.ggd'),index);
fs.writeFileSync(path.join(root,'source/data-report.json'),JSON.stringify({version,roads:roads.length,records:records.length,cells:cells.size,totalBytes:total+Buffer.byteLength(index),largestRoadBytes:maxRoad,maxLineBytes:maxLine,fingerprint},null,2));
console.log({version,roads:roads.length,records:records.length,cells:cells.size,totalBytes:total,maxRoad,maxLine});
