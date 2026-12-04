import {formatFormula, parseQuery, explainModel} from './modal.js';
import {frames, frameOf} from './systems.js';

const N=1,Y=2,U=4,D=N|Y,A=D|U;
const world=n=>'w'+n;
const walk=function*(f){yield f;if(f.a)yield* walk(f.a);if(f.b)yield* walk(f.b);};
const atomPairs={classical:[[N,Y],[Y,N]],lp:[[N,Y],[Y,N],[Y,Y]],fde:[[N,Y],[Y,N],[Y,Y],[N,N]],ac:[N,Y,U].flatMap(t=>[N,Y,U].map(f=>[t,f])),relevance:[[N,Y],[Y,N]]};
const copyBranch=b=>({...b,lines:new Map(b.lines),edges:new Map(b.edges),triples:new Map(b.triples),star:new Map(b.star),done:new Set(b.done),domains:new Map(b.domains)});
const key=(w,f,c)=>w+':'+c+':'+formatFormula(f);
const formula=(f,w,c,m)=>({type:'formula',f,w,c,m});
const relation=(...ws)=>({type:'edge',ws});
const not=m=>m===Y?N:Y;
const symbols={not:'¬',and:'∧',or:'∨',imp:'→',box:'□',dia:'◇'};

function binary(m,meet,ac,left,right){
 if(!ac)return (m===Y)===meet?[[left(m),right(m)]]:[[left(m)],[right(m)]];
 const out=[];
 if(m&U)out.push([left(U)],[right(U)]);
 if(m&Y)out.push(...(meet?[[left(Y),right(Y)]]:[[left(Y),right(D)],[left(D),right(Y)]]));
 if(m&N)out.push(...(meet?[[left(N),right(D)],[left(D),right(N)]]:[[left(N),right(N)]]));
 return out;
}

export function startTableau(input,{system='classical',frame='k',maxSteps=1600,maxWorlds=24}={}){
 frame=frameOf(system,frame);
 if(input.length>300)throw Error('Use at most 300 characters.');
 const query=parseQuery(input,system), terms=[...query.premises,query.goal].flatMap(f=>[...walk(f)]);
 const atoms=[...new Set(terms.filter(f=>f.op==='atom').map(f=>f.name))].sort();
 if(atoms.length>12)throw Error('Use at most 12 distinct atoms.');
 const modal=terms.some(f=>f.op==='box'||f.op==='dia'), relevant=system==='relevance';
 if(modal&&frame==='none')throw Error('Choose a modal frame with Classical, LP, or FDE to use □ or ◇.');
 if(system==='ac'&&terms.some(f=>f.op==='imp'))throw Error('Use A ⊨ B or one outer → for analytic containment.');
 const frameSpec=frames[frame],ac=system==='ac',two=system==='classical'||relevant;
 const nodes=[],todo=[];
 const state={nodes,status:'ready',steps:0,closed:0,limited:0,modal,relevant,model:null};
 const sign=(c,m)=>two?(m===Y?'T':'F'):({[Y]:'+'+c,[N]:'−'+c,[U]:'?'+c,[N|U]:'≠+'+c,[D]:c+' defined'})[m];
 function record(b,data,rule,refs=[]){
  const text=data.type==='formula'?(modal||relevant?world(data.w)+' · ':'')+sign(data.c,data.m)+' '+formatFormula(data.f)
   :data.type==='edge'?'R('+data.ws.map(world).join(', ')+')'
   :data.type==='star'?world(data.w)+'* = '+world(data.v):data.text;
  const row={...data,text,id:nodes.length+1,parent:b.tip,rule,refs};
  nodes.push(row);b.tip=row.id;return row;
 }
 function add(b,terms,rule,refs=[]){
  for(const term of terms){
   if(b.clash)break;
   if(term.type==='edge'){
    const edges=term.ws.length===3?b.triples:b.edges,k=term.ws.join(',');
    if(!edges.has(k))edges.set(k,record(b,term,rule,refs));continue;
   }
   if(term.type==='star'){
    if(!b.star.has(term.w)){
     const row=record(b,term,rule,refs);b.star.set(term.w,{to:term.v,row});b.star.set(term.v,{to:term.w,row});
    }continue;
   }
   const {f,w,c,m}=term,k=key(w,f,c);
   if(b.lines.has(k+':'+m))continue;
   const row=record(b,term,rule,refs);
   b.lines.set(k+':'+m,row);
   const before=b.domains.get(k);
   const mask=(before?.mask??(ac?A:D))&m;
   const evidence=[...(before?.refs??[]),row.id];
   b.domains.set(k,{mask,refs:evidence});
   if(!mask){b.clash={reason:'Incompatible signs',refs:evidence};continue;}
   if(f.op==='atom'&&!two&&!ac){
    const other=b.domains.get(key(w,f,c==='t'?'f':'t'));
    if(other&&!atomPairs[system].some(pair=>(pair[c==='t'?0:1]&mask)&&(pair[c==='t'?1:0]&other.mask)))
     b.clash={reason:'LP excludes truth gaps',refs:[...other.refs,...evidence]};
   }
  }
 }
 const root={tip:null,n:1,lines:new Map(),edges:new Map(),triples:new Map(),star:new Map(),done:new Set(),domains:new Map(),clash:null};
 for(const p of query.premises)add(root,[formula(p,0,'t',Y)],'Premise');
 if(!root.clash)add(root,[formula(query.goal,0,'t',ac?N|U:N)],'Test conclusion');
 todo.push(root);
 function ruleFor(b){
  const action=(name,refs,alternatives)=>({name,refs,alternatives});
  const once=(key,f)=>{if(b.done.has(key))return null;b.done.add(key);return f();};
  const fresh=(count,rule,refs,f)=>{
   if(b.n+count>maxWorlds)return {limit:true};
   const first=b.n;b.n+=count;return action(rule,refs,[f(first)]);
  };
  // Add deterministic links as the frame requires them.
  if(modal){
   const es=[...b.edges.values()];
   const missing=(u,v)=>!b.edges.has(u+','+v);
   if(frameSpec.reflexive)for(let i=0;i<b.n;i++)if(missing(i,i))return action('Reflexivity',[],[[relation(i,i)]]);
   for(const e of es){
    const [u,v]=e.ws;
    if(frameSpec.symmetric&&missing(v,u))return action('Symmetry',[e.id],[[relation(v,u)]]);
    if(frameSpec.transitive)for(const r of es)if(r.ws[0]===v&&missing(u,r.ws[1]))return action('Transitivity',[e.id,r.id],[[relation(u,r.ws[1])]]);
    if(frameSpec.euclidean)for(const r of es)if(r.ws[0]===u&&missing(v,r.ws[1]))return action('Euclidean',[...new Set([e.id,r.id])],[[relation(v,r.ws[1])]]);
   }
  }
  if(relevant&&terms.some(f=>f.op==='imp'))for(let i=0;i<b.n;i++)if(!b.triples.has('0,'+i+','+i))
   return action('Normal world',[],[[relation(0,i,i)]]);
  const witnesses=[];
  for(const row of b.lines.values()){
   const {f,w,c,m,id}=row;
   const push=(child,bit=m,coord=c,where=w)=>formula(child,where,coord,bit);
   const simple=(name,alternatives)=>once(id,()=>action(name,[id],alternatives));
   let proposal;
   switch(f.op){
    case 'atom': break;
    case 'not':
     if(relevant){
      const star=b.star.get(w);
      if(!star){if(!b.done.has(id))witnesses.push(()=>fresh(1,'Routley star',[id],v=>[{type:'star',w,v},push(f.a,not(m),c,v)]));break;}
      proposal=simple('¬ star',[ [push(f.a,not(m),c,star.to)] ]);
     }else proposal=simple('¬',[[two?push(f.a,not(m)):push(f.a,m,c==='t'?'f':'t')]]);
     break;
    case 'imp':
     if(relevant){
      if(m===Y){
       for(const t of b.triples.values())if(t.ws[0]===w){
        const [,u,v]=t.ws;
        proposal=once(id+':'+t.id,()=>action('→ every triple',[id,t.id],[[push(f.a,N,c,u)],[push(f.b,Y,c,v)]]));
        if(proposal)break;
       }
      }else if(!b.done.has(id)){
       witnesses.push(()=>once(id,()=>fresh(w===0?1:2,'→ witness',[id],u=>{
        const v=w===0?u:u+1;
        return [relation(w,u,v),push(f.a,Y,c,u),push(f.b,N,c,v)];
       })));
      }
      break;
     }
     proposal=simple('→',binary(m,c==='f',ac,x=>two?push(f.a,not(x)):push(f.a,x,c==='t'?'f':'t'),x=>push(f.b,x)));
     break;
    case 'and':case 'or':
     proposal=simple(symbols[f.op],binary(m,(f.op==='and')===(c==='t'),ac,x=>push(f.a,x),x=>push(f.b,x)));
     break;
    case 'box':case 'dia':{
     const universal=((f.op==='box')===(c==='t'))===(m===Y);
     if(universal){
      for(const e of b.edges.values())if(e.ws[0]===w){
       proposal=once(id+':'+e.id,()=>action(symbols[f.op]+' every successor',[id,e.id],[[push(f.a,m,c,e.ws[1])]]));
       if(proposal)break;
      }
     }else if(!b.done.has(id)){
      witnesses.push(()=>once(id,()=>fresh(1,symbols[f.op]+' witness',[id],v=>[relation(w,v),push(f.a,m,c,v)])));
     }
     break;
    }
   }
   if(proposal)return proposal;
  }
  if(witnesses.length)return witnesses[0]();
  if(modal&&frameSpec.serial){
   const edgeSources=new Set([...b.edges.values()].map(e=>e.ws[0]));
   for(const row of b.lines.values())if((row.f.op==='box'||row.f.op==='dia')&&!edgeSources.has(row.w))
    return fresh(1,'Seriality',[row.id],v=>[relation(row.w,v)]);
  }
  return null;
 }
 function countermodel(b){
  const model={values:Object.fromEntries(atoms.map(a=>[a,Array.from({length:b.n},(_,w)=>{
   const t=b.domains.get(key(w,{op:'atom',name:a},'t'))?.mask??(ac?A:D),f=b.domains.get(key(w,{op:'atom',name:a},'f'))?.mask??(ac?A:D);
   const pair=atomPairs[system].find(([p,q])=>(p&t)&&(q&f));
   return two?pair[0]===Y:pair.map(v=>v===Y?1:v===N?0:2);
  })]))};
  if(modal){
   model.edges=Array.from({length:b.n},(_,u)=>Array.from({length:b.n},(_,v)=>b.edges.has(u+','+v)));
   if(frameSpec.serial)model.edges.forEach((row,u)=>{if(!row.some(Boolean))row[u]=true});
  }
  if(relevant){
   model.star=Array.from({length:b.n},(_,w)=>b.star.get(w)?.to??w);
   model.relation=Array.from({length:b.n},(_,w)=>w===0?Array.from({length:b.n},(_,v)=>[v,v]):
    [...b.triples.values()].filter(r=>r.ws[0]===w).map(r=>r.ws.slice(1)));
  }
  const explain=explainModel({system,model});
  const designated=({value})=>Array.isArray(value)?value[0]===1:value;
  if(!query.premises.every(p=>designated(explain(p)))||designated(explain(query.goal)))throw Error('Could not verify the open branch as a countermodel.');
  return {n:b.n,model,atoms};
 }
 function advance(){
  if(!todo.length||!['ready','running'].includes(state.status))return state;
  state.status='running';state.steps++;
  const b=todo.shift();
  if(b.clash){
   record(b,{type:'closed',text:'× Closed'},b.clash.reason,b.clash.refs);state.closed++;
  }else if(state.steps>=maxSteps){
   record(b,{type:'limit',text:'… Step limit'},'Branch unfinished');todo.length=0;state.limited++;
  }else{
   const result=ruleFor(b);
   if(result?.limit){
    record(b,{type:'limit',text:'… World limit'},'Branch unfinished');state.limited++;
   }else if(!result){
    state.model=countermodel(b);
    record(b,{type:'open',text:'○ Open'},'Countermodel');state.status='countermodel';todo.length=0;
   }else{
    const {name,refs,alternatives}=result;
    for(const alt of alternatives){
     const next=alternatives.length>1?copyBranch(b):b;
     // Even an already present formula is recorded at a fork to preserve its two branches.
     const tip=next.tip;add(next,alt,name,refs);
     if(next.tip===tip&&alternatives.length>1)record(next,{type:'continuation',text:'Already on this branch'},name,refs);
     todo.push(next);
    }
   }
  }
  if(!todo.length&&state.status==='running')state.status=state.limited?'inconclusive':'valid';
  return state;
 }
 return {state,advance};
}
