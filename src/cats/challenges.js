// Classical frame correspondences: Kripke (1963); Blackburn, de Rijke & Venema, Modal Logic, ch. 3.
export const challenges = [
 {id:'transitivity', name:'Does necessity repeat? (4)', formula:'□p → □□p', prompt:'Find a world where p is necessary, but it is not necessary that p is necessary.', hint:'Look for a two-step trip to a world where p is false, without a direct link from the start.'},
 {id:'reflexivity', name:'Does necessity imply truth? (T)', formula:'□p → p', prompt:'Can p hold in every accessible world but fail in the starting world?', hint:'A world need not be accessible from itself.'},
 {id:'seriality', name:'Does necessity imply possibility? (D)', formula:'□p → ◇p', prompt:'Can p be necessary without being possible?', hint:'Try a starting world with no successors.'},
 {id:'symmetry', name:'Can possibility see back? (B)', formula:'p → □◇p', prompt:'If p holds here, does every accessible world have access to a p-world?', hint:'A link from the starting world need not have a return link.'},
 {id:'euclidean', name:'Is possibility necessarily possible? (5)', formula:'◇p → □◇p', prompt:'Can one accessible world make p possible here while another cannot see any p-world?', hint:'Accessible worlds do not automatically have access to one another.'},
 {id:'distribution', name:'Does necessity distribute? (K)', formula:'□(p → q) → (□p → □q)', prompt:'Try to refute the distribution axiom on an arbitrary Kripke frame.', hint:'At each accessible world, compare what the two boxed premises require.'},
 {id:'split-witnesses', name:'Can two possibilities share a witness?', formula:'(◇p ∧ ◇q) → ◇(p ∧ q)', prompt:'Does p being possible and q being possible imply that they are possible together?', hint:'The witnesses for the two diamonds can be different worlds.'},
];
export const advancedChallenges = [
 {id:'modal-cases',systems:['classical'],modal:true,name:'Proof by cases across worlds',formula:'□(p → r), □(q → r), ◇(p ∨ q) ⊨ ◇r',prompt:'Suppose either p or q is possible, and each necessarily implies r. Must r be possible?',hint:'Open a world witnessing p ∨ q. Both conditionals apply there, so try the p and q cases.'},
 {id:'geach-confluence',systems:['classical'],modal:true,name:'Can two futures meet? (Geach .2)',formula:'◇□p → □◇p',prompt:'If one reachable world makes p inevitable, must every reachable world still have a way to p?',hint:'Compare S4 and S5. In S4, two paths can split with no common continuation.'},
 {id:'parallel-cases',systems:['classical'],modal:true,name:'Two independent proofs by cases',formula:'□(p → r), □(q → r), □(s → t), □(u → t), ◇((p ∨ q) ∧ (s ∨ u)) ⊨ ◇(r ∧ t)',prompt:'One world witnesses both disjunctions. Can you show it also witnesses both conclusions?',hint:'Use the same witness for both disjunctions. Orbit the tableau in 3D to see how the case splits are arranged.'},
 {id:'boxed-disjunctive-syllogism',systems:['classical','lp','fde'],modal:true,name:'Contradictory reports across worlds',formula:'□(p ∨ q), □¬p ⊨ □q',prompt:'At each reachable world, there is support for p or q, and also for ¬p. Does q have to be supported everywhere?',hint:'Compare Classical and LP on the same frame. Look for a reachable world that supports both p and ¬p.'},
 {id:'irrelevant-excluded-middle',systems:['classical','lp','fde','ac'],name:'Can excluded middle be added for free?',formula:'p ⊨ p ∧ (q ∨ ¬q)',prompt:'Does support for p always carry over if you conjoin an unrelated instance of excluded middle?',hint:'Try FDE or AC. A truth gap or an undefined coordinate can prevent q ∨ ¬q from getting truth support.'},
 {id:'relevant-chain',systems:['relevance'],name:'Chaining relevant conditionals',formula:'p → q, q → r ⊨ p → r',prompt:'Can you chain two relevant conditionals that both hold at the normal world?',hint:'At the normal world, the middle and final worlds of a ternary link are identical. Compare the nested version of the chain.'},
 {id:'nested-relevant-chain',systems:['relevance'],name:'Does the relevant chain hold inside an arrow?',formula:'((p → q) ∧ (q → r)) → (p → r)',prompt:'The two premises entail p → r at the normal world. Does putting the whole argument inside a relevant conditional still work?',hint:'The outer arrow tests the chain at non-normal worlds too. There, a ternary link can have different middle and final worlds.'},
 {id:'ac-absorption',systems:['classical','lp','fde','ac'],name:'Can absorption add an unrelated topic?',formula:'p ⊨ p ∧ (p ∨ q)',prompt:'In classical logic the conclusion simplifies to p. What happens in analytic containment?',hint:'Let p have truth support while q has an undefined truth coordinate. Track how that undefined coordinate propagates.'},
 {id:'ac-distributivity',systems:['classical','lp','fde','ac'],name:'Distributivity with the same topics',formula:'p ∧ (q ∨ r) ⊨ (p ∧ q) ∨ (p ∧ r)',prompt:'Both sides use the same atoms. Does distributivity still work when a coordinate can be undefined?',hint:'Check how each side treats an undefined truth coordinate. Then compare the truth conditions when all three are defined.'},
];
export const defaultChallenge = advancedChallenges[0];

// The named principles are paired with a frame in the tour. The picker
// also lets readers try any of them on another supported frame.
const modalLandmarks = [
 {id:'mckinsey',systems:['classical'],modal:true,name:'McKinsey’s axiom',formula:'□◇p → ◇□p',prompt:'If p stays possible at every accessible world, must there be a world where p becomes necessary?',hint:'A reachable world can always have some way to p without settling p for every world it sees.'},
 {id:'lob',systems:['classical'],modal:true,name:'Löb’s axiom',formula:'□(□p → p) → □p',prompt:'Löb’s axiom is a principle of provability logic. What happens when it is tested on reflexive frames?',hint:'Try a reflexive world where p is false. There the inner conditional can still hold.'},
 {id:'linearity',systems:['classical'],modal:true,name:'Weak connectedness (.3)',formula:'(◇p ∧ ◇q) → (◇(p ∧ q) ∨ ◇(p ∧ ◇q) ∨ ◇(q ∧ ◇p))',prompt:'If p and q are separately possible, must they occur together or can one witness reach the other kind?',hint:'S4 allows two incomparable successors. Try S5 to see why all three alternatives cannot fail there.'},
 {id:'fitch-step',systems:['classical'],modal:true,name:'Fitch’s knowability argument: the modal step',formula:'◇□(p ∧ ¬□p) → ◇(□p ∧ ¬□p)',prompt:'Read □ as knowledge and ◇ as possibility for this one-relation version of the argument. Can a truth together with its own unknownness be known?',hint:'Distribute knowledge over the conjunction. Factivity turns knowledge of ¬□p into ¬□p at that same world.'},
 {id:'maximality',systems:['classical'],modal:true,name:'Modal maximality',formula:'◇□p → □p',prompt:'If p could become necessary, does it already have to be necessary?',hint:'Compare S4’s one-way access with S5’s equivalence classes.'},
 {id:'boxed-contraposition',systems:['classical','lp','fde'],modal:true,name:'Contraposition across worlds',formula:'□(p → q), ◇¬q ⊨ ◇¬p',prompt:'When p implies q everywhere, can a witness against q serve as a witness against p?',hint:'Evaluate the boxed conditional at the world that witnesses ◇¬q.'},
 {id:'modal-demorgan',systems:['classical','lp','fde'],modal:true,name:'Modal duality and De Morgan’s law',formula:'¬□(p ∧ q) ⊨ ◇(¬p ∨ ¬q)',prompt:'If there is evidence against the necessity of p and q together, must some accessible world support ¬p or ¬q?',hint:'Use the witness against the boxed conjunction, then split the negated conjunction there.'},
 {id:'boxed-dilemma',systems:['classical','lp','fde'],modal:true,name:'Constructive dilemma across worlds',formula:'◇(p ∨ q), □(p → r), □(q → s) ⊨ ◇(r ∨ s)',prompt:'Each possible case has a boxed route to one of two conclusions. Is their disjunction possible?',hint:'Try both cases at the same witness. In LP and FDE, the material arrow can be supported without its consequent.'},
];

const nonclassicalLandmarks = [
 {id:'disjunctive-syllogism',systems:['classical','lp','fde'],name:'Disjunctive syllogism',formula:'p ∨ q, ¬p ⊨ q',prompt:'If at least one of p and q holds, and p is denied, must q hold?',hint:'LP and FDE allow p and ¬p to have support at the same time.'},
 {id:'resolution-chain',systems:['classical','lp','fde'],name:'A chain of propositional resolution steps',formula:'p ∨ q, ¬p ∨ r, ¬r ∨ s ⊨ q ∨ s',prompt:'Can two resolution steps remove the middle literals and force q or s?',hint:'Follow the two ways each clause can be supported. Gluts can keep a route open in LP or FDE.'},
 {id:'destructive-dilemma',systems:['classical','lp','fde','relevance'],name:'Destructive dilemma',formula:'¬r ∨ ¬s, p → r, q → s ⊨ ¬p ∨ ¬q',prompt:'If at least one consequence fails, must one of the antecedents fail?',hint:'Compare the many cases for the relevant arrow in B with the material arrow in LP.'},
 {id:'peirce',systems:['classical','lp','fde','relevance'],name:'Peirce’s law',formula:'((p → q) → p) → p',prompt:'When does a conditional that would lead back to p suffice to establish p?',hint:'Compare LP and FDE with the material arrow. FDE permits truth and falsity support to be absent together.'},
 {id:'kleene',systems:['classical','lp','fde'],name:'The Kleene law: a glut meets a gap',formula:'p ∧ ¬p ⊨ q ∨ ¬q',prompt:'Can there be evidence both for and against p, yet no evidence either way about q?',hint:'LP permits the glut but excludes the gap. FDE permits both at once.'},
 {id:'explosive-arrow',systems:['classical','lp','fde'],name:'Explosion written as a conditional',formula:'(p ∧ ¬p) → q',prompt:'Compare this material conditional with the inference from p and ¬p to q.',hint:'Expand the arrow as a disjunction. In LP, the conditional can hold even though the inference fails.'},
 {id:'relevant-prefixing',systems:['relevance'],name:'Prefixing in relevance logic B',formula:'(p → q) ⊨ (r → p) → (r → q)',prompt:'Can we put the same relevant antecedent in front of both sides of an implication?',hint:'Inspect the ternary links that let r reach p and let p reach q. The tableau branches over both conditions.'},
 {id:'relevant-contraposition',systems:['relevance'],name:'Contraposition and the Routley star',formula:'(p → q) ⊨ ¬q → ¬p',prompt:'Does contraposition survive when negation is evaluated at the starred world?',hint:'Look for the two star steps and the ternary links used to close each alternative.'},
 {id:'de-morgan',systems:['classical','lp','fde','relevance','ac'],name:'De Morgan’s laws inside a nested formula',formula:'¬(p ∧ (q ∨ r)) ⊨ ¬p ∨ (¬q ∧ ¬r)',prompt:'Can negation be pushed through a conjunction and a disjunction without losing support?',hint:'Apply each De Morgan law in order. In FDE and AC, track the truth and falsity coordinates separately.'},
 {id:'de-morgan-cases',systems:['lp','fde','ac'],name:'De Morgan’s laws across four cases',formula:'¬(p ∧ q), ¬(r ∧ s) ⊨ (¬p ∧ ¬r) ∨ (¬p ∧ ¬s) ∨ (¬q ∧ ¬r) ∨ (¬q ∧ ¬s)',prompt:'Negate two conjunctions, then distribute the resulting disjunctions. Which pairs of negated atoms must be supported?',hint:'Two independent splits fan out into four combinations. In AC, more branches track the defined coordinates.'},
 {id:'four-way-distribution',systems:['classical','lp','fde','ac'],name:'Full distribution over two disjunctions',formula:'(p ∨ q) ∧ (r ∨ s) ⊨ (p ∧ r) ∨ (p ∧ s) ∨ (q ∧ r) ∨ (q ∧ s)',prompt:'Four combinations cover the two disjunctions. Does the usual distributive expansion still work with truth gaps or undefined values?',hint:'Compare FDE’s four support states with AC’s undefined coordinates as the branch splits multiply.'},
];
export function modalSymbols(formula) {
 return formula.replaceAll('|-','⊨').replaceAll('⊢','⊨').replaceAll('[]','□').replaceAll('<>','◇').replaceAll('->','→').replaceAll('!','¬').replaceAll('&','∧').replaceAll('|','∨');
}

export const reasoningChallenges = [
 {id:'explosion', name:'Does a contradiction entail everything?',formula:'p, ¬p ⊨ q',prompt:'Can p and ¬p both be supported while q fails to be supported?',hint:'Try a glut for p with q false only. A countermodel must satisfy every premise.'},
 {id:'excluded-middle', name:'Does excluded middle always hold?',formula:'p ∨ ¬p',prompt:'Can neither p nor its negation supply truth support?',hint:'Compare the available values for p in classical logic, LP, and FDE.'},
 {id:'addition', name:'Can disjunction introduce a new topic?',formula:'p ⊨ p ∨ q',prompt:'Does p guarantee p ∨ q when q introduces a new topic?',hint:'In AC, try setting the truth coordinate for q to undefined. A yes cannot repair an undefined input.'},
 {id:'material-detachment',systems:['classical','lp','fde'], name:'Does material implication detach?',formula:'p, p → q ⊨ q',prompt:'Can both premises be supported while q fails?',hint:'In LP and FDE the material arrow is ¬p ∨ q. Consider a value supporting both p and ¬p.'},
 {id:'relevant-identity',systems:['relevance'], name:'Does relevant identity hold?',formula:'p → p',prompt:'Can relevant identity fail at the normal world?',hint:'Every triple from the normal world has the same middle and final world.'},
 {id:'irrelevant-identity',systems:['relevance'], name:'Can an unrelated premise imply identity?',formula:'p → (q → q)',prompt:'Compare this with p → p. Can q → q fail at a non-normal world?',hint:'Find a triple at a non-normal world whose middle world supports q and whose final world does not.'},
 {id:'modus-ponens-boxed',systems:['classical','lp','fde'],modal:true,name:'Do boxed premises force a boxed conclusion?',formula:'□p, □(p → q) ⊨ □q',prompt:'Can the accessible worlds support both boxed premises while failing to support □q?',hint:'Choose an accessible world and compare the material arrow under the different truth-value systems.'},
];

export function availableChallenges(system,frame) {
 return challengeGroups(system,frame).flatMap(group=>group.items);
}

export function challengeGroups(system,frame) {
 const applicable=c=>(!c.systems||c.systems.includes(system))&&(!c.modal||frame!=='none');
 return [
  {label:'Advanced challenges',items:advancedChallenges.filter(applicable)},
  {label:'Modal landmarks',items:modalLandmarks.filter(applicable)},
  {label:'Nonclassical landmarks',items:nonclassicalLandmarks.filter(applicable)},
  {label:'Modal basics',items:system==='classical'&&frame!=='none'?challenges:[]},
  {label:'Logic comparisons',items:reasoningChallenges.filter(applicable)},
 ].filter(group=>group.items.length);
}

export function firstChallenge(system,frame){
 const available=availableChallenges(system,frame);
 const featured={classical:frame==='none'?'ac-distributivity':defaultChallenge.id,lp:frame==='none'?'explosion':'boxed-disjunctive-syllogism',fde:'irrelevant-excluded-middle',relevance:'nested-relevant-chain',ac:'ac-absorption'};
 return available.find(c=>c.id===featured[system]);
}
