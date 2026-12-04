import {test} from 'node:test';
import assert from 'node:assert/strict';
import {challenges,modalSymbols} from '../../src/cats/challenges.js';
import {candidates,parse} from '../../src/cats/modal.js';
import {catsContent} from '../../scripts/cats-content.mjs';

test('named challenges parse as Unicode and keep their expected bounded outcomes',()=>{
 const expected={transitivity:2,reflexivity:1,seriality:1,symmetry:2,euclidean:2,distribution:undefined,'split-witnesses':2};
 assert.equal(new Set(challenges.map(c=>c.id)).size, challenges.length);
 for (const c of challenges){
  assert.match(c.formula,/[□◇]/);
  let witness;
  for(const model of candidates(parse(c.formula))) if(model.counterexample){witness=model.n;break}
  assert.equal(witness,expected[c.id],c.id);
 }
 assert.deepEqual(parse(modalSymbols('[](p -> q) & <>!p')),parse('[](p -> q) & <>!p'));
});

test('worker advances only on request and stops at the actual countermodel',async()=>{
 const messages=[];
 globalThis.self={postMessage:m=>messages.push(m)};
 try {
  await import('../../src/cats/search-worker.js');
  const send=data=>self.onmessage({data});
  send({type:'start',formula:'□p → □□p'});
  assert.deepEqual(messages,[]);
  send({type:'advance',limit:1});
  assert.equal(messages.at(-1).checked,1);
  assert.equal(messages.at(-1).type,'progress');
  send({type:'advance',limit:1});
  assert.equal(messages.at(-1).checked,2);
  assert.equal(messages.at(-1).model.values.p[0],true);
  send({type:'advance',limit:4096});
  assert.equal(messages.at(-1).type,'found');
  assert.equal(messages.at(-1).checked,30);
  assert.equal(messages.at(-1).n,2);
  send({type:'advance',limit:1});
  assert.equal(messages.length,3);
  send({type:'start',formula:'□(p → q) → (□p → □q)'});
  while(messages.at(-1).type!=='exhausted') {
   assert.ok(messages.length<20);
   send({type:'advance',limit:4096});
  }
  assert.equal(messages.at(-1).checked,33032);
 } finally { delete globalThis.self; }
});

test('Cats content routes do not reuse RAIR entries or affiliations',()=>{
 for(const r of ['/members/','/projects/','/publications/','/prospective-students/']){
  const html=catsContent(r);
  assert.match(html,/<h1>/);
  assert.doesNotMatch(html,/RAIR|Hyperslate|ShadowProver/i);
 }
 assert.match(catsContent('/projects/'),/Limitations of AI intelligence measures/);
});

test('member roster follows the requested order',()=>{
 const roster=catsContent('/members/').match(/<section aria-labelledby="current-members">[^]*?<\/section>/)[0];
 const rows=[...roster.matchAll(/<th scope="row">(?:<a [^>]+>)?([^<]+)/g)].map(match=>match[1]);
 assert.deepEqual(rows,['Thomas Macaulay Ferguson','Jitka Kadlečíková','James Oswald','Kyle Fuller','Timofey Tylik','Vasilije Dragovic']);
 assert.deepEqual([...roster.matchAll(/<span class="member-role">(Ph\.D\.[^<]+)<\/span>/g)].map(match=>match[1]),
  ['Ph.D. Candidate, Cognitive Science','Ph.D. Candidate, Computer Science','Ph.D. Student, Cognitive Science']);
});

test('publications list only work from the lab era with a lab coauthor',()=>{
 const papers=catsContent('/publications/');
 assert.match(papers,/orcid\.org\/0000-0002-6494-1833/);
 const years=[...papers.matchAll(/<h2 id="year-(\d+)">/g)].map(match=>Number(match[1]));
 assert.ok(years.includes(2024));
 assert.ok(years.every(year=>year>=2024));
 assert.match(papers,/Care-theoretic semantics/);
 assert.match(papers,/Counterexample Sufficiency in Modifications to Strict-Tolerant Logics/);
 assert.match(papers,/On the\s+Arrowian Impossibility of\s+Machine Intelligence Measures/);
 assert.doesNotMatch(papers,/Executability and Connexivity in an Interpretation of Griss|Tableaux for\s+Epistemic Gödel Logic|Sound and Complete Neurosymbolic Reasoning/);
 assert.equal((papers.match(/A Modal Logic of Optimality/g)??[]).length,1);
});

test('AGI 2025 papers use the Springer online publication year rather than the volume year',()=>{
 const papers=catsContent('/publications/');
 const year2025=papers.match(/<h2 id="year-2025">2025<\/h2>(.*?)<\/section>/)[1];
 const year2026=papers.match(/<h2 id="year-2026">2026<\/h2>(.*?)<\/section>/)[1];
 for(const doi of ['10.1007/978-3-032-00800-8_3','10.1007/978-3-032-00686-8_15']){
  assert.ok(year2025.includes(doi));
  assert.ok(!year2026.includes(doi));
 }
 assert.ok(year2026.includes('10.1007/978-3-032-33195-3_26'));
});

test('member and publication markup keeps the RAIR directory layout',()=>{
 const people=catsContent('/members/');
 const template='<colgroup><col class="photo-column"><col class="name-column"><col></colgroup><thead><tr><th scope="col">Photo</th><th scope="col">Member</th><th scope="col">Research interests</th></tr></thead>';
 assert.equal(people.split(template).length-1,2);
 assert.match(people,/<h2 class="directory-title" id="current-members">Current members<\/h2><table class="member-table" aria-labelledby="current-members">/);
 assert.match(people,/<h2 class="directory-title" id="affiliated-researchers">Affiliated researchers<\/h2><table class="member-table" aria-labelledby="affiliated-researchers">/);
 assert.match(people,/class="member-role">M\.S\. Student, Mathematics/);
 assert.match(people,/class="member-role">B\.S\. Student, Computer Science/);
 assert.doesNotMatch(people,/associated-faculty|>Faculty<|>Alumni<|empty-degree/);
 const works=catsContent('/publications/');
 assert.match(works,/class="publication-years" aria-label="Publication years"/);
 assert.match(works,/<a href="#year-2026">2026<\/a>/);
 assert.match(works,/<section class="publication-year" aria-labelledby="year-2026"><h2 id="year-2026">2026<\/h2>/);
});
