import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {Runtime,parse} from './lisp-test-runtime.mjs';
import {positionCandidates} from '../../../engine/candidates.mjs';
import {at} from '../../../engine/engine.mjs';
const root=path.resolve(import.meta.dirname,'..');
const lisp=new Runtime();
for(const form of parse(fs.readFileSync(path.join(root,'GG_COORD_MILE_OFFLINE.lsp'),'latin1')))
 if(form?.[0]?.sym==='DEFUN')lisp.eval(form);
if(process.env.GG_TEST_TRACE){const call=lisp.call.bind(lisp);lisp.call=(f,args,env)=>{const name=typeof f==='string'?f:f?.sym;if(['GGO:READ-ROAD','GGO:QUERY-MODEL','GGO:CENTERS'].includes(name))console.log('ENTER',name,name==='GGO:READ-ROAD'?args[0]:'');const value=call(f,args,env);if(['GGO:READ-ROAD','GGO:QUERY-MODEL','GGO:CENTERS'].includes(name))console.log('EXIT',name);return value;};}
const idx=fs.readFileSync(path.join(root,'data/index.ggd'),'ascii').trim().split('\n').map(s=>parse(s)[0]);
lisp.set('ggo:root',root+'/');lisp.set('ggo:cells',idx.filter(r=>r[0]==='cell').map(r=>[r[1],...r[2]]));
lisp.set('ggo:version',idx[0][1]);
import {model,manifest,fingerprint} from './web-model.mjs';
const names=Object.fromEntries(manifest.roads.map(r=>[Number(r.id.slice(1)),r.name]));
lisp.set('ggo:tile-size',idx[1][1]);
lisp.set('ggo:errors',0);
assert.equal(idx[0][1],'web-'+fingerprint+'-g3-t7c500');
const points=[];
for(const [name,miles] of Object.entries({'屏45':[0,630,1736,4830,8710,11830,11950,12000,14270,16927],'屏63':[3435,4959,5717,8752],'縣185甲':[12620,13885,19969],'縣199':[32005,33390,37782]})){
 for(const m of miles){
  const q=model.byRoad[name].find(p=>p.m===m).xy;
  const hits=lisp.call('ggo:query',[q])||[];
  assert.ok(hits.some(r=>names[r[0]]===name&&Number.isFinite(r[1])&&Math.abs(r[1]-m)<0.01),name+' '+m+' '+JSON.stringify(hits).slice(0,160));
  points.push(q);
 }
}
points.push(
 [195321.3164,2506234.534],[195805.7690,2506117.896],[197014.0365,2505834.672],
 [196402.7684,2507954.517],[196415.4649,2507704.848],[194670,2484979],
 [194649.5178,2484919.3488],[213627.358,2531024.669],[212863.3194,2512120.146],
 [211045.5334,2499152.273],[195765.1946,2487558.2812],[194161.3599,2487025.0352],
 [208045.6939,2476689.1319],[193393.4477,2485356.1863],[193394.0038,2485357.2821],
 [195751.8579,2487533.0814],[212984.0458,2511673.4680],[197553.8007,2507851.9357],
 [195183.575,2506266.517],[195189.191,2506303.513]
);
for(const ms of Object.values(model.byRoad))points.push(ms[Math.floor(ms.length/2)].xy);
for(const r of model.centerlineRamps||[])for(const f of [.1,.5,.9])points.push(at(r,r.length*f));
for(const r of model.centerlineCorridors||[])points.push(at(r,r.length*.5));
for(const r of model.endpointExtensions||[])points.push(at(r,r.length*.5));
for(const r of model.localIsolatedMarkers||[])points.push(r.xy,[r.xy[0]+.001,r.xy[1]]);
for(const b of model.countyBoundaries||[]){const delta=b.xy.map((v,i)=>v-b.inside[i]),n=Math.hypot(...delta);if(n)points.push(b.xy.map((v,i)=>v+delta[i]/n*5));}
// Test lateral acceptance boundaries and real kilometre-cell crossings.
let sampled=0,crossings=0;
for(const l of [...model.centerlines,...model.lines.filter(l=>['county50','county-gap-estimate'].includes(l.sourceKind))]){
 for(let i=1;i<l.xy.length;i++){
  const a=l.xy[i-1],b=l.xy[i],dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy);if(n<1)continue;
  if(sampled<100&&i===Math.floor(l.xy.length/2)){
   const q=[(a[0]+b[0])/2,(a[1]+b[1])/2];for(const d of [-60.1,-59.9,0,59.9,60.1])points.push([q[0]-dy/n*d,q[1]+dx/n*d]);sampled++;
  }
  if(crossings<30)for(let axis=0;axis<2;axis++){
   const edge=(Math.floor(Math.min(a[axis],b[axis])/1000)+1)*1000;
   if(edge>Math.max(a[axis],b[axis])||Math.abs(b[axis]-a[axis])<1e-9)continue;
   const t=(edge-a[axis])/(b[axis]-a[axis]),q=[a[0]+dx*t,a[1]+dy*t];
   for(const d of [-59.9,0,59.9])points.push([q[0]-dy/n*d,q[1]+dx/n*d]);crossings++;break;
  }
 }
 if(sampled===100&&crossings>=30)break;
}
const limit=Number(process.env.GG_TEST_LIMIT)||points.length;
let done=0,maxM=0,maxD=0;
for(const q of points.slice(0,limit)){
 const exp=positionCandidates(model,q).filter(r=>r.d<=20),all=lisp.call('ggo:query',[q])||[];
 // The CAD menu additionally offers other legs of the same road on hairpins.
 const got=all.filter((r,i)=>all.findIndex(x=>x[0]===r[0])===i);
 try{
  assert.equal(got.length,exp.length,'candidate count');
  for(let i=0;i<exp.length;i++){
   assert.equal(names[got[i][0]],exp[i].line.road,'road/order');
   assert.equal(typeof got[i][1]==='number',Number.isFinite(exp[i].m),'null mileage');
   if(Number.isFinite(exp[i].m)){const error=Math.abs(got[i][1]-exp[i].m);maxM=Math.max(maxM,error);assert.ok(error<.00001,'station error '+error);assert.equal(Math.round(got[i][1]),Math.round(exp[i].m),'displayed mileage');}
   const error=Math.abs(got[i][2]-exp[i].d);maxD=Math.max(maxD,error);assert.ok(error<.00001,'distance error '+error);
  }
 }catch(e){console.error('FAIL',q,{expected:exp.map(r=>[r.line.road,r.m,r.d]),actual:got.map(r=>[names[r[0]],r[1],r[2]])});throw e;}
 done++;if(done%25===0)console.log('PASS',done,'/',limit);
}
const report={tests:done,totalAvailable:points.length,maxMileageErrorMetres:maxM,maxDistanceErrorMetres:maxD,nativeCADExecuted:false};
fs.writeFileSync(path.join(root,'source/engine-test-report.json'),JSON.stringify(report,null,2));console.log(report);
