// Build GGO5 500 m tiles from the full GGO3 road files in source/roads/.
// A tile keeps, for every record, only the polyline pieces whose segments come
// within MARGIN of the cell, plus the small whole-record data the engine needs
// (bbox, length, flags, fields, anchors/axis/allowed, first/last two vertices).
// Every engine distance rule is <= 60.25 m, so results equal the full-road query.
// CAD then reads one small tile per new cell instead of whole road files.
// Usage (inside the package): node source/build-tiles.mjs
import fs from 'node:fs';import path from 'node:path';
import {parse} from './lisp-test-runtime.mjs';
import {expr} from './ggo3-format.mjs';
const root=path.resolve(import.meta.dirname,'..'),src=path.join(root,'source/roads'),dest=path.join(root,'data');
const MARGIN=61,CELL=Number(process.env.GG_CELL||500);
if(1000%CELL)throw Error('GG_CELL must divide 1000');
const toJS=x=>x===null?null:Array.isArray(x)?x.map(toJS):x;
const idx=fs.readFileSync(path.join(src,'index.ggd'),'ascii').trim().split('\n').map(l=>toJS(parse(l)[0]));
if(idx[0][0]!=='GGO3')throw Error('source/roads must be GGO3');
const version=idx[0][1]+'-t7c'+(process.env.GG_CELL||500);
// Tiles: every CELL-sized sub-cell of an indexed 1 km cell (index stays 1 km).
const cells=[];for(const c of idx.filter(r=>r[0]==='cell').map(r=>r[1])){const [X,Y]=c.split(',').map(Number),k=1000/CELL;
 for(let i=0;i<k;i++)for(let j=0;j<k;j++)cells.push(`${X*k+i},${Y*k+j}`);}
// load all records
const records=[];
for(const f of fs.readdirSync(src).filter(f=>/^r\d{3}\.ggd$/.test(f)).sort()){
 let r=null;
 for(const line of fs.readFileSync(path.join(src,f),'ascii').trim().split('\n').slice(1)){
  const row=toJS(parse(line)[0]);
  if(row[0]==='record')r={head:row,fields:[],items:{},xy:[]};
  else if(row[0]==='field'||row[0]==='flag')r.fields.push(row);
  else if(row[0]==='item'){if(row[1]==='xy')r.xy.push(row[2]);else (r.items[row[1]]??=[]).push(row[2]);}
  else if(row[0]==='end')records.push(r);
 }
}
// Anchors (station, mileage) are cropped to the stations this tile can return:
// [smin, smax] of its kept vertices, plus 2 anchors beyond each side, so the
// interpolating pair is unchanged. A list keeps its true first/last anchor when
// the window reaches it (end extrapolation needs them). Centre lines used by a
// ramp keep all anchors (ggo:station returns the FIRST matching pair).
const rampAllowed=new Set();
const segBox=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])];
const hit=(box,cx,cy)=>box[2]>=cx*CELL-MARGIN&&box[0]<=cx*CELL+CELL+MARGIN&&box[3]>=cy*CELL-MARGIN&&box[1]<=cy*CELL+CELL+MARGIN;
// pre-index segments per cell
for(const r of records)if(r.head[1]==='ramp')for(const id of r.items.allowed||[])rampAllowed.add(id);
function cropAnchors(r,segs){
 const a=r.items.anchors;if(!a||!segs.length||(r.head[1]==='center'&&rampAllowed.has(r.head[3])))return a;
 let smin=Infinity,smax=-Infinity;for(const i of segs){smin=Math.min(smin,r.xy[i][2]);smax=Math.max(smax,r.xy[i+1][2]);}
 let lo=0;while(lo+1<a.length&&a[lo+1][0]<=smin-1)lo++;lo=Math.max(0,lo-1);
 let hi=a.length-1;while(hi-1>=0&&a[hi-1][0]>=smax+1)hi--;hi=Math.min(a.length-1,hi+1);
 return a.slice(lo,hi+1);
}
const perCell=new Map(cells.map(c=>[c,new Map()]));
const add=(key,ri,si)=>{const m=perCell.get(key);if(!m)return;if(!m.has(ri))m.set(ri,new Set());if(si!=null)m.get(ri).add(si);};
records.forEach((r,ri)=>{
 if(r.xy.length===1){const p=r.xy[0];for(let x=Math.floor((p[0]-MARGIN)/CELL);x<=Math.floor((p[0]+MARGIN)/CELL);x++)for(let y=Math.floor((p[1]-MARGIN)/CELL);y<=Math.floor((p[1]+MARGIN)/CELL);y++)if(hit([p[0],p[1],p[0],p[1]],x,y))add(`${x},${y}`,ri,null);return;}
 for(let i=0;i+1<r.xy.length;i++){const b=segBox(r.xy[i],r.xy[i+1]);
  for(let x=Math.floor((b[0]-MARGIN)/CELL);x<=Math.floor((b[2]+MARGIN)/CELL);x++)for(let y=Math.floor((b[1]-MARGIN)/CELL);y<=Math.floor((b[3]+MARGIN)/CELL);y++)if(hit(b,x,y))add(`${x},${y}`,ri,i);}
});
for(const f of fs.readdirSync(dest).filter(f=>/^t.*\.ggd$/.test(f)))fs.unlinkSync(path.join(dest,f));
let total=0,maxTile=0,maxLines=0,maxLine=0,lines=0,files=0;
const tileName=c=>'t'+c.replace(',','_')+'.ggd';
// GGO5 packed rows (read speed): one READ builds several values natively, so the
// LISP reader runs a few interpreted steps per LINE instead of per vertex.
//   ("R" type order id road)          record start
//   ("F" key value key value ...)     fields (bbox, length, head, tail, ...)
//   ("G" key key ...)                 flags (value T)
//   ("A" (s m) ...) ("X" axis ...) ("L" id ...)   anchors / axis / allowed lists
//   ("Q" (x y s) ...) ("P" (x y s) ...)  Q starts a polyline piece, P continues it
//   ("V" (x y s))                     single-vertex record (boundary, isolated)
//   ("E")                             record end
// Lines are kept <= LINE characters: 120 is the longest line length already
// proven on the user's progeCAD 2021 (2.1.0-2.5.0 data). Nothing longer is written.
// The last row ("eof" N) carries the file's line count; the reader verifies it,
// so a CAD that splits or drops long lines fails loudly instead of misreading.
const LINE=120;
function pack(tag,items,firstTag=tag){const out=[];let cur=null,t=firstTag;
 for(const it of items){const e=' '+expr(it);
  if(cur&&cur.length+e.length+1>LINE){out.push(cur+')');cur=null;t=tag;}
  cur=(cur??'("'+t+'"')+e;}
 if(cur)out.push(cur+')');return out;}
for(const [cell,m] of perCell){
 if(!m.size)continue; // empty sub-cell: no file; the engine treats a missing tile as no roads
 const rows=[expr(['GGO5',version,cell])];
 // Same order the full-road reader produced: by record order within each type.
 for(const ri of [...m.keys()].sort((a,b)=>records[a].head[2]-records[b].head[2]||a-b)){
  const r=records[ri],segs=[...m.get(ri)].sort((a,b)=>a-b),n=r.xy.length;
  rows.push(expr(['R',...r.head.slice(1)]));
  const fields=[],flags=[];
  for(const f of r.fields){if(f[0]==='flag')flags.push(f[1]);else fields.push(f[1],f[2]);}
  if(n>1)fields.push('head',[r.xy[0],r.xy[1]],'tail',[r.xy[n-1],r.xy[n-2]]);
  // key/value pairs must stay on one line together
  const fv=[];for(let i=0;i<fields.length;i+=2)fv.push([fields[i],fields[i+1]]);
  {let cur=null;for(const [k,v] of fv){const e=' '+expr(k)+' '+expr(v);if(cur&&cur.length+e.length+1>LINE){rows.push(cur+')');cur=null;}cur=(cur??'("F"')+e;}if(cur)rows.push(cur+')');}
  if(flags.length)rows.push(...pack('G',flags));
  const tags={anchors:'A',axis:'X',allowed:'L'};
  for(const [k,vs0] of Object.entries(r.items)){const vs=k==='anchors'?cropAnchors(r,segs):vs0;if(!tags[k])throw Error('item '+k);if(vs.length)rows.push(...pack(tags[k],vs));}
  if(n===1)rows.push(expr(['V',r.xy[0]]));
  else{
   let piece=[],prev=-2;const flush=()=>{if(piece.length)rows.push(...pack('P',piece,'Q'));piece=[];};
   for(const i of segs){if(i!==prev+1){flush();piece.push(r.xy[i]);}piece.push(r.xy[i+1]);prev=i;}
   flush();
  }
  rows.push(expr(['E']));
 }
 rows.push(expr(['eof',rows.length+1]));
 for(const r of rows)if(r.length>LINE)throw Error('Line longer than '+LINE+': '+r.slice(0,60));
 const text=rows.join('\n')+'\n';fs.writeFileSync(path.join(dest,tileName(cell)),text);
 total+=text.length;maxTile=Math.max(maxTile,text.length);maxLines=Math.max(maxLines,rows.length);maxLine=Math.max(maxLine,...rows.map(r=>r.length));
 lines+=rows.length;files++;
}
const index=[expr(['GGO5',version,1000]),expr(['tilesize',CELL]),...idx.slice(1,-1).map(r=>expr(r)),expr(['eof'])];
fs.writeFileSync(path.join(dest,'index.ggd'),index.join('\n')+'\n');
console.log({CELL,version,tiles:files,avgLines:Math.round(lines/files),totalBytes:total,maxTileBytes:maxTile,maxTileLines:maxLines,maxLine});
