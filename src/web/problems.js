import {parseProblem} from './formula.js';

// Uniform substitution in short valid sequents. None of these patterns supplies
// a derivation or a search trace; only the instantiated formulas reach the worker.
export const witnessExample='∃z (K(z) ∧ H(z)) ⊢ ∃z H(z)';
export const patterns = [
  '∃x (P(x) ∧ Q(x)) ⊢ ∃x Q(x)',
  '∀x (P(x) ∧ Q(x)) ⊢ ∀x Q(x)',
  '∀x (P(x) → Q(x)), ∃x P(x) ⊢ ∃x Q(x)',
  'P ∨ Q, ¬P ⊢ Q',
  'P ∨ Q ⊢ ¬P → Q',
  '¬(P ∨ Q) ⊢ ¬P ∧ ¬Q',
  '¬P ∧ ¬Q ⊢ ¬(P ∨ Q)',
  'P ∧ (Q ∨ R) ⊢ (P ∧ Q) ∨ (P ∧ R)',
  'P → R, Q → R ⊢ P ∨ Q → R',
  '(P ∧ Q) → R ⊢ P → Q → R',
  'P ↔ Q ⊢ ¬P ↔ ¬Q',
  'P ↔ Q, Q ↔ R ⊢ P ↔ R',
  'P ∨ Q, P ↔ Q ⊢ P ∧ Q',
  '¬(P ↔ Q), P ⊢ ¬Q',
  '¬P, P ↔ Q ⊢ ¬Q',
  '(P → Q) ∧ (Q → P) ⊢ P ↔ Q',
  '⊢ P ∨ ¬P',
  '⊢ ¬(P ∧ ¬P)',
  ...['∧','∨','↔'].map(op=>'P '+op+' Q ⊢ Q '+op+' P'),
  ...['P','P ∧ R','P ∨ R'].map(f=>'('+f+' → Q) ⊢ ¬Q → ¬('+f+')'),
  '(∀x P(x) ∨ Q), ¬Q ⊢ ∀x P(x)',
  '∀x P(x) ↔ Q, ¬Q ⊢ ¬(∀x P(x))',
  '∃x P(x) ∧ Q ⊢ Q ∧ ∃x P(x)',
  'P(a) → Q(a) ⊢ ¬Q(a) → ¬P(a)',
  'a = b ↔ Q, ¬Q ⊢ ¬(a = b)',
  'P ↔ (Q ∧ R), P ⊢ R ∧ Q',
  'P ↔ (Q ∨ R), Q ⊢ P',
  '(P ∨ Q) → R ⊢ (P → R) ∧ (Q → R)',
  'P ↔ Q, R ↔ Q ⊢ P ↔ R',
];

function random(seed) {
  return ()=>{seed=(seed+0x6D2B79F5)>>>0;let x=seed;x=Math.imul(x^(x>>>15),x|1);x^=x+Math.imul(x^(x>>>7),x|61);return ((x^(x>>>14))>>>0)/4294967296};
}
function shuffle(items,r){
  const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a;
}
export function generate(seed, fits=()=>true){
  const r=random(seed),[P,Q,R]=shuffle('PQRSTUVWHKL',r),[x,y]=shuffle('xyz',r),[a,b]=shuffle('abc',r);
  const names={P,Q,R,x,y,a,b};
  let shortest, shortestSize=Infinity;
  for(const schema of shuffle(patterns,r)){
    const p=parseProblem(schema.replace(/[PQRxyab]/g,s=>names[s]));
    if(fits(p,schema))return p;
    if(schema.length<shortestSize){shortest=p;shortestSize=schema.length}
  }
  return shortest;
}
