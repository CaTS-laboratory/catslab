// Terms are names or finite function applications. Binders carry their actual
// variable; equality of formulas compares bound occurrences up to renaming.
export const atom=(name,...args)=>({kind:'atom',name,args});
export const binary=(kind,left,right)=>({kind,left,right});
export const quant=(kind,variable,body)=>({kind,variable,body});
export const bot={kind:'bot'}, top={kind:'top'};
const binder=f=>f.kind==='all'||f.kind==='some';
export const variable=f=>f.variable??'x';
export const argsOf=f=>f.args??(f.term==null?[]:[f.term]);
const termOperators={'∪':{fn:'union',rank:1},'∩':{fn:'intersection',rank:2},'+':{fn:'add',rank:3},'−':{fn:'sub',rank:3},'×':{fn:'mul',rank:4}};
const infixTerms=new Map(Object.entries(termOperators).map(([symbol,{fn,rank}])=>[fn,{symbol,rank}]));
const prefixSymbols=new Map([['union','⋃'],['intersection','⋂'],['neg','−']]);
const numeralLimit=100;
// Separate adjacent operators visually: u + (−v), u − (−v), and −(−v).
function afterOperator(t,min){
 const text=printTerm(t,min);
 return t.fn==='neg'&&t.args.length===1?'('+text+')':text;
}
function printTerm(t,min){
 if(typeof t==='string')return t;
 if(t.fn==='s'&&t.args.length===1){
  let n=0,base=t;
  while(base?.fn==='s'&&base.args.length===1){n++;base=base.args[0]}
  if(base==='0'&&n<=numeralLimit)return String(n);
 }
 if(t.fn==='scale'&&t.args.length===2){
  const [n,v]=t.args;
  const left=printTerm(n,Infinity),right=afterOperator(v,Infinity);
  // A thin space keeps adjacent names distinct on copy/paste. Parentheses
  // preserve nested actions: a(bv) and (ab)v are different term trees.
  return (n?.fn==='scale'?'('+left+')':left)+(id.test(left)?' ':'')+(v?.fn==='scale'?'('+right+')':right);
 }
 if(prefixSymbols.has(t.fn)&&t.args.length===1){
  const [a]=t.args;return prefixSymbols.get(t.fn)+(a?.fn==='scale'?'('+termText(a)+')':afterOperator(a,Infinity));
 }
 const op=infixTerms.get(t.fn);
 if(op&&t.args.length===2){
  const {rank,symbol}=op,[a,b]=t.args;
  // Keep the two copies visible in expressions such as (u + v) + (u + v).
  const leftRank=a?.fn===t.fn&&termEqual(a,b)?rank+1:rank;
  const text=printTerm(a,leftRank)+' '+symbol+' '+afterOperator(b,rank+1);
  return rank<min?'('+text+')':text;
 }
 return t.fn+'('+t.args.map(termText).join(', ')+')';
}
export const termText=t=>printTerm(t,0);
function termKey(t,env){if(typeof t!=='string')return ['fn',t.fn,...t.args.map(a=>termKey(a,env))];const i=env.lastIndexOf(t);return i===-1?['free',t]:['bound',env.length-1-i]}
function structure(f,env=[]){
  if(f.kind==='atom')return ['atom',f.name,...argsOf(f).map(t=>termKey(t,env))];
  if(f.kind==='not')return ['not',structure(f.body,env)];
  if(binder(f))return [f.kind,structure(f.body,[...env,variable(f)])];
  if(!f.left)return [f.kind];
  return [f.kind,structure(f.left,env),structure(f.right,env)];
}
export const key=f=>JSON.stringify(structure(f));
export const equal=(a,b)=>!!a&&!!b&&key(a)===key(b);
export const termEqual=(a,b)=>JSON.stringify(termKey(a,[]))===JSON.stringify(termKey(b,[]));
function termNames(t){return typeof t==='string'?[t]:t.args.flatMap(termNames)}
export function termsIn(f,bound=[]){
  if(f.kind==='not')return termsIn(f.body,bound);
  if(binder(f))return termsIn(f.body,[...bound,variable(f)]);
  if(f.left)return [...termsIn(f.left,bound),...termsIn(f.right,bound)];
  const collect=t=>[...(termNames(t).some(n=>bound.includes(n))?[]:[t]),...(typeof t==='string'?[]:t.args.flatMap(collect))];
  return f.kind==='atom'?argsOf(f).flatMap(collect):[];
}
export const freeNames=f=>termsIn(f).flatMap(termNames);
function allNames(f){return f.kind==='not'?allNames(f.body):binder(f)?[variable(f),...allNames(f.body)]:f.left?[...allNames(f.left),...allNames(f.right)]:freeNames(f)}
export function fresh(forms){const used=new Set(forms.flatMap(allNames));let k='k';while(used.has(k))k+='′';return k}
export function rewrite(f,from,to){
  if(f.kind==='not')return neg(rewrite(f.body,from,to));
  if(binder(f)){
    let v=variable(f),b=f.body;
    if(termNames(from).includes(v))return f;
    if(termNames(to).includes(v)){const w=fresh([f,atom('_',from,to)]);b=rewrite(b,v,w);v=w}
    return quant(f.kind,v,rewrite(b,from,to));
  }
  if(f.left)return binary(f.kind,rewrite(f.left,from,to),rewrite(f.right,from,to));
  function sub(t){if(termEqual(t,from))return to;return typeof t==='string'?t:{fn:t.fn,args:t.args.map(sub)}}
  return f.kind==='atom'?atom(f.name,...argsOf(f).map(sub)):f;
}
export const instance=(q,t)=>rewrite(q.body,variable(q),t);
export const neg=body=>({kind:'not',body});
const precedence={iff:1,imp:2,or:3,and:4,atom:7,top:7,bot:7};
// Membership is a binary predicate, just like a user-defined relation.
// The symbols change how it is written, not the rules available to prove it.
const relations=new Map([['=','='],['≠','≠'],['∈','∈'],['∉','∉'],['in','∈'],['notin','∉']]);
export function format(f,at=0){
  if(f.kind==='atom'){const a=argsOf(f);return f.name==='='||f.name==='∈'?a.map(termText).join(' '+f.name+' '):f.name+(a.length?'('+a.map(termText).join(', ')+')':'')}
  if(f.kind==='top'||f.kind==='bot')return f.kind==='top'?'⊤':'⊥';
  if(binder(f)){
    const vars=[variable(f)];let body=f.body;
    while(body.kind===f.kind){vars.push(variable(body));body=body.body}
    const s=(f.kind==='all'?'∀':'∃')+vars.join(' ')+': '+format(body);
    return at>0?'('+s+')':s;
  }
  if(f.kind==='not'){
    if(f.body.kind==='atom'&&(f.body.name==='='||f.body.name==='∈'))return argsOf(f.body).map(termText).join(f.body.name==='='?' ≠ ':' ∉ ');
    return '¬'+format(f.body,6);
  }
  const p=precedence[f.kind],op={and:'∧',or:'∨',imp:'→',iff:'↔'}[f.kind];
  const s=format(f.left,p+(f.kind==='imp'||f.kind==='iff'?1:0))+' '+op+' '+format(f.right,p+(f.kind==='imp'?0:1));
  return p<at?'('+s+')':s;
}
const wordOps={forall:'∀',exists:'∃',and:'∧',or:'∨',not:'¬',implies:'→',iff:'↔',true:'⊤',false:'⊥',
 empty:'∅',emptyset:'∅',union:'∪',intersect:'∩',intersection:'∩'};
const ops={'-':'−','/\\':'∧','\\/':'∨','<->':'↔','<=>':'↔','->':'→','=>':'→','|-':'⊢','&&':'∧','||':'∨','&':'∧','|':'∨','!':'¬','~':'¬','!=':'≠'};
const id=/^[\p{L}_][\p{L}\p{N}_'′]*$/u;
export function parseProblem(input){
  const re=/\\mathbb\s*(?:\{N\}|N(?![a-zA-Z]))|\\in(?![a-zA-Z])|\s+|\/\\|\\\/|<->|<=>|->|=>|\|-|&&|\|\||!=|[0-9]+|[()=≠,.;&|!~∀∃⊤⊥∧∨→↔¬⊢]|[\p{L}_][\p{L}\p{N}_'′]*|./gu,tokens=[];
  if(input.length>1800)throw Error('Please use at most 1,800 characters.');
  for(const m of input.matchAll(re))if(!/^\s+$/u.test(m[0]))tokens.push({s:m[0].startsWith('\\mathbb')?'ℕ':m[0]==='\\in'?'∈':Object.hasOwn(ops,m[0])?ops[m[0]]:Object.hasOwn(wordOps,m[0])?wordOps[m[0]]:m[0],at:m.index});
  if(tokens.length>450)throw Error('Too many symbols for one search (maximum 450).');
  // A leading parenthesis can group a formula or the left term of an
  // equation. Index its closing token once, without backtracking.
  const closes=new Map(),stack=[];
  tokens.forEach(({s},j)=>{if(s==='(')stack.push(j);if(s===')'&&stack.length)closes.set(stack.pop(),j)});
  const operandStart=s=>s==='('||s==='∅'||(/^\d+$/.test(s))||(s!=null&&id.test(s)&&!relations.has(s));
  let i=0,numeralCost=0;const peek=()=>tokens[i]?.s;
  const err=msg=>{throw new SyntaxError(msg+' (column '+((tokens[i]?.at??input.length)+1)+').')};
  const take=s=>{if(peek()===s){i++;return true}return false};
  const want=s=>{if(!take(s))err('Expected “'+s+'”')};
  const name=()=>{if(!peek()||!id.test(peek()))err('Expected a name');return tokens[i++].s};
  const termOp=s=>s==='*'||s==='·'?'×':s;
  const isTermOp=s=>Object.hasOwn(termOperators,termOp(s));
  const binderName=()=>{if(peek()==='ℕ')err('The natural numbers form a set; choose a variable name');if(peek()==='∅')err('The empty set is a constant; choose a variable name');if(peek()==='zero'||/^[0-9]+$/.test(peek()))err('A number is a constant; choose a variable name');return name()};
  function primary(){
    if(take('−'))return {fn:'neg',args:[primary()]};
    if(take('(')){const t=term();want(')');return t}
    if(take('∅'))return '∅';
    if(peek()==='⋃'||peek()==='⋂'){
      const fn=tokens[i++].s==='⋃'?'union':'intersection';
      return {fn,args:[primary()]};
    }
    // The keyboard spellings union(a,b) and intersection(a,b) also work
    // as infix operators. One argument denotes a union/intersection of a family.
    if(peek()==='∪'||peek()==='∩'){
      const {fn}=termOperators[tokens[i++].s];
      if(!take('('))return {fn,args:[primary()]};
      const args=[term()];if(take(','))args.push(term());want(')');return {fn,args};
    }
    if(/^[0-9]+$/.test(peek())){
      const n=Number(peek());
      if(n>numeralLimit)err('Use a numeral from 0 to '+numeralLimit);
      if((numeralCost+=n)>450)err('Too many successor steps in these numerals');
      i++;let t='0';for(let j=0;j<n;j++)t={fn:'s',args:[t]};return t;
    }
    const n=name();
    const explicitGap=input[tokens[i]?.at-1]===' ';
    if(peek()==='('&&explicitGap)return n;
    if(!take('('))return n==='zero'?'0':n;
    const args=[];if(!take(')')){do{args.push(term())}while(take(','));want(')')}return {fn:n,args,call:true};
  }
  function termTail(a,min){
    while(true){
      if(operandStart(peek())&&5>=min){a={fn:'scale',args:[a,term(6)]};continue}
      if(!isTermOp(peek()))break;
      const {fn,rank}=termOperators[termOp(peek())];if(rank<min)break;
      i++;a={fn,args:[a,term(rank+1)]};
    }return a;
  }
  function term(min=0){return termTail(primary(),min)}
  function unary(){
    if(take('¬'))return neg(unary());
    if(peek()==='∀'||peek()==='∃'){
      const k=tokens[i++].s==='∀'?'all':'some',vars=[binderName()];
      // A colon or dot terminates a list of names. Also accept a comma
      // immediately after a binder; later commas still separate premises.
      let j=i;while(tokens[j]&&id.test(tokens[j].s))j++;
      if(['.',':'].includes(tokens[j]?.s))while(i<j)vars.push(binderName());
      let b=(take(':')||take('.')||take(','))?formula(0):unary();for(const v of vars.reverse())b=quant(k,v,b);return b;
    }
    if(peek()==='('){
      const following=tokens[closes.get(i)+1]?.s;
      if(!relations.has(following)&&!isTermOp(following)&&!operandStart(following)){i++;const f=formula(0);want(')');return f}
    }
    if(take('⊤'))return top;if(take('⊥'))return bot;
    const head=peek(),a=primary(),t=termTail(a,0);
    if(relations.has(peek())){
      const op=relations.get(tokens[i++].s),f=atom(op==='='||op==='≠'?'=':'∈',t,term());
      return op==='≠'||op==='∉'?neg(f):f;
    }
    if(!id.test(head)||a==='0'||a==='ℕ'||a!==t)err('A term needs a relation such as = or ∈');
    return typeof t==='string'?atom(t):atom(t.fn,...t.args);
  }
  const infix={'∧':['and',4],'∨':['or',3],'→':['imp',2],'↔':['iff',1]};
  function formula(min){let a=unary();
    while(Object.hasOwn(infix,peek())){const [k,p]=infix[peek()];if(p<min)break;i++;a=binary(k,a,formula(p+(k==='imp'?0:1)))}return a;
  }
  if(!tokens.length)err('Enter a formula');
  const premises=[];
  // The Goal line prints ∅ to the left of ⊢ when there are no premises.
  // In any other position ∅ is a term (for example ∅ ∈ a ⊢ P).
  if(peek()==='∅'&&tokens[i+1]?.s==='⊢')i++;
  if(!take('⊢')){
    let f=formula(0);
    if(i===tokens.length)return resolveJuxtaposition(premises,f);
    while(peek()===','||peek()===';'){i++;premises.push(f);f=formula(0)}
    if(peek()!=='⊢')err('Expected a connective or a turnstile (|-)');
    i++;premises.push(f);
  }
  const goal=formula(0);if(i!==tokens.length)err('Unexpected “'+peek()+'”');return resolveJuxtaposition(premises,goal);
}

// Resolve compact input only in term position. A bound scalar's notation
// stays inside its scope; for example it cannot turn Peano's s(x) into a
// scalar action in an unrelated premise. Printed thin spaces are unambiguous.
function resolveJuxtaposition(premises,goal){
 const usual=n=>/^[abkmnpqr]$/.test(n);
 function coefficients(f,names){
  if(f.kind==='and'){coefficients(f.left,names);coefficients(f.right,names)}
  if(f.kind==='atom'&&f.name==='∈'&&f.args[1]==='ℕ'&&typeof f.args[0]==='string')names.add(f.args[0]);
  return names;
 }
 function resolve(f,names,bound){
  if(binder(f)){
   const local=new Set(names);local.delete(f.variable);
   return {...f,body:resolve(f.body,local,new Set(bound).add(f.variable))};
  }
  if(f.kind==='not')return neg(resolve(f.body,names,bound));
  if(f.left)return binary(f.kind,resolve(f.left,names,bound),resolve(f.right,f.kind==='imp'?coefficients(f.left,new Set(names)):names,bound));
  function term(t){
   if(typeof t==='string'){
    if(!bound.has(t)&&/^[a-z][a-z]$/.test(t)&&(names.has(t[0])||(usual(t[0])&&/[uvw]/.test(t[1]))))return {fn:'scale',args:[t[0],t[1]]};
    return t;
   }
   const args=t.args.map(term);
   if(t.call&&args.length===1&&(names.has(t.fn)||(usual(t.fn)&&args[0]?.fn==='scale')))return {fn:'scale',args:[t.fn,args[0]]};
   return {fn:t.fn,args};
  }
  return f.kind==='atom'?atom(f.name,...f.args.map(term)):f;
 }
 const names=new Set();premises.forEach(f=>coefficients(f,names));
 const read=f=>resolve(f,names,new Set());
 return {premises:premises.map(read),goal:read(goal)};
}
