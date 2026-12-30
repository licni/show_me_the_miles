// Reassemble the ordered geometry arrays used by the browser from its published shards.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>fs.readFileSync(new URL('../../../'+p, import.meta.url));
const raw=read('data/manifest.json');
export const fingerprint=createHash('sha256').update(raw).digest('hex').slice(0,12);
export const manifest=JSON.parse(raw);
if(manifest.schema!==2)throw Error('Unsupported data schema');
function unpack(d){
 if(d.parts)return JSON.parse(d.parts.map(p=>unpack(p).fragment).join(''));
 const bytes=read(d.json);
 if(!d.json.includes('.'+createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.json'))throw Error('Bad hash: '+d.json);
 return JSON.parse(bytes);
}
export const model={byRoad:{},roadCoverage:{},provinceAxes:manifest.provinceAxes,...manifest.meta};
const groups=new Map();
for(const road of manifest.roads){
 const index=unpack(road.bundle||road.index);
 Object.assign(model.byRoad,index.byRoad);
 Object.assign(model.roadCoverage,index.roadCoverage);
 for(const file of road.bundle?[index]:Object.values(index.files).map(unpack)){
  for(const [key,entries] of Object.entries(file.arrays)){
   if(!groups.has(key))groups.set(key,new Map());
   const group=groups.get(key);
   for(const [i,record] of entries)group.set(i,record);
  }
 }
}
for(const [key,records] of groups)model[key]=[...records].sort(([a],[b])=>a-b).map(([,r])=>r);
