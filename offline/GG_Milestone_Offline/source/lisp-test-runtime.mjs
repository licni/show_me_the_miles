// Test-only evaluator for this package's plain AutoLISP subset.
// Runs the shipped LSP forms. It is not a CAD host or a Windows simulator.
import fs from 'node:fs';
const symbols=new Map();
export const sym=name=>{name=name.toUpperCase();if(!symbols.has(name))symbols.set(name,{sym:name});return symbols.get(name);};
export function parse(source){
 let i=0;const len=source.length;
 const ws=()=>{while(i<len){if(/\s/.test(source[i])){i++;continue;}if(source[i]===';'){while(i<len&&source[i]!=='\n')i++;continue;}break;}};
 function item(){ws();const ch=source[i++];
  if(ch==='('){const xs=[];while(true){ws();if(i>=len)throw Error('Unclosed list');if(source[i]===')'){i++;return xs.length?xs:null;}if(source[i]==='.'&&/\s/.test(source[i+1])){i++;const tail=item();ws();if(source[i++]!==')')throw Error('Bad dotted pair');return {car:xs[0],cdr:tail};}xs.push(item());}}
  if(ch===')')throw Error('Unexpected ) at '+i);
  if(ch==="'")return [sym('quote'),item()];
  if(ch==='"'){let s='';while(i<len){const c=source[i++];if(c==='"')return s;if(c==='\\'){const e=source[i++];s+=({n:'\n',r:'\r',t:'\t',e:'\x1b'}[e]??e);}else s+=c;}throw Error('Unclosed string');}
  let t=ch;while(i<len&&!/[\s();']/.test(source[i]))t+=source[i++];
  if(/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(t))return Number(t);
  if(t.toUpperCase()==='NIL')return null;if(t.toUpperCase()==='T')return true;return sym(t);
 }
 const forms=[];while(true){ws();if(i>=len)break;forms.push(item());}return forms;
}
const truth=x=>x!==null&&x!==undefined&&x!==false;
const list=x=>{if(x==null)return [];if(!Array.isArray(x))throw Error('bad argument type: expected list');return x;};
const cons=(a,b)=>Array.isArray(b)||b==null?[a,...list(b)]:{car:a,cdr:b};
const notList=x=>{if(typeof x!=='object')throw Error('bad argument type: car/cdr of atom');};
const car=x=>x==null?null:Array.isArray(x)?x[0]??null:(notList(x),x.car);
const cdr=x=>x==null?null:Array.isArray(x)?(x.length>1?x.slice(1):null):(notList(x),x.cdr);
const equal=(a,b)=>{if(a===b)return true;if(a==null||b==null||typeof a!==typeof b)return false;if(Array.isArray(a))return Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>equal(x,b[i]));if(a.sym||b.sym)return a.sym===b.sym;if(typeof a==='object')return equal(a.car,b.car)&&equal(a.cdr,b.cdr);return false;};
class Env{constructor(parent=null){this.parent=parent;this.vals=new Map();}get(k){return this.vals.has(k)?this.vals.get(k):this.parent?this.parent.get(k):null;}set(k,v){let e=this;while(e.parent&&!e.vals.has(k))e=e.parent;e.vals.set(k,v);return v;}}
export class Runtime{
 constructor(){this.global=new Env();this.funcs=new Map();this.calls=0;this.effects=[];this.install();}
 install(){const b=(name,fn)=>this.funcs.set(name.toUpperCase(),fn);
  for(const [n,f] of Object.entries({'+':(...x)=>x.reduce((a,b)=>a+b,0),'-':(a,...x)=>x.length?x.reduce((v,n)=>v-n,a):-a,'*':(...x)=>x.reduce((a,b)=>a*b,1),'/':(a,...x)=>x.reduce((v,n)=>v/n,a),min:Math.min,max:Math.max,abs:Math.abs,sqrt:Math.sqrt,expt:Math.pow,sin:Math.sin,cos:Math.cos,atan:Math.atan,fix:Math.trunc,float:x=>x,'1+':x=>x+1,'1-':x=>x-1,rem:(a,b)=>a%b,'=':(...x)=>x.every(v=>equal(v,x[0])),'/=':(a,b)=>!equal(a,b),'<':(a,b)=>a<b,'>':(a,b)=>a>b,'<=':(a,b)=>a<=b,'>=':(a,b)=>a>=b,not:x=>!truth(x),null:x=>!truth(x),numberp:x=>typeof x==='number',listp:x=>x===null||Array.isArray(x),atom:x=>!Array.isArray(x),car,cdr,cons,list:(...x)=>x.length?x:null,length:x=>list(x).length,reverse:x=>x?[...list(x)].reverse():null,last:x=>list(x).at(-1)??null,nth:(i,x)=>list(x)[i]??null,append:(...x)=>{const y=x.flatMap(list);return y.length?y:null;},assoc:(k,x)=>list(x).find(v=>equal(car(v),k))??null,member:(k,x)=>{const i=list(x).findIndex(v=>equal(v,k));return i<0?null:x.slice(i);},subst:(a,b,x)=>x?.map(v=>equal(v,b)?a:v)??null,equal,eq:(a,b)=>a===b,'vl-remove':(v,x)=>x?.filter(a=>!equal(a,v))??null,itoa:x=>String(Math.trunc(x)),atoi:x=>parseInt(x)||0,atof:x=>parseFloat(x)||0,strlen:x=>x.length,strcat:(...x)=>x.join(''),strcase:(s,lower)=>lower?s.toLowerCase():s.toUpperCase(),substr:(s,start,n)=>s.slice(start-1,n===undefined?undefined:start-1+n),type:x=>x==null?null:typeof x==='number'?sym(Number.isInteger(x)?'INT':'REAL'):typeof x==='string'?sym('STR'):Array.isArray(x)?sym('LIST'):x.sym?sym('SYM'):sym('FILE'),read:x=>parse(x)[0],logand:(...x)=>x.reduce((a,b)=>a&b),rtos:(x,mode,precision)=>x.toFixed(precision),getenv:()=>null,setenv:()=>null,findfile:x=>fs.existsSync(x)?x:null,open:(x,mode)=>{if(mode!=='r')throw Error('test prohibits writes');if(!fs.existsSync(x))return null;return {lines:fs.readFileSync(x,'ascii').split(/\r?\n/),i:0};},'read-line':f=>f.i<f.lines.length-1?f.lines[f.i++]:null,close:()=>null,exit:()=>{throw Error(this.global.get('GGO:LAST-ERROR')||'Lisp exit');},princ:()=>null,prompt:()=>null,'vl-catch-all-error-p':x=>x instanceof Error,'vl-catch-all-error-message':x=>x.message}))b(n,f);
  for(const s of ['cadr','caddr','cadddr','caar','cdar','cadar','cddr','cdddr'])b(s,x=>{for(const c of s.slice(1,-1).split('').reverse())x=c==='a'?car(x):cdr(x);return x;});
  b('ggo:fail',msg=>{throw Error(msg);});
 }
 eval(x,env=this.global){
  if(x==null)return null;if(x===true||typeof x==='number'||typeof x==='string')return x;if(x.sym)return env.get(x.sym);if(!Array.isArray(x))throw Error('Cannot eval pair');
  const name=x[0]?.sym;
  switch(name){
   case 'QUOTE':case 'FUNCTION':return x[1];
   case 'DEFUN':{const fn={params:list(x[2]),body:x.slice(3)};this.funcs.set(x[1].sym,fn);return x[1];}
   case 'SETQ':{let v=null;for(let i=1;i<x.length;i+=2)v=env.set(x[i].sym,this.eval(x[i+1],env));return v;}
   case 'IF':return truth(this.eval(x[1],env))?this.eval(x[2],env):this.eval(x[3],env);
   case 'PROGN':return this.seq(x.slice(1),env);
   case 'AND':{let v=true;for(const y of x.slice(1)){v=this.eval(y,env);if(!truth(v))return null;}return v;}
   case 'OR':{for(const y of x.slice(1)){const v=this.eval(y,env);if(truth(v))return v;}return null;}
   case 'COND':{for(const y of x.slice(1)){const c=this.eval(y[0],env);if(truth(c))return y.length>1?this.seq(y.slice(1),env):c;}return null;}
   case 'WHILE':{let v=null,n=0;while(truth(this.eval(x[1],env))){if(++n>10000000)throw Error('loop budget');v=this.seq(x.slice(2),env);}return v;}
   case 'FOREACH':{let v=null;for(const y of list(this.eval(x[2],env))){env.set(x[1].sym,y);v=this.seq(x.slice(3),env);}return v;}
   case 'REPEAT':{let v=null;const n=this.eval(x[1],env);for(let i=0;i<n;i++)v=this.seq(x.slice(2),env);return v;}
   case 'LAMBDA':return x;
  }
  const args=x.slice(1).map(y=>this.eval(y,env));
  if(name==='APPLY')return this.call(args[0],list(args[1]),env);
  if(name==='MAPCAR'){const n=Math.min(...args.slice(1).map(a=>list(a).length));return n?Array.from({length:n},(_,i)=>this.call(args[0],args.slice(1).map(a=>a[i]),env)):null;}
  if(name==='VL-CATCH-ALL-APPLY'){try{return this.call(args[0],list(args[1]),env);}catch(e){return e;}}
  return this.call(x[0],args,env);
 }
 seq(xs,env){let v=null;for(const x of xs)v=this.eval(x,env);return v;}
 call(symbol,args=[],env=this.global){
  const name=typeof symbol==='string'?symbol.toUpperCase():symbol?.sym;
  // AutoLISP has ONE namespace with dynamic scope: a local or SETQ named like a
  // function (for example LENGTH) hides that function in every callee.
  if(name&&typeof symbol!=='string'){let e=env;while(e&&!e.vals.has(name))e=e.parent;if(e){const v=e.vals.get(name);if(Array.isArray(v)&&v[0]?.sym==='LAMBDA')return this.call(v,args,env);throw Error('no function definition: '+name+' (hidden by a variable)');}}
  const f=Array.isArray(symbol)&&symbol[0]?.sym==='LAMBDA'?{params:list(symbol[1]),body:symbol.slice(2)}:this.funcs.get(name);
  if(!f)throw Error('Undefined function '+name);if(typeof f==='function')return f(...args);
  const slash=f.params.findIndex(s=>s.sym==='/'),params=slash<0?f.params:f.params.slice(0,slash),locals=slash<0?[]:f.params.slice(slash+1);
  if(args.length!==params.length)throw Error(name+' arity: expected '+params.length+' got '+args.length);
  const scope=new Env(env);params.forEach((p,i)=>scope.vals.set(p.sym,args[i]));locals.forEach(p=>scope.vals.set(p.sym,null));
  try{return this.seq(f.body,scope);}catch(e){if(!e.lispFunction)e.lispFunction=name;throw e;}
 }
 load(file){return this.seq(parse(fs.readFileSync(file,'latin1')),this.global);}
 set(k,v){this.global.set(k.toUpperCase(),v);}
}
