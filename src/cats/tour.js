// The verdict and optional minimum number of closures document what the
// engine should produce. The browser always runs the actual tableau.
const valid='valid', countermodel='countermodel';
const stop=(id,system,frame,outcome,notes={})=>({id,system,frame,outcome,...notes});
const modal=(id,frame,outcome,notes)=>stop(id,'classical',frame,outcome,notes);
const prop=(id,system,outcome,notes)=>stop(id,system,'none',outcome,notes);

export const tourStops=[
 modal('distribution','k',valid,{title:'Distribution axiom (K)'}),
 modal('transitivity','k',countermodel),
 modal('transitivity','s4',valid),
 modal('euclidean','k',countermodel),
 modal('euclidean','k5',valid),
 modal('split-witnesses','s5',countermodel),
 modal('geach-confluence','s4',countermodel,{title:'Geach’s .2 axiom in S4'}),
 modal('geach-confluence','s5',valid,{title:'Geach’s .2 axiom in S5'}),
 modal('linearity','s4',countermodel,{minClosed:12}),
 modal('linearity','s5',valid,{minClosed:12}),
 modal('mckinsey','t',countermodel),
 modal('lob','t',countermodel),
 modal('maximality','s4',countermodel),
 modal('maximality','s5',valid),
 modal('fitch-step','k',countermodel),
 modal('fitch-step','t',valid),
 modal('modal-cases','k',valid),
 modal('parallel-cases','k',valid,{minClosed:40}),
 modal('boxed-dilemma','k',valid),
 modal('boxed-contraposition','k',valid),
 modal('modal-demorgan','s5',valid),
 stop('boxed-dilemma','lp','k',countermodel),
 stop('boxed-disjunctive-syllogism','lp','k',countermodel),
 stop('boxed-disjunctive-syllogism','classical','k',valid),
 stop('modal-demorgan','fde','k',valid),
 prop('explosion','lp',countermodel,{title:'Explosion as an inference in LP'}),
 prop('explosive-arrow','lp',valid),
 prop('disjunctive-syllogism','classical',valid),
 prop('disjunctive-syllogism','lp',countermodel),
 prop('resolution-chain','classical',valid),
 prop('resolution-chain','fde',countermodel),
 prop('destructive-dilemma','relevance',valid,{minClosed:20}),
 prop('destructive-dilemma','lp',countermodel),
 prop('peirce','lp',valid),
 prop('peirce','fde',countermodel),
 prop('kleene','lp',valid),
 prop('kleene','fde',countermodel),
 prop('irrelevant-excluded-middle','fde',countermodel),
 prop('irrelevant-excluded-middle','lp',valid),
 prop('relevant-chain','relevance',valid),
 prop('nested-relevant-chain','relevance',countermodel),
 prop('relevant-prefixing','relevance',valid,{minClosed:18}),
 prop('relevant-contraposition','relevance',valid),
 prop('de-morgan','ac',valid),
 prop('de-morgan-cases','lp',valid,{minClosed:35}),
 prop('de-morgan-cases','fde',valid,{minClosed:35}),
 prop('four-way-distribution','fde',valid,{minClosed:15}),
 prop('four-way-distribution','ac',valid,{minClosed:40}),
 prop('ac-absorption','ac',countermodel),
 prop('ac-distributivity','ac',valid),
];

const classicalModal=entry=>entry.system==='classical'&&entry.frame!=='none';

// Deal without replacement, like RAIR’s least recently seen selection.
// When there is a choice, avoid neighboring variants of the same formula
// and break up runs of classical modal challenges or nonclassical ones.
export function tourRotation(random=Math.random){
 let remaining=[],last,previous;
 return ()=>{
  if(!remaining.length)remaining=[...tourStops];
  let choices=last?remaining.filter(entry=>entry.id!==last.id):remaining.filter(entry=>entry.minClosed);
  if(!choices.length)choices=remaining.filter(entry=>entry!==last);
  if(!choices.length)choices=remaining;
  if(last&&previous&&classicalModal(last)===classicalModal(previous)){
   const mixed=choices.filter(entry=>classicalModal(entry)!==classicalModal(last));
   if(mixed.length)choices=mixed;
  }
  const picked=choices[Math.floor(random()*choices.length)];
  remaining.splice(remaining.indexOf(picked),1);
  previous=last;last=picked;
  return {stop:picked,number:tourStops.length-remaining.length};
 };
}
