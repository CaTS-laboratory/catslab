import {test} from 'node:test';import assert from 'node:assert/strict';import {parse,evaluate,candidates,parseQuery,traceCandidate,explainModel} from '../../src/cats/modal.js';
test('box and diamond obey arbitrary Kripke semantics, including vacuity',()=>{const m={edges:[[false,false],[false,false]],values:{p:[false,true]}};assert.equal(evaluate(parse('[]p'),m),true);assert.equal(evaluate(parse('<>p'),m),false);m.edges[0][1]=true;assert.equal(evaluate(parse('<>p'),m),true)});
test('countermodel to T exists without reflexivity',()=>{assert.ok([...candidates(parse('[]p -> p'),1)].some(c=>c.counterexample))});
test('K axiom has no countermodel through two worlds',()=>{assert.ok(![...candidates(parse('[](p -> q) -> ([]p -> []q)'),2)].some(c=>c.counterexample))});
test('parser fails invalid input and enforces precedence',()=>{assert.throws(()=>parse('p @ q'));assert.equal(parse('p -> q -> r').b.op,'imp');assert.throws(()=>[...candidates(parse('p & q & r & s'),1)])});

function witness(system,text,frame='none',maxWorlds=2){
 for(const candidate of candidates(parseQuery(text,system),maxWorlds,{system,frame}))
  if(candidate.counterexample)return candidate;
}

test('LP allows a glut without explosion, while FDE also allows truth gaps',()=>{
 assert.equal(witness('classical','p, ¬p ⊨ q'),undefined);
 const lp=witness('lp','p, ¬p ⊨ q');
 assert.deepEqual(lp.model.values.p[0],[1,1]);
 assert.equal(lp.premisesHold,true);
 assert.equal(lp.goalHolds,false);
 assert.equal(witness('lp','p ∨ ¬p'),undefined);
 assert.deepEqual(witness('fde','p ∨ ¬p').model.values.p[0],[0,0]);
});

test('AC uses an undefined coordinate to block addition of an unrelated atom',()=>{
 const ac=witness('ac','p → (p ∨ q)');
 assert.deepEqual(ac.goalValue,[2,0]);
 assert.equal(ac.premisesHold,true);
 assert.equal(traceCandidate(ac)[1].alternatives,9);
 assert.equal(witness('fde','p ⊨ p ∨ q'),undefined);
 assert.equal(witness('ac','p ∧ q ⊨ p'),undefined);
 assert.throws(()=>witness('ac','p → (q → p)'),/no nested/);
});

test('relevant B uses the star for negation and non-normal triples for nested arrows',()=>{
 const clash=witness('relevance','p, ¬p ⊨ q');
 assert.deepEqual(clash.model.star,[1,0]);
 assert.equal(clash.model.values.p[0],true);
 assert.equal(clash.model.values.p[1],false);
 assert.equal(witness('relevance','p → p'),undefined);
 const irrelevant=witness('relevance','p → (q → q)');
 assert.equal(irrelevant.n,2);
 assert.deepEqual(irrelevant.model.relation[0],[[0,0],[1,1]]);
 assert(irrelevant.model.relation[1].some(([u,v])=>u!==v));
});

test('modal frame restrictions affect countermodels without changing the truth system',()=>{
 assert(witness('classical','□p → p','k'));
 assert.equal(witness('classical','□p → p','t'),undefined);
 assert(witness('classical','p → □◇p','t'));
 assert.equal(witness('classical','p → □◇p','ktb'),undefined);
 assert(witness('classical','◇p → □◇p','s4'));
 assert.equal(witness('classical','◇p → □◇p','s5'),undefined);
 assert.equal(witness('classical','□p, □(p → q) ⊨ □q','t'),undefined);
 assert(witness('lp','□p, □(p → q) ⊨ □q','t'));
});

test('formula nodes follow the worlds in an actual relevant countermodel',()=>{
 const goal=parse('p → (q → q)');
 const example=witness('relevance','p → (q → q)');
 const explain=explainModel(example);
 const root=explain(goal);
 assert.equal(root.formula,'p → (q → q)');
 assert.equal(root.value,false);
 const nested=root.children.find(child=>child.role==='Consequent');
 assert.equal(nested.world,1);
 const arrow=explain(nested.ast,nested.world);
 assert.equal(arrow.formula,'q → q');
 assert.deepEqual(arrow.children.map(child=>[child.world,explain(child.ast,child.world).value]),[[1,true],[0,false]]);
 assert(arrow.children.every(child=>child.decisive));
});

 test('a modal node links to the accessible world that makes its formula fail',()=>{
 const {goal}=parseQuery('□p');
 const example=witness('classical','□p','t',1);
 const explain=explainModel(example);
 const root=explain(goal);
 assert.equal(root.value,false);
 assert.deepEqual(root.children.map(child=>[child.world,child.decisive,explain(child.ast,child.world).formula]),[[0,true,'p']]);
});
