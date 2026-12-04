// Try a chain of intermediate terms. Every link, including symmetry,
// congruence and transitivity, must follow from formulas in the current scope.
import {atom,equal,instance,key,termEqual} from './formula.js';

function match(pattern,term,variables,bindings){
 if(variables.has(pattern)){
  if(bindings.has(pattern))return termEqual(bindings.get(pattern),term);
  bindings.set(pattern,term);return true;
 }
 if(typeof pattern==='string'||typeof term==='string')return pattern===term;
 return pattern.fn===term.fn&&pattern.args.length===term.args.length&&pattern.args.every((p,i)=>match(p,term.args[i],variables,bindings));
}
function matchAtom(p,f,vars,env){
 return f.kind==='atom'&&p.name===f.name&&p.args.length===f.args.length&&p.args.every((t,i)=>match(t,f.args[i],vars,env));
}
export function equationProof(ctx,goal,via){
 if(goal.kind!=='atom'||goal.name!=='=')return null;
 const facts=new Map(),rules=[];
 function index(proof){
  let f=proof.f;
  if(f.kind==='and'){
   for(const part of [f.left,f.right])index({f:part,rule:'∧E',kids:[proof]});
   return;
  }
  if(f.kind==='atom'){facts.set(key(f),proof);return}
  const vars=new Set(),needs=[];
  while(f.kind==='all'){if(vars.has(f.variable))return;vars.add(f.variable);f=f.body}
  while(f.kind==='imp'&&f.left.kind==='atom'){needs.push(f.left);f=f.right}
  if(f.kind==='atom')rules.push({proof,vars,needs,result:f});
 }
 for(const {f,name} of ctx)index({f,ref:name,kids:[]});
 let budget=2500;
 function derive(f,trail=new Set(),inputs){
  const tag=key(f);
  if(!inputs&&facts.has(tag))return facts.get(tag);
  if(trail.has(tag)||trail.size>10||--budget<0)return null;
  const next=new Set(trail).add(tag);
  for(const {proof,vars,needs,result} of rules){
   const env=new Map();
   if(!matchAtom(result,f,vars,env))continue;
   if(inputs&&(needs.length!==inputs.length||!needs.every((p,i)=>matchAtom(p,inputs[i].f,vars,env))))continue;
   if(env.size!==vars.size)continue; // No guessing a missing substitution.
   let p=proof;
   for(const v of vars){
    const term=env.get(v);
    p={f:instance(p.f,term),rule:'∀E',term,kids:[p]};
   }
   for(let i=0;i<needs.length;i++){
    const k=inputs?.[i]??derive(p.f.left,next);
    if(!k||!equal(p.f.left,k.f)){p=null;break}
    p={f:p.f.right,rule:'→E',kids:[p,k]};
   }
   if(p&&equal(p.f,f)){facts.set(tag,p);return p}
  }
  return null;
 }
 const direct=derive(goal);if(direct||!via.length)return direct;
 const terms=[goal.args[0],...via,goal.args[1]];
 function join(lo,hi){
  const f=atom('=',terms[lo],terms[hi]),p=derive(f);if(p||hi-lo===1)return p;
  const mid=(lo+hi)>>1,a=join(lo,mid);if(!a)return null;
  const b=join(mid,hi);return b&&derive(f,new Set(),[a,b]);
 }
 return join(0,terms.length-1);
}
