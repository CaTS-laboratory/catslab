import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startTableau} from '../../src/cats/tableau.js';
import {availableChallenges} from '../../src/cats/challenges.js';
import {tourRotation,tourStops} from '../../src/cats/tour.js';
import {uprightTableauLayout} from '../../src/web/proof-layout.js';

function prove(formula,options){
 const tableau=startTableau(formula,options);
 do{tableau.advance();}while(tableau.state.status==='running');
 return tableau.state;
}

test('a tableau exposes numbered rule steps and closes both alternatives',()=>{
 const t=startTableau('p ∨ q, ¬p ⊨ q');
 assert.equal(t.state.status,'ready');
 assert.deepEqual(t.state.nodes.map(n=>n.rule),['Premise','Premise','Test conclusion']);
 t.advance();
 assert.equal(t.state.nodes.length,5);
 assert.equal(t.state.nodes[3].parent,t.state.nodes[4].parent);
 const s=prove('p ∨ q, ¬p ⊨ q');
 assert.equal(s.status,'valid');
 assert.equal(s.closed,2);
 const closures=s.nodes.filter(n=>n.type==='closed');
 assert.equal(closures.length,2);
 for(const node of closures){
  const ancestors=new Set();
  for(let i=node.parent;i;i=s.nodes[i-1].parent)ancestors.add(i);
  assert.ok(node.refs.length>=2&&node.refs.every(i=>ancestors.has(i)));
 }
});

test('modal properties close just the branches they constrain',()=>{
 for(const [f,frame] of [['□p → p','t'],['□p → ◇p','d'],['p → □◇p','kb'],['□p → □□p','k4'],['◇p → □◇p','k5']]){
  assert.equal(prove(f,{frame}).status,'valid',frame);
  assert.equal(prove(f,{frame:'k'}).status,'countermodel',frame);
 }
 assert.equal(prove('□(p → q) → (□p → □q)').status,'valid');
 assert.equal(prove('□p, □(p → q) ⊨ □q',{system:'lp'}).status,'countermodel');
 assert.equal(prove('(◇p ∧ ◇q) → ◇(p ∧ q)',{frame:'s5'}).status,'countermodel');
});

test('LP, FDE, AC and relevant B retain their own semantics',()=>{
 assert.equal(prove('p, ¬p ⊨ q').status,'valid');
 for(const system of ['lp','fde']){
  const s=prove('p, ¬p ⊨ q',{system});
  assert.equal(s.status,'countermodel');
  assert.deepEqual(s.model.model.values.p,[[1,1]]);
 }
 assert.equal(prove('p ∨ ¬p',{system:'lp'}).status,'valid');
 assert.equal(prove('p ∨ ¬p',{system:'fde'}).status,'countermodel');
 assert.equal(prove('p → p',{system:'ac'}).status,'valid');
 assert.equal(prove('p ⊨ p ∨ q',{system:'ac'}).status,'countermodel');
 assert.equal(prove('p → p',{system:'relevance'}).status,'valid');
 assert.equal(prove('¬¬p → p',{system:'relevance'}).status,'valid');
 assert.equal(prove('p → (q → q)',{system:'relevance'}).status,'countermodel');
 assert.equal(prove('p, p → q ⊨ q',{system:'relevance'}).status,'valid');
});

test('world and step limits leave the result inconclusive',()=>{
 assert.equal(prove('□p → □□p',{maxWorlds:1}).status,'inconclusive');
 assert.equal(prove('p → p',{maxSteps:1}).status,'inconclusive');
 assert.throws(()=>startTableau('□p',{system:'relevance'}),/Choose a modal frame/);
 assert.throws(()=>startTableau('p → (p → p)',{system:'ac'}),/analytic containment/);
});

test('each guided example reaches its advertised result',()=>{
 for(const stop of tourStops){
  const challenge=availableChallenges(stop.system,stop.frame).find(c=>c.id===stop.id);
  assert.ok(challenge,stop.id);
  const result=prove(challenge.formula,stop);
  const label=[stop.id,stop.system,stop.frame].join(' / ');
  assert.equal(result.status,stop.outcome,label);
  if(stop.minClosed)assert.ok(result.closed>=stop.minClosed,label);
 }
});

test('the tour starts with a wide tableau and randomizes without replacement',()=>{
 const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 const draw=tourRotation(seeded(37)),n=tourStops.length;
 const first=Array.from({length:n},draw),second=Array.from({length:n},draw);
 const key=({stop})=>[stop.id,stop.system,stop.frame].join('/');
 assert.ok(first[0].stop.minClosed>0);
 assert.equal(new Set(first.map(key)).size,n);
 assert.equal(new Set(second.map(key)).size,n);
 assert.deepEqual(first.map(item=>item.number),Array.from({length:n},(_,i)=>i+1));
 assert.notEqual(key(first.at(-1)),key(second[0]));
 assert.notDeepEqual(first.map(key),second.map(key));
 assert.ok(new Set(first.slice(0,8).map(item=>item.stop.system)).size>1);
});

test('the same advanced inference can separate two logics',()=>{
 const formula=(id,system,frame)=>availableChallenges(system,frame).find(c=>c.id===id).formula;
 assert.equal(prove(formula('irrelevant-excluded-middle','lp','none'),{system:'lp',frame:'none'}).status,'valid');
 assert.equal(prove(formula('relevant-chain','relevance','none'),{system:'relevance'}).status,'valid');
 assert.equal(prove(formula('ac-distributivity','ac','none'),{system:'ac'}).status,'valid');
 assert.equal(prove(formula('ac-absorption','classical','none'),{frame:'none'}).status,'valid');
});

test('an upright tableau keeps line spacing as it grows above the floor',()=>{
 const root={id:0,kids:[]};let tail=root;
 for(let id=1;id<=1800;id++){
  const child={id,kids:[]};tail.kids.push(child);tail=child;
 }
 const {positions,floor}=uprightTableauLayout(root);
 assert.equal(positions.size,1801);
 assert.ok(floor<positions.get(0).y);
 assert.ok(Math.abs(positions.get(1).y-positions.get(0).y-.62)<1e-9);
 assert.ok(Math.abs(positions.get(1800).y-positions.get(1799).y-.62)<1e-9);
 assert.ok(positions.get(1800).y>positions.get(0).y+1000);
});
