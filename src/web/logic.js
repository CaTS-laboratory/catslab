import {atom,binary,neg,equal,key,format,instance,rewrite,fresh,freeNames,termsIn,termText} from './formula.js';
import {equationProof} from './equation-search.js';
export {atom,format,equal};
export {generate} from './problems.js';
export const namedPremises=ps=>ps.map((f,i)=>({name:'A'+(i+1),f}));
export const contextBrackets=items=>'['+(items.join(', ')||'∅')+']';
const sequent=(premises,goal)=>(premises.join(', ')||'∅')+' ⊢ '+goal;
export function formatSequent(scope,conclusion){
 return sequent(scope.map(({name,formula})=>name+': '+formula),conclusion);
}
export function dependencyText(required){
 const group=prefix=>required.filter(n=>n.startsWith(prefix)).join(', ')||'∅';
 return 'Premises used: '+group('A')+' · Open hypotheses: '+group('H');
}
export function goalSequent({premises,goal}){
 return sequent(premises.map(f=>format(f)),format(goal));
}
const union=xs=>[...new Set(xs)].sort((a,b)=>a[0].localeCompare(b[0])||Number(a.slice(1))-Number(b.slice(1)));
const display=ctx=>ctx.map(h=>({name:h.name,formula:format(h.f)}));
const required=(kids,bind)=>union(kids.flatMap(k=>k.required)).filter(n=>!bind.some(h=>h.name===n));
const isName=s=>typeof s==='string'&&/^[\p{L}_][\p{L}\p{N}_'′]*$/u.test(s);
const isTerm=t=>t==='0'||t==='∅'||isName(t)||(t&&isName(t.fn)&&Array.isArray(t.args)&&t.args.every(isTerm));

// References close an obligation by pointing into its scope. They are not
// inferences. In particular, negation is primitive, not shorthand for A → ⊥.
export function checkProof(proof,premises){
 function audit(p,ctx){
  const reject=()=>{throw Error('Invalid deduction')};
  if(!p?.f||!Array.isArray(p.kids))reject();
  const {f,rule,kids,bind=[]}=p,fs=kids.map(k=>k.f),[a,b,c]=fs;
  let used;
  if(p.ref!=null){
   if(rule!=null||kids.length||bind.length||!ctx.some(h=>h.name===p.ref&&equal(h.f,f)))reject();
   used=[p.ref];
  }else{
   const scopes=kids.map(()=>ctx);
   const expect=(ok)=>{if(!ok)reject()};
   const independent=(...forms)=>isName(p.term)&&![...ctx.map(h=>h.f),...forms].some(g=>freeNames(g).includes(p.term));
   const named=(...forms)=>{
    expect(bind.length===forms.length&&new Set(bind.map(h=>h.name)).size===forms.length);
    bind.forEach((h,i)=>expect(/^H\d+$/.test(h.name)&&!ctx.some(a=>a.name===h.name)&&equal(h.f,forms[i])));
   };
   switch(rule){
    case '∀E':named();expect(kids.length===1&&a.kind==='all'&&isTerm(p.term)&&equal(instance(a,p.term),f));break;
    case '∀I':named();expect(kids.length===1&&f.kind==='all'&&independent(f)&&equal(instance(f,p.term),a));break;
    case '∃I':named();expect(kids.length===1&&f.kind==='some'&&isTerm(p.term)&&equal(instance(f,p.term),a));break;
    case '∃E':
     expect(kids.length===2&&a.kind==='some'&&equal(b,f)&&independent(a,f));
     named(instance(a,p.term));scopes[1]=[...ctx,bind[0]];break;
    case '¬I':case '¬E':
     expect(kids.length===2&&equal(neg(a),b)&&(rule==='¬E'||f.kind==='not'));
     named(rule==='¬I'?f.body:neg(f));scopes.fill([...ctx,bind[0]]);break;
    case '∧I':named();expect(kids.length===2&&f.kind==='and'&&equal(a,f.left)&&equal(b,f.right));break;
    case '∧E':named();expect(kids.length===1&&a.kind==='and'&&(equal(f,a.left)||equal(f,a.right)));break;
    case '∨I':named();expect(kids.length===1&&f.kind==='or'&&(equal(a,f.left)||equal(a,f.right)));break;
    case '∨E':
     expect(kids.length===3&&c.kind==='or'&&equal(a,f)&&equal(b,f));named(c.left,c.right);
     scopes[0]=[...ctx,bind[0]];scopes[1]=[...ctx,bind[1]];break;
    case '→I':expect(kids.length===1&&f.kind==='imp'&&equal(a,f.right));named(f.left);scopes[0]=[...ctx,bind[0]];break;
    case '→E':named();expect(kids.length===2&&a.kind==='imp'&&equal(a.left,b)&&equal(a.right,f));break;
    case '↔I':
     expect(kids.length===2&&f.kind==='iff'&&equal(a,f.right)&&equal(b,f.left));named(f.left,f.right);
     scopes[0]=[...ctx,bind[0]];scopes[1]=[...ctx,bind[1]];break;
    case '↔E':named();expect(kids.length===2&&a.kind==='iff'&&((equal(a.left,b)&&equal(a.right,f))||(equal(a.right,b)&&equal(a.left,f))));break;
    default:reject();
   }
   used=union(kids.flatMap((k,i)=>audit(k,scopes[i]))).filter(n=>!bind.some(h=>h.name===n));
  }
  if(p.required&&JSON.stringify(p.required)!==JSON.stringify(used))reject();
  return used;
 }
 try{audit(proof,namedPremises(premises));return true}catch{return false}
}

// Only instantiate at a bounded set of terms from this sequent. In particular
// an instance containing f(t) does not recursively seed f(f(t)), etc.
function consequences(ctx,goal){
 const facts=new Map(),get=f=>facts.get(key(f));
 const candidates=new Map();
 for(const form of [goal,...ctx.map(h=>h.f)])for(const t of termsIn(form))candidates.set(termText(t),t);
 const terms=candidates.size?[...candidates.values()].slice(0,16):['a'];
 function add(p){const k=key(p.f);if(facts.has(k)||facts.size>=300)return false;facts.set(k,p);return true}
 for(const h of [...ctx].reverse())add({f:h.f,ref:h.name,kids:[]});
 let changed=true;
 while(changed){
  changed=false;
  for(const p of facts.values()){
   const g=p.f,derive=(f,rule,...kids)=>{if(add({f,rule,kids}))changed=true};
   if(g.kind==='all')for(const term of terms)if(add({f:instance(g,term),rule:'∀E',kids:[p],term}))changed=true;
   if(g.kind==='and')for(const side of [g.left,g.right])derive(side,'∧E',p);
   if((g.kind==='imp'||g.kind==='iff')&&get(g.left))derive(g.right,g.kind==='imp'?'→E':'↔E',p,get(g.left));
   if(g.kind==='iff'&&get(g.right))derive(g.left,'↔E',p,get(g.right));
  }
 }
 return {get,facts:[...facts.values()],terms};
}

export function* search({premises,goal},limit=180,hints){
 let seq=0,local=0;
 const hypothesis=f=>({name:'H'+(++local),f});
 function* visit(f,parent,ctx,trail,split,depth,prepared=null,plan){
  if(seq>=limit||depth>21)return null;
  const id=seq++,scope=display(ctx),view=prepared?null:consequences(ctx,f),known=prepared??view.get(f)??(hints?.via&&equationProof(ctx,f,hints.via));
  if(known?.ref){
   yield {type:'use',id,parent,ref:known.ref,formula:format(f),scope};
   return {id,f,ref:known.ref,kids:[],required:[known.ref]};
  }
  yield {type:'open',id,parent,formula:format(f),scope};
  const tag=[...new Set(ctx.map(h=>key(h.f)))].sort().join(';')+' ⊢ '+key(f);
  const seen=new Set(trail).add(tag);
  const sub=(g,context=ctx,flags=split,p=null,nextPlan)=>visit(g,id,context,seen,flags,depth+1,p,nextPlan);
  function* trying(rule,hs=[]){yield {type:'try',id,rule,introduced:display(hs)}}
  function* back(){yield {type:'backtrack',id}}
  function* accept(rule,kids,bind=[],term){
   const p={id,f,rule,kids,bind,term,required:required(kids,bind)};
   yield {type:'close',id,rule,children:kids.map(k=>k.id),required:p.required,discharged:bind.map(h=>h.name),introduced:display(bind)};return p;
  }
  if(known){
   yield* trying(known.rule);const kids=[];
   for(const child of known.kids){const k=yield* sub(child.f,ctx,split,child);if(!k)return null;kids.push(k)}
   return yield* accept(known.rule,kids,[],known.term);
  }
  if(!trail.has(tag)){
   const {facts}=view;
   function* indirect(rule,h,tryMissing,retryGoal=false){
    const extended=[...ctx,h],v=consequences(extended,f);
    const candidates=v.facts.filter(p=>p.f.kind==='not').sort((a,b)=>Number(!!v.get(b.f.body))-Number(!!v.get(a.f.body)));
    // A ↔ ¬A identifies a contradiction to search for even when neither
    // side is known yet. Both obligations still need independent derivations.
    if(tryMissing)for(const {f:g} of v.facts){
     if(g.kind!=='iff')continue;
     const n=[g.left,g.right].find((x,i)=>x.kind==='not'&&equal(x.body,i?g.left:g.right));
     if(n&&!v.get(n))candidates.push({f:n});
    }
    for(const n of candidates){
     const pos=v.get(n.f.body);if(!pos&&!tryMissing&&!(retryGoal&&equal(n.f,h.f)))continue;
     yield* trying(rule,[h]);
     const a=yield* sub(n.f.body,extended,split,pos);
     if(a){const b=yield* sub(n.f,extended,split,v.get(n.f));if(b)return yield* accept(rule,[a,b],[h])}
     yield* back();if(seq>=limit)break;
    }
   }
   // Optional case hints only order obligations. Look up the case premise
   // in the current scope and derive it; a suggested lemma must be proved.
   if(plan){
    const r=f.kind==='not'?'¬I':'¬E';
    const direct=yield* indirect(r,hypothesis(f.kind==='not'?f.body:neg(f)),false);
    if(direct)return direct;
    for(let i=0;i<plan.length;i++){
     const h=plan[i],rest=plan.slice(i+1);
     if(h.witness&&f.kind==='some'){
      yield* trying('∃I');
      const a=yield* sub(instance(f,h.witness),ctx,split,null,rest.length?rest:undefined);
      if(a)return yield* accept('∃I',[a],[],h.witness);yield* back();break;
     }
     if(h.clash&&f.kind==='not'){
      // The hint names a contradiction to look for, not a new premise.
      const local=hypothesis(f.body),extended=[...ctx,local];yield* trying('¬I',[local]);
      const a=yield* sub(h.f,extended);
      if(a){const b=yield* sub(neg(h.f),extended);if(b)return yield* accept('¬I',[a,b],[local])}
      yield* back();break;
     }
     if(h.intro&&f.kind==='imp'){
      const local=hypothesis(f.left);yield* trying('→I',[local]);
      const a=yield* sub(f.right,[...ctx,local],split,null,rest);
      if(a)return yield* accept('→I',[a],[local]);yield* back();break;
     }
     if(h.lemma){
      yield* trying('→E');
      const a=yield* sub(binary('imp',h.f,f),ctx,split,null,[{intro:true},...rest]);
      if(a){const b=yield* sub(h.f,ctx,split,null,[]);if(b)return yield* accept('→E',[a,b])}
      yield* back();break;
     }
     const base=h.from&&view.get(h.f);if(!base)continue;
     const g=base.f;
     if(g.kind==='some'){
      const t=fresh([f,...ctx.map(h=>h.f)]),local=hypothesis(instance(g,t));yield* trying('∃E',[local]);
      const a=yield* sub(g,ctx,split,base);
      if(a){const next=rest.map(s=>!h.as?s:s.witness===h.as?{...s,witness:t}:s.f?{...s,f:rewrite(s.f,h.as,t)}:s);
       const b=yield* sub(f,[...ctx,local],split,null,next);if(b)return yield* accept('∃E',[a,b],[local],t)}
     }else if(g.kind==='or'){
      const hs=[hypothesis(g.left),hypothesis(g.right)];yield* trying('∨E',hs);
      const a=yield* sub(f,[...ctx,hs[0]],split,null,rest);
      if(a){const b=yield* sub(f,[...ctx,hs[1]],split,null,rest);if(b){const c=yield* sub(g,ctx,split,base);if(c)return yield* accept('∨E',[a,b,c],hs)}}
     }else continue;
     yield* back();break;
    }
    yield {type:'fail',id};return null;
   }
   if(f.kind==='all'){
    const forms=[f,...ctx.map(h=>h.f)];
    const t=hints?.via&&!forms.some(g=>freeNames(g).includes(f.variable))?f.variable:fresh(forms);yield* trying('∀I');
    const a=yield* sub(instance(f,t));if(a)return yield* accept('∀I',[a],[],t);yield* back();
   }
   // Close an existential goal with an available witness before guessing.
   if(f.kind==='some')for(const t of view.terms){
    const g=instance(f,t),knownInstance=view.get(g);if(!knownInstance)continue;
    yield* trying('∃I');const a=yield* sub(g,ctx,split,knownInstance);
    if(a)return yield* accept('∃I',[a],[],t);yield* back();
   }
   if(f.kind==='not'){
    const a=yield* indirect('¬I',hypothesis(f.body),true);if(a)return a;
   }
   if(f.kind==='imp'){
    const h=hypothesis(f.left);yield* trying('→I',[h]);
    const a=yield* sub(f.right,[...ctx,h]);if(a)return yield* accept('→I',[a],[h]);yield* back();
   }
   if(f.kind==='and'||f.kind==='iff'){
    const iff=f.kind==='iff',r=iff?'↔I':'∧I',hs=iff?[hypothesis(f.left),hypothesis(f.right)]:[];
    yield* trying(r,hs);
    const a=yield* sub(iff?f.right:f.left,iff?[...ctx,hs[0]]:ctx);
    if(a){const b=yield* sub(iff?f.left:f.right,iff?[...ctx,hs[1]]:ctx);if(b)return yield* accept(r,[a,b],hs)}yield* back();
   }
   if(f.kind==='or'){
    for(const part of [f.left,f.right]){
     yield* trying('∨I');const a=yield* sub(part);if(a)return yield* accept('∨I',[a]);yield* back();
    }
   }
   let retryUnderNegation=false;
   for(const p of facts){
    const g=p.f;if(!['imp','iff'].includes(g.kind))continue;
    const arg=equal(g.right,f)?g.left:g.kind==='iff'&&equal(g.left,f)?g.right:null;if(!arg)continue;
    // If the missing conditional starts with f, assuming ¬f gives us a
    // contradiction inside its subproof. Retry that route during reductio.
    if(arg.kind==='imp'&&equal(arg.left,f))retryUnderNegation=true;
    const r=g.kind==='iff'?'↔E':'→E';yield* trying(r);
    const a=yield* sub(arg);if(a){const b=yield* sub(g,ctx,split,p);if(b)return yield* accept(r,[b,a])}yield* back();
   }
   for(const p of facts){
    const g=p.f;if(g.kind!=='or'||split.has(key(g)))continue;
    const flags=new Set(split).add(key(g)),hs=[hypothesis(g.left),hypothesis(g.right)];
    yield* trying('∨E',hs);
    const a=yield* sub(f,[...ctx,hs[0]],flags);
    if(a){const b=yield* sub(f,[...ctx,hs[1]],flags);if(b){const c=yield* sub(g,ctx,flags,p);if(c)return yield* accept('∨E',[a,b,c],hs)}}
    yield* back();
   }
   for(const p of facts){
    const g=p.f;if(g.kind!=='some'||split.has(key(g)))continue;
    const flags=new Set(split).add(key(g)),t=fresh([f,...ctx.map(h=>h.f),g]),h=hypothesis(instance(g,t));
    yield* trying('∃E',[h]);const base=yield* sub(g,ctx,flags,p);
    if(base){const result=yield* sub(f,[...ctx,h],flags);if(result)return yield* accept('∃E',[base,result],[h],t)}
    yield* back();
   }
   if(f.kind==='some')for(const t of view.terms){
    const g=instance(f,t);if(view.get(g))continue;
    yield* trying('∃I');const a=yield* sub(g);if(a)return yield* accept('∃I',[a],[],t);yield* back();
   }
   if(seq<limit){
    const a=yield* indirect('¬E',hypothesis(neg(f)),depth===0,retryUnderNegation&&!view.get(neg(f)));if(a)return a;
   }
  }
  yield {type:'fail',id};return null;
 }
 const proof=yield* visit(goal,null,namedPremises(premises),new Set(),new Set(),0,null,hints?.via?hints.plan:hints);
 if(!proof)return {type:'limit'};
 if(!checkProof(proof,premises))throw Error('Proof verification failed');
 function ids(p){return [p.id,...p.kids.flatMap(ids)]}
 return {type:'done',proof,ids:ids(proof)};
}
export function proofLines(p){
 const lines=[];
 function walk(t){
  if(t.ref)return t.ref;
  const deps=t.kids.map(walk);
  lines.push({formula:format(t.f),rule:t.rule,deps,term:t.term,required:t.required,discharged:t.bind.map(x=>x.name),introduced:t.bind});
  return lines.length;
 }
 walk(p);return lines;
}

// Show which hypothesis governs each cited input, including vacuous discharge.
export function proofInputs({rule,deps,introduced,term}){
 const inputs=deps.map((v,i)=>{
  const h=rule==='∃E'?(i===1?introduced[0]:null):rule==='∨E'||rule==='↔I'?introduced[i]:introduced[0];
  return (h?h.name+': '+format(h.f)+' ⊢ ':'')+(typeof v==='number'?'line '+v:v);
 }).join(', ');
 return term==null?inputs:inputs+' ('+(rule==='∃E'?'fresh witness ':rule==='∀I'?'arbitrary ':'term ')+termText(term)+')';
}
