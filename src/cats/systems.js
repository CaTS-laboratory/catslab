// LP, FDE, and AC use the matrices in Ferguson, Correia Semantics Revisited.
export const systems = {
 classical: {label:'Classical', modal:true, note:'Two truth values. → is material implication.'},
 lp: {label:'LP (Logic of paradox)', modal:true, note:'True only, false only, or both. A formula is designated if it has truth support. → abbreviates ¬A ∨ B.'},
 fde: {label:'FDE (First-degree entailment)', modal:true, note:'Like LP, with the additional choice of neither truth nor falsity support. → abbreviates ¬A ∨ B.'},
 relevance: {label:'B (Basic relevance logic)', modal:false, note:'→ uses a ternary relation; ¬A is true when A fails at the starred world. World w0 is normal.'},
 ac: {label:'AC (Analytic containment)', modal:false, note:'Each truth and falsity coordinate is yes, no, or undefined. An undefined input propagates in its coordinate. Use A ⊨ B for containment (or a single outer →).'},
};

export const frames = {
 none: {label:'None (propositional)'},
 k: {label:'K (unrestricted)'},
 d: {label:'KD (serial)', serial:true},
 t: {label:'T (reflexive)', reflexive:true},
 kb: {label:'KB (symmetric)', symmetric:true},
 ktb: {label:'KTB (reflexive, symmetric)', reflexive:true, symmetric:true},
 k4: {label:'K4 (transitive)', transitive:true},
 k5: {label:'K5 (Euclidean)', euclidean:true},
 s4: {label:'S4 (reflexive, transitive)', reflexive:true, transitive:true},
 s5: {label:'S5 (equivalence relation)', reflexive:true, symmetric:true, transitive:true},
};

export const limits = {maxWorlds:3, maxAtoms:3, maxCandidates:500000};

export function frameOf(system, frame) {
 if(!Object.hasOwn(systems,system)) throw Error('Choose a logic from the list.');
 if(!systems[system].modal) return 'none';
 if(!Object.hasOwn(frames,frame)) throw Error('Choose a modal frame from the list.');
 return frame;
}
