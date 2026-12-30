// GGO3 text conventions shared by build-data.mjs and convert-ggo3.mjs.
// The CAD reader parses one short line at a time with READ. progeCAD 2021
// reported READ-path errors on GGO2 (2.0.1), so GGO3 keeps every line short
// and avoids reader edge cases: no T/nil tokens, no empty strings, and no
// real number with more than 15 significant digits.
export const FORMAT='GGO3';
export const EMPTY='~'; // replaces "" consistently in ids and axis names
export function real(v){
 if(Number.isInteger(v))return String(v);
 const n=Number(v.toPrecision(15));if(Number.isInteger(n))return n.toFixed(1);
 const digits=Math.min(20,Math.max(1,15-(Math.floor(Math.log10(Math.abs(n)))+1)));
 let s=n.toFixed(digits).replace(/0+$/,'');if(s.endsWith('.'))s+='0';return s;
}
export const expr=v=>Array.isArray(v)?'('+v.map(expr).join(' ')+')':typeof v==='string'?JSON.stringify(v===''?EMPTY:v):typeof v==='number'?real(v):(()=>{throw Error('GGO3 value must be list, string or number: '+v)})();
// One record -> lines. Flags true -> ("flag" key); false/null fields omitted.
export function recordLines(r){
 const rows=[expr(['record',r.type,r.order,r.id,r.road])];
 if(r.bbox)rows.push(expr(['field','bbox',r.bbox]));
 rows.push(expr(['field','length',r.length]));
 for(const [key,value] of Object.entries(r.extra)){
  if(value===true)rows.push(expr(['flag',key]));
  else if(value!==false&&value!==null&&value!==undefined)rows.push(expr(['field',key,value]));
 }
 for(const [key,values] of Object.entries(r.groups))for(const item of values)rows.push(expr(['item',key,item]));
 rows.push(expr(['end']));
 return rows;
}
