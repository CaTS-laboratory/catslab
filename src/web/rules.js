// Connective schemas plus the four quantifier rules in Bringsjord's FOL lectures.
// Name each rule and supply an ink for each background.
export const ruleInfo={
 '¬I':['#ffa28e','Negation Introduction (Reductio ad absurdum)','#bd374a'],
 '¬E':['#f87f8f','Negation Elimination (Law of excluded middle)','#ad215d'],
 '∧I':['#a1e48b','Conjunction Introduction (Adjunction)','#358019'],
 '∧E':['#42d4b1','Conjunction Elimination (Simplification)','#007650'],
 '∨I':['#ffcf82','Disjunction Introduction (Addition)','#a15b00'],
 '∨E':['#ff8ab0','Disjunction Elimination (Case analysis)','#bb3c73'],
 '→I':['#ffb36a','Conditional Introduction (Deduction theorem)','#b14e0f'],
 '→E':['#64dcff','Conditional Elimination (Modus ponens)','#155bc2'],
 '↔I':['#d9a483','Biconditional Introduction','#7940bd'],
 '↔E':['#81bdb8','Biconditional Elimination','#007499'],
 '∀I':['#efa8ff','Universal Introduction','#9234a5'], '∀E':['#afadff','Universal Elimination','#434dbd'],
 '∃I':['#c8db77','Existential Introduction','#527010'], '∃E':['#dc9fd6','Existential Elimination','#166e70']
};
export const ruleName=r=>ruleInfo[r][1];
export const ruleColor=r=>'light-dark('+ruleInfo[r][2]+', '+ruleInfo[r][0]+')';
