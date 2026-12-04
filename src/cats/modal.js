// Formula parsing and explicit finite model enumeration for the homepage.
import {frames,frameOf,limits} from './systems.js';

export function parse(input) {
 const s=input.replaceAll('□','[]').replaceAll('◇','<>').replaceAll('¬','!').replaceAll('∧','&').replaceAll('∨','|').replaceAll('→','->');
 const ts=s.match(/\[\]|<>|->|[()!&|]|[A-Za-z][A-Za-z0-9_]*/g)||[];
 if(ts.join('')!==s.replace(/\s/g,''))throw Error('Unrecognized symbol. Use atoms, ¬, ∧, ∨, →, □, ◇ and parentheses.');
 let i=0; const eat=t=>ts[i]===t?(i++,true):false;
 function unary(){if(eat('!'))return {op:'not',a:unary()};if(eat('[]'))return {op:'box',a:unary()};if(eat('<>'))return {op:'dia',a:unary()};if(eat('(')){const n=impl();if(!eat(')'))throw Error('Missing closing parenthesis.');return n}const name=ts[i++];if(!name||!/^\w+$/.test(name))throw Error('Expected an atom or parenthesized formula.');return {op:'atom',name}}
 function and(){let a=unary();while(eat('&'))a={op:'and',a,b:unary()};return a}
 function or(){let a=and();while(eat('|'))a={op:'or',a,b:and()};return a}
 function impl(){const a=or();return eat('->')?{op:'imp',a,b:impl()}:a}
 const ast=impl();if(i!==ts.length)throw Error('Unexpected token: '+ts[i]);return ast;
}

function* subformulas(ast){
 yield ast;
 if(ast.a)yield* subformulas(ast.a);
 if(ast.b)yield* subformulas(ast.b);
}

export function parseQuery(input,system='classical'){
 const pieces=input.split(/⊨|⊢|\|-/u);
 if(pieces.length>2)throw Error('Use one entailment sign, as in p, ¬p ⊨ q.');
 let goal=parse(pieces.at(-1));
 let premises=pieces.length===2&&pieces[0].trim()?pieces[0].split(',').map(parse):[];
 if(system==='ac'&&pieces.length===1&&goal.op==='imp'){
  premises=[goal.a];goal=goal.b;
 }
 return {premises,goal};
}

// Evidence coordinates: 0 = no, 1 = yes, 2 = undefined (AC only).
const no=0, yes=1, undefinedValue=2;
const falseOnly=[no,yes], trueOnly=[yes,no], both=[yes,yes], neither=[no,no];
const acValues=[];
for(const t of [no,yes,undefinedValue])for(const f of [no,yes,undefinedValue])acValues.push([t,f]);
const alphabets={classical:[false,true],lp:[falseOnly,trueOnly,both],fde:[falseOnly,trueOnly,both,neither],ac:acValues,relevance:[false,true]};
const weak=(a,b,combine)=>a===undefinedValue||b===undefinedValue?undefinedValue:combine(a,b);

function evaluateEvidence(ast,model,system,w,solve){
 const ev=(a,v=w)=>solve?solve(a,v):evaluateEvidence(a,model,system,v);
 switch(ast.op){
  case 'atom': {
   const value=model.values[ast.name][w];
   return system==='classical'?(value?trueOnly:falseOnly):value;
  }
  case 'not': {const [t,f]=ev(ast.a);return [f,t];}
  case 'imp':
  case 'and':
  case 'or': {
   let [t,f]=ev(ast.a);
   const [u,v]=ev(ast.b);
   if(ast.op==='imp')[t,f]=[f,t]; // Material arrow in classical, LP, and FDE.
   const [positive,negative]=ast.op==='and'?[Math.min,Math.max]:[Math.max,Math.min];
   return [weak(t,u,positive),weak(f,v,negative)];
  }
  case 'box':
  case 'dia': {
   const isBox=ast.op==='box';
   let t=isBox?yes:no,f=isBox?no:yes;
   for(let v=0;v<model.edges.length;v++)if(model.edges[w][v]){
    const [p,q]=ev(ast.a,v);
    t=isBox?Math.min(t,p):Math.max(t,p);
    f=isBox?Math.max(f,q):Math.min(f,q);
   }
   return [t,f];
  }
  default: throw Error('Unknown expression.');
 }
}

// Restall's simplified Routley–Meyer semantics. The unique designated point
// is w0, where the ternary slice is the identity. Other slices are arbitrary.
function evaluateRelevant(ast,model,w,solve){
 const ev=(a,v=w)=>solve?solve(a,v):evaluateRelevant(a,model,v);
 switch(ast.op){
  case 'atom': return model.values[ast.name][w];
  case 'not': return !ev(ast.a,model.star[w]);
  case 'and': return ev(ast.a)&&ev(ast.b);
  case 'or': return ev(ast.a)||ev(ast.b);
  case 'imp': return model.relation[w].every(([u,v])=>!ev(ast.a,u)||ev(ast.b,v));
  default: throw Error('Relevant B has no □ or ◇ in this search.');
 }
}

export function evaluate(ast,model,w=0){
 return evaluateEvidence(ast,model,'classical',w)[0]===yes;
}

const symbol={not:'¬',and:'∧',or:'∨',imp:'→',box:'□',dia:'◇'};
const binaryOp=new Set(['and','or','imp']);
export function formatFormula(ast){
 function part(child){
  const text=formatFormula(child);
  return binaryOp.has(child.op)?'('+text+')':text;
 }
 if(ast.op==='atom')return ast.name;
 if(ast.b)return part(ast.a)+' '+symbol[ast.op]+' '+part(ast.b);
 return symbol[ast.op]+part(ast.a);
}

// The visual trace reuses the search evaluator. It describes which subformulas
// were read, including the actual witness when a relevant arrow fails.
export function explainModel({system,model}){
 const cache=new WeakMap();
 function solve(ast,w){
  if(!cache.has(ast))cache.set(ast,[]);
  const values=cache.get(ast);
  if(values[w]===undefined)values[w]=system==='relevance'
   ?evaluateRelevant(ast,model,w,solve):evaluateEvidence(ast,model,system,w,solve);
  return values[w];
 }
 return function explain(ast,w=0){
  const value=solve(ast,w), children=[];
  const add=(node,world,role,decisive=false)=>children.push({ast:node,world,role,decisive});
  let reason;
  if(ast.op==='atom')reason='Read directly from the candidate valuation.';
  else if(ast.op==='not'){
   if(system==='relevance'){
    add(ast.a,model.star[w],'Starred world');
    reason='The negation is true here if its operand is false at the starred world.';
   }else{
    add(ast.a,w,'Operand');
    reason='Negation swaps the truth and falsity coordinates.';
   }
  }else if(ast.op==='box'||ast.op==='dia'){
   const isBox=ast.op==='box';
   model.edges[w].forEach((accessible,v)=>{
    if(accessible){
     const [t,f]=solve(ast.a,v);
     const decisive=isBox?t!==yes||f===yes:t===yes||f!==yes;
     add(ast.a,v,'Accessible world',decisive);
    }
   });
   reason=children.length
    ?isBox?'Truth requires support at every accessible world; falsity requires support at any one.'
      :'Truth requires support at some accessible world; falsity requires support at every one.'
    :isBox?'There are no accessible worlds, so necessity holds vacuously.'
      :'There are no accessible worlds to witness possibility.';
  }else if(ast.op==='imp'&&system==='relevance'){
   const triples=model.relation[w];
   const failing=triples.find(([u,v])=>solve(ast.a,u)&&!solve(ast.b,v));
   const shown=failing??triples.find(([u])=>solve(ast.a,u))??triples[0];
   if(shown){
    const [u,v]=shown;
    add(ast.a,u,'Antecedent',Boolean(failing));
    add(ast.b,v,'Consequent',Boolean(failing));
    const triple='R(w'+w+', w'+u+', w'+v+')';
    reason=failing?triple+' supports the antecedent but fails the consequent.'
     :'All '+triples.length+' linked '+(triples.length===1?'pair passes':'pairs pass')+'. Showing '+triple+'.';
   }else reason='No ternary triples start here, so the implication holds vacuously.';
  }else{
   add(ast.a,w,ast.op==='imp'?'Antecedent':'Left operand');
   add(ast.b,w,ast.op==='imp'?'Consequent':'Right operand');
   reason=ast.op==='imp'?'Material implication is evaluated as ¬A ∨ B.'
    :ast.op==='and'?'Conjunction uses truth support from both operands.'
      :'Disjunction uses truth support from either operand.';
   if(system==='ac')reason+=' An undefined input propagates in its coordinate.';
  }
  const shownValue=system==='classical'?value[0]===yes:value;
  return {formula:formatFormula(ast),world:w,value:shownValue,reason,children};
 };
}

export function frameMatches(edges,frame){
 const {reflexive,symmetric,serial,transitive,euclidean}=frames[frame];
 const n=edges.length;
 for(let a=0;a<n;a++){
  if(reflexive&&!edges[a][a])return false;
  if(serial&&!edges[a].some(Boolean))return false;
  for(let b=0;b<n;b++){
   if(symmetric&&edges[a][b]!==edges[b][a])return false;
   if(transitive&&edges[a][b])
    for(let c=0;c<n;c++)if(edges[b][c]&&!edges[a][c])return false;
   if(euclidean&&edges[a][b])
    for(let c=0;c<n;c++)if(edges[a][c]&&!edges[b][c])return false;
  }
 }
 return true;
}

function binary(code,count){
 return Array.from({length:count},(_,i)=>Boolean((code>>(count-i-1))&1));
}
function* kripkeFrames(n,frame){
 for(let mask=0;mask<2**(n*n);mask++){
  const edgeBits=binary(mask,n*n);
  const edges=Array.from({length:n},(_,i)=>edgeBits.slice(i*n,(i+1)*n));
  if(frameMatches(edges,frame)) yield {edges,edgeBits};
 }
}

function* involutions(n,star=Array(n).fill(-1)){
 const i=star.indexOf(-1);
 if(i<0){yield [...star];return;}
 for(let j=i;j<n;j++)if(star[j]<0){
  star[i]=j;star[j]=i;
  yield* involutions(n,star);
  star[i]=-1;star[j]=-1;
 }
}

function* relevantFrames(n,withArrow){
 const stars=[...involutions(n)];
 // With no arrow, non-normal triples cannot affect the query.
 const tripleCount=withArrow?(n-1)*n*n:0;
 for(let mask=0;mask<2**tripleCount;mask++){
  const triples=binary(mask,tripleCount);
  const relation=[Array.from({length:n},(_,i)=>[i,i]),...Array.from({length:n-1},()=>[])];
  triples.forEach((present,i)=>{
   if(present)relation[1+Math.floor(i/(n*n))].push([Math.floor(i/n)%n,i%n]);
  });
  for(let s=0;s<stars.length;s++)yield {relation,triples,star:stars[s],starIndex:s,starCount:stars.length};
 }
}

function valuation(code,n,atoms,alphabet){
 const digits=Array(n*atoms.length);
 for(let i=digits.length-1;i>=0;i--){digits[i]=code%alphabet.length;code=Math.floor(code/alphabet.length);}
 const values=Object.fromEntries(atoms.map((a,i)=>[a,digits.slice(i*n,(i+1)*n).map(d=>alphabet[d])]));
 return {values,digits};
}

export function valueLabel(value,system){
 if(typeof value==='boolean')return value?'True':'False';
 const [t,f]=value;
 if(system==='ac')return '⟨'+['n','y','?'][t]+', '+['n','y','?'][f]+'⟩';
 return t?(f?'Both':'True only'):(f?'False only':'Neither');
}

export function traceCandidate({n,atoms,system,model}){
 const trace=[];
 const add=(label,value,choice,alternatives)=>trace.push({label,value,choice,alternatives});
 if(model.edgeBits)model.edgeBits.forEach((has,i)=>add('R(w'+Math.floor(i/n)+', w'+i%n+')',has?'1':'0',Number(has),2));
 if(model.starCount>1)add('Routley star',model.star.map((v,i)=>i+'↦'+v).join(' '),model.starIndex,model.starCount);
 if(model.triples)model.triples.forEach((has,i)=>add('R(w'+(1+Math.floor(i/(n*n)))+', w'+Math.floor(i/n)%n+', w'+i%n+')',has?'1':'0',Number(has),2));
 atoms.forEach((a,i)=>model.values[a].forEach((v,w)=>add(n===1?a:a+' at w'+w,valueLabel(v,system),model.digits[i*n+w],alphabets[system].length)));
 return trace;
}

export function* candidates(astOrQuery,maxWorlds=limits.maxWorlds,{system='classical',frame='k'}={}){
 frame=frameOf(system,frame);
 if(!Number.isInteger(maxWorlds)||maxWorlds<1||maxWorlds>limits.maxWorlds)throw Error('Choose a world bound from 1 to '+limits.maxWorlds+'.');
 const {premises,goal}=astOrQuery.goal?astOrQuery:{premises:[],goal:astOrQuery};
 const terms=[...premises,goal].flatMap(ast=>[...subformulas(ast)]);
 const atoms=[...new Set(terms.filter(t=>t.op==='atom').map(t=>t.name))].sort();
 if(atoms.length>limits.maxAtoms)throw Error('Use at most '+limits.maxAtoms+' distinct atoms.');
 const usesModal=terms.some(t=>t.op==='box'||t.op==='dia');
 const usesArrow=terms.some(t=>t.op==='imp');
 if(usesModal&&frame==='none')throw Error('This logic or frame does not enable □ or ◇. Choose a modal frame with Classical, LP, or FDE.');
 if(system==='ac'&&usesArrow)throw Error('AC has no nested → here. Use A ⊨ B or a single outer → for analytic containment.');
 const relational=usesModal||system==='relevance';
 const alphabet=alphabets[system];
 for(let n=1;n<=(relational?maxWorlds:1);n++){
  const structures=system==='relevance'?relevantFrames(n,usesArrow):usesModal?kripkeFrames(n,frame):[{}];
  const valuations=alphabet.length**(n*atoms.length);
  for(const structure of structures) for(let code=0;code<valuations;code++){
   const model={...structure,...valuation(code,n,atoms,alphabet)};
   const evalIn=ast=>system==='relevance'?evaluateRelevant(ast,model,0):evaluateEvidence(ast,model,system,0);
   const designated=v=>Array.isArray(v)?v[0]===yes:v;
   const premiseValues=premises.map(evalIn);
   const goalValue=evalIn(goal);
   const premisesHold=premiseValues.every(designated), goalHolds=designated(goalValue);
   yield {n,atoms,model,system,relational,goalValue,goalHolds,premisesHold,premiseCount:premises.length,counterexample:premisesHold&&!goalHolds};
  }
 }
}
