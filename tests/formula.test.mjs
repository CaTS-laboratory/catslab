import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseProblem,format,instance,equal} from '../src/web/formula.js';
import {search,proofLines,checkProof} from '../src/web/logic.js';
const read=s=>parseProblem(s).goal;
function run(src){const problem=parseProblem(src),it=search(problem);let s,events=[];while(!(s=it.next()).done)events.push(s.value);return {...s.value,events,problem}}
test('ASCII and Unicode input, terms, nested binders and right associative implications',()=>{
 const f=read('forall x y. R(f(x), y) -> (not Q(y) | x != y)');
 assert.ok(equal(read('not P or Q iff P implies Q'),read('(¬P ∨ Q) ↔ (P → Q)')));
 assert.ok(equal(f,read('∀u ∀v (R(f(u), v) → (¬Q(v) ∨ u ≠ v))')));
 assert.ok(equal(f,read(format(f))));assert.ok(equal(read('P -> Q -> R'),read('P -> (Q -> R)')));
 assert.deepEqual(parseProblem('P(a,b); Q(f(a)) |- R').premises.map(format),['P(a, b)','Q(f(a))']);
 for(const s of ['','forall . P','P(a,,b)','P ->','P, Q','P)junk','P |-|','P; |- Q'])assert.throws(()=>parseProblem(s),/column/);
});
test('substituting an instance does not capture a free variable',()=>{
 const f=instance(read('forall x. exists y. R(x,y)'),'y');
 assert.ok(equal(f,read('exists z. R(y,z)')));assert.ok(!equal(f,read('exists y. R(y,y)')));
});
test('set membership round-trips under quantifiers and has no implicit set axioms',()=>{
 const f=read('forall x. (x + 1) in a iff x notin f(x)');
 assert.ok(equal(f,read('∀z (z + 1 ∈ a ↔ ¬(z ∈ f(z)))')));
 assert.ok(equal(f,read(format(f))));
 assert.equal(format(read('not (b in a)')),'b ∉ a');
 assert.equal(run('a in b |- b in a').type,'limit');
});
test('set notation preserves grouping, arity, and the difference between a set and an empty context',()=>{
 for(const [typed,printed] of [
  ['x in a union b intersect empty','x ∈ a ∪ b ∩ ∅'],
  ['(a union b) intersect c = intersection(union(a,b),c)','(a ∪ b) ∩ c = (a ∪ b) ∩ c'],
  ['union(a,union(b,c)) != union(union(a,b),c)','a ∪ (b ∪ c) ≠ a ∪ b ∪ c'],
  ['x notin intersection(union(a,b))','x ∉ ⋂(a ∪ b)'],
  ['P(union(emptyset),intersection(a,b))','P(⋃∅, a ∩ b)'],
  ['forall x. (x ∈ ⋃a ∩ b) -> x in union(a)','∀x: x ∈ ⋃a ∩ b → x ∈ ⋃a']
 ]){
  const f=read(typed);assert.equal(format(f),printed);assert.ok(equal(f,read(printed)),typed);
 }
 assert.deepEqual(parseProblem('∅ ⊢ P'),parseProblem('⊢ P'));
 assert.deepEqual(parseProblem('∅ ∈ a ⊢ P').premises,[read('empty in a')]);
 for(const invalid of ['∅','a ∩ b','union(a,b)','∀empty P(empty)','a ∪ = b','x ∈ intersection()','x ∈ union(a,b,c)'])assert.throws(()=>read(invalid));
});
test('set terms can instantiate proof rules without silently introducing set axioms',()=>{
 for(const term of ['∅','a ∪ (b ∩ ∅)','⋃∅','⋂(a ∪ b)']){
  const r=run('∀x P(x) ⊢ P('+term+')');assert.equal(r.type,'done');assert.ok(checkProof(r.proof,r.problem.premises));
 }
 assert.equal(run('c ∈ a ∩ b ⊢ c ∈ a').type,'limit');
 assert.equal(run('∅ ⊢ ⋃∅ = ∅').type,'limit');
});
test('unused premises, nested discharge and a closed conclusion have different dependencies',()=>{
 const r=run('Z, P |- Q -> (P & Q)');assert.equal(r.type,'done');assert.deepEqual(r.proof.required,['A2']);
 const lines=proofLines(r.proof);assert.deepEqual(lines.find(l=>l.rule==='∧I').required,['A2','H1']);assert.deepEqual(lines.at(-1).discharged,['H1']);
 assert.deepEqual(run('P -> (Q -> P)').proof.required,[]);
 const wrong=structuredClone(r.proof);wrong.required=['A1'];assert.equal(checkProof(wrong,r.problem.premises),false);
});
test('case assumptions have distinct branch scopes and both are discharged',()=>{
 const r=run('P | Q, P -> R, Q -> R |- R'),p=r.proof;assert.equal(p.rule,'∨E');assert.deepEqual(p.required,['A1','A2','A3']);
 const [left,right]=p.bind;assert.ok(p.kids[0].required.includes(left.name));assert.ok(!p.kids[0].required.includes(right.name));assert.ok(p.kids[1].required.includes(right.name));
 const corrupted=structuredClone(p);corrupted.kids[0]=p.kids[1];assert.equal(checkProof(corrupted,r.problem.premises),false);
});
test('first-order rules instantiate quantifiers without adding equality or falsum rules',()=>{
 for(const s of ['P | not P','(P <-> Q) -> (Q -> P)','(forall x. P(x)) & Q |- forall y. P(y)','a=b, (a=b -> P(a)) |- P(a)','forall x. P(x) |- P(a)','P(a) |- exists x. P(x)']){
  const r=run(s);assert.equal(r.type,'done',s);assert.ok(checkProof(r.proof,r.problem.premises));
 }
 for(const s of ['⊢ a=a','⊢ ⊤','⊥ ⊢ Q','a=b, P(f(a)) |- P(f(b))','P -> Q'])assert.equal(run(s).type,'limit',s);
 assert.ok(!equal(read('¬P'),read('P → ⊥')));
});
test('every child connection inherits a declared parent rule, including elimination views',()=>{
 const r=run('P, P → Q ⊢ P ∧ Q'),attempt=new Map(),edges=new Map();
 for(const e of r.events){if(e.type==='try')attempt.set(e.id,e.rule);if((e.type==='open'||e.type==='use')&&e.parent!==null){assert.ok(attempt.get(e.parent));edges.set(e.id,attempt.get(e.parent))}if(e.type==='close')for(const child of e.children)assert.equal(edges.get(child),e.rule)}
});

test('infix terms preserve precedence, grouping and legacy spellings through display and re-entry',()=>{
 for(const [typed,expected] of [
  ['P(a+b*c,(a+b)·c)','P(add(a,mul(b,c)),mul(add(a,b),c))'],
  ['((a + b)) * c = a × (b * c)','mul(add(a,b),c) = mul(a,mul(b,c))'],
  ['a+b+c = a+(b+c)','add(add(a,b),c) = add(a,add(b,c))'],
  ['∀n (n + 12 ≠ 0 → P(2*n))','∀n (add(n,12) != zero → P(mul(s(s(zero)),n)))'],
  ['(P ∧ (Q ∨ R)) → ((x + y) = z)','(P ∧ (Q ∨ R)) → add(x,y) = z']
 ]){
  const f=read(typed);assert.ok(equal(f,read(expected)),typed);assert.ok(equal(f,read(format(f))),format(f));
 }
 assert.equal(format(read('mul(add(a,b),c) = add(d,add(e,f))')),'(a + b) × c = d + (e + f)');
 assert.equal(format(read('s(s(zero)) != zero')),'2 ≠ 0');
 for(const s of ['0','∀0 P(0)','∀zero P(zero)','x + y','x + = 0','P(3 × )','101 = 0'])assert.throws(()=>read(s));
});
test('minus preserves unary scope, subtraction grouping, and ASCII logic operators',()=>{
 for(const [typed,prefix,printed] of [
  ['-u*v+x-y=z','sub(add(mul(neg(u),v),x),y)=z','−u × v + x − y = z'],
  ['-(u-v)=-u-v','neg(sub(u,v))=sub(neg(u),v)','−(u − v) = −u − v'],
  ['u−(v-w)=u-v-w','sub(u,sub(v,w))=sub(sub(u,v),w)','u − (v − w) = u − v − w'],
  ['P(u--v,--2)','P(sub(u,neg(v)),neg(neg(2)))','P(u − (−v), −(−2))'],
  ['P(-v)->Q(v+-u)','P(neg(v)) → Q(add(v,neg(u)))','P(−v) → Q(v + (−u))'],
  ['(u+v)-w = x','sub(add(u,v),w)=x','u + v − w = x'],
 ]){
  const f=read(typed);assert.ok(equal(f,read(prefix)),typed);
  assert.equal(format(f),printed);assert.ok(equal(f,read(printed)),printed);
 }
 const p=parseProblem('P(-v)<->Q(v)|-P(−v)');
 assert.deepEqual(p.premises,[read('P(neg(v)) ↔ Q(v)')]);
 assert.ok(equal(p.goal,read('P(neg(v))')));
 for(const s of ['-P','u - = v','P(-)','∀-v P(v)'])assert.throws(()=>read(s));
});
test('zero and compound arithmetic terms can instantiate quantified proofs, without evaluation',()=>{
 for(const term of ['0','(2 + x) * 3','-(a - b)']){
  const r=run('∀y P(y) ⊢ P('+term+')');
  assert.equal(r.type,'done');assert.ok(checkProof(r.proof,r.problem.premises));
 }
 assert.equal(run('⊢ 2 + 2 = 4').type,'limit');
 assert.equal(run('⊢ v - v = 0').type,'limit');
});

test('natural coefficients and juxtaposition survive formatting, binders and substitution',()=>{
 for(const [typed,prefix] of [
  ['2(u+v) = 2v + 2u','scale(2,add(u,v)) = add(scale(2,v),scale(2,u))'],
  ['a(bv) = (a × b)v','scale(a,scale(b,v)) = scale(mul(a,b),v)'],
  ['P(-(2v),(a + b)(u - v), length displacement)','P(neg(scale(2,v)),scale(add(a,b),sub(u,v)),scale(length,displacement))'],
  [String.raw`∀j (j \in \mathbb N → jx = j(x) )`,'∀j (j ∈ ℕ → scale(j,x) = scale(j,x))'],
  ['∀av P(av)','∀z P(z)'],
 ]){
  const f=read(typed);assert.ok(equal(f,read(prefix)),typed);
  assert.ok(equal(f,read(format(f))),format(f));
 }
 const p=parseProblem(String.raw`c \in \mathbb{N}; P(vector) |- c(u+v) = c u + cv`);
 assert.ok(equal(p.goal,read('scale(c,add(u,v)) = add(scale(c,u),scale(c,v))')));
 assert.equal(format(p.premises[1]),'P(vector)');
 const scoped=parseProblem('∀s (s ∈ ℕ → sv = s(v)); R(s(x)) ⊢ R(1)');
 assert.equal(format(scoped.premises[1]),'R(s(x))');
 assert.equal(format(scoped.goal),'R(1)');
 const inst=instance(read('∀v P(av)'),read('R(u + w)').args[0]);
 assert.ok(equal(inst,read('P(scale(a,add(u,w)))')));
 assert.equal(run('⊢ 2v = v + v').type,'limit');
});

test('quantifier punctuation separates binders from bodies without changing scope',()=>{
 for(const [typed,printed] of [
  ['forall v, v - v = 0','∀v: v − v = 0'],
  ['forall x y. exists z: R(x,y,z)','∀x y: ∃z: R(x, y, z)'],
  ['(forall x P(x)) -> Q','(∀x: P(x)) → Q'],
  ['forall x: P(x) -> Q','∀x: P(x) → Q'],
  ['not (exists x, R(x) & P(x))','¬(∃x: R(x) ∧ P(x))']
 ]){
  const f=read(typed);assert.equal(format(f),printed);assert.ok(equal(f,read(printed)),typed);
 }
 const p=parseProblem('∀x, P(x), ∃y: Q(y) ⊢ R');
 assert.deepEqual(p.premises,[read('∀x P(x)'),read('∃y Q(y)')]);
 assert.equal(parseProblem('∀x P, Q ⊢ Q').premises.length,2);
 for(const s of ['∀x:', '∃x,', '∀: P', '∀x, , P'])assert.throws(()=>read(s));
});
