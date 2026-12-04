import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generate,search,checkProof,atom,goalSequent,formatSequent,proofLines} from '../src/web/logic.js';
import {patterns} from '../src/web/problems.js';
import {parseProblem} from '../src/web/formula.js';

test('each generated pattern uses all its premises and has a short checked proof',()=>{
 const rules=new Set();let deadEnd=false;
 for(const source of patterns){
  const p=parseProblem(source),it=search(p),events=[];let s;
  while(!(s=it.next()).done)events.push(s.value);
  assert.equal(s.value.type,'done',source);
  assert.ok(checkProof(s.value.proof,p.premises));
  assert.ok(p.premises.length<=2);
  assert.deepEqual(s.value.proof.required,p.premises.map((_,i)=>'A'+(i+1)),source);
  assert.ok(s.value.ids.length>=4 && s.value.ids.length<=24,source);
  assert.ok(events.filter(e=>e.type==='open').length<=60,source);
  for(const l of proofLines(s.value.proof))rules.add(l.rule);
  const kept=new Set(s.value.ids);
  deadEnd ||= events.some(e=>e.type==='fail'&&!kept.has(e.id));
 }
 for(const op of ['∧','∨','↔','¬','→','∀','∃'])for(const r of ['I','E'])assert.ok(rules.has(op+r),op+r);
 assert.ok(deadEnd);
});
test('generated instances vary, respect the display budget, and expose only formulas',()=>{
 const examples=new Set();
 for(let seed=0;seed<750;seed++){
  const p=generate(seed);examples.add(goalSequent(p));
  const it=search(p);let s;while(!(s=it.next()).done){}
  assert.equal(s.value.type,'done',goalSequent(p));
  const compact=generate(seed,q=>goalSequent(q).length<=18);
  assert.ok(goalSequent(compact).length<=18);
  assert.deepEqual(Object.keys(compact).sort(),['goal','premises']);
 }
 assert.ok(examples.size>600);
});
test('goal has anonymous premises; branches and genuine premise citations keep their names',()=>{
 const p=parseProblem('P ↔ Q, ¬Q ⊢ ¬P');
 assert.equal(goalSequent(p),'P ↔ Q, ¬Q ⊢ ¬P');
 assert.equal(goalSequent(parseProblem('P ∨ ¬P')),'∅ ⊢ P ∨ ¬P');
 const it=search(p);let s=it.next(),refs=new Set();
 assert.equal(formatSequent(s.value.scope,s.value.formula),'A1: P ↔ Q, A2: ¬Q ⊢ ¬P');
 while(!s.done){if(s.value.type==='use')refs.add(s.value.ref);s=it.next()}
 assert.ok(refs.has('A1')&&refs.has('A2'));
});
test('even correctly formed citations cannot authorize an unlisted rule',()=>{
 const a=atom('P','a'), ax=parseProblem('forall x. P(x)').goal;
 const ref=(f,name='A1')=>({f,ref:name,kids:[]});
 assert.equal(checkProof({f:a,rule:'∀E',kids:[ref(ax)],term:'b'},[ax]),false);
 assert.equal(checkProof({f:ax,rule:'∀I',kids:[ref(a)],term:'a'},[a]),false);
 assert.equal(checkProof({f:a,rule:'⊥E',kids:[ref({kind:'bot'})]},[{kind:'bot'}]),false);
 assert.equal(checkProof(ref(a,'A2'),[a]),false);
});
test('bounded or unsupported search never claims success',()=>{
 for(const [p,n] of [[generate(41),1],[{premises:[],goal:atom('Q','a')},30]]){
  const it=search(p,n);let r;while(!(r=it.next()).done){}assert.equal(r.value.type,'limit')
 }
});
