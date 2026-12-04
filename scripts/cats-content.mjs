import {readFileSync} from 'node:fs';
import {projectDirectory} from './projects.mjs';
const bibliography=JSON.parse(readFileSync(new URL('../content/cats-ferguson-works.json',import.meta.url),'utf8'));
const publicationMetadata=JSON.parse(readFileSync(new URL('../content/cats-publication-metadata.json',import.meta.url),'utf8'));
const orcid='https://orcid.org/'+bibliography.orcid;
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const link=(url,label)=>'<a href="'+esc(url)+'">'+esc(label)+'</a>';
const founded=2024;
const facultyLead='Thomas Macaulay Ferguson';
const facultyProfile='https://faculty.rpi.edu/thomas-ferguson';

const members=[
 {name:facultyLead,role:'Associate Professor of Cognitive Science',url:facultyProfile,photo:'thomas-ferguson.webp',interests:[['Mathematical logic','https://en.wikipedia.org/wiki/Mathematical_logic'],['Philosophy of mathematics','https://en.wikipedia.org/wiki/Philosophy_of_mathematics'],['Formal epistemology','https://en.wikipedia.org/wiki/Formal_epistemology']]},
 {name:'Jitka Kadlečíková',role:'Ph.D. Candidate, Cognitive Science',url:'https://orcid.org/0009-0009-8048-495X',photo:'jitka-kadlecikova.webp',interests:[
  ['Many-valued logic','https://en.wikipedia.org/wiki/Many-valued_logic'],
  ['Suszko’s thesis and sequent calculi','../projects/#suszko-n-sided-sequents'],
  ['Care-theoretic semantics','https://doi.org/10.1093/logcom/exae070'],
 ]},
 {name:'James Oswald',role:'Ph.D. Candidate, Computer Science',url:'https://jamesoswald.dev/about/',photo:'james-oswald.webp',interests:[
  ['Automated reasoning','https://en.wikipedia.org/wiki/Automated_reasoning'],
  ['Modal logic','https://en.wikipedia.org/wiki/Modal_logic'],
  ['Artificial general intelligence','https://en.wikipedia.org/wiki/Artificial_general_intelligence'],
  ['Formal measures of machine intelligence','../projects/#intelligence-project'],
 ]},
 {name:'Kyle Fuller',role:'Ph.D. Student, Cognitive Science',url:'https://orcid.org/0009-0000-0480-0097',photo:'kyle-fuller.webp',interests:[
  ['Machine intelligence measures','../projects/#intelligence-project'],
  ['Resource-bounded computation','https://doi.org/10.1007/978-3-032-00686-8_15'],
 ]},
 {name:'Timofey Tylik',role:'M.S. Student, Mathematics',url:'https://orcid.org/0009-0002-9180-7194',photo:'timofey-tylik.webp',interests:[
  ['Analog computation','https://doi.org/10.1007/978-3-032-33195-3_26'],
  ['Machine intelligence measures','../projects/#intelligence-project'],
  ['Reinforcement learning','https://www.cs.rpi.edu/~ivanor/rl/rl.html'],
 ]},
 {name:'Vasilije Dragovic',role:'B.S. Student, Computer Science',photo:'vasilije-dragovic.webp',interests:[
  ['Automated planning','https://en.wikipedia.org/wiki/Automated_planning_and_scheduling'],
  ['Planning domain generation with language models','https://arxiv.org/abs/2604.08712'],
 ]},
];
const affiliatedResearchers=[
 {name:'Pietro Vigiani',role:'Postdoctoral researcher, Ghent University',url:'https://sites.google.com/sns.it/pietrovigiani',photo:'pietro-vigiani.webp',interests:[
  ['Relevance logic','https://en.wikipedia.org/wiki/Relevance_logic'],
  ['Epistemic logic','https://en.wikipedia.org/wiki/Epistemic_modal_logic'],
  ['Deontic logic','https://en.wikipedia.org/wiki/Deontic_logic'],
 ]},
 {name:'Elisángela Ramírez Cámara',role:'Philosophy researcher, National Autonomous University of Mexico',url:'https://filosoficas.unam.mx/sitio/aso-elisaangelaramairezcaamara110',photo:'elisangela-ramirez-camara.webp',interests:[
  ['Philosophical logic','https://en.wikipedia.org/wiki/Philosophical_logic'],
  ['Connexive logic','https://en.wikipedia.org/wiki/Connexive_logic'],
  ['Substructural logic and metainference','https://doi.org/10.1007/s10992-021-09630-8'],
 ]},
];
export const portraitFiles=[...members,...affiliatedResearchers].flatMap(m=>m.photo?[m.photo]:[]);

function memberTable(people,headingId){
 const rows=people.map(p=>{
  const photo=p.photo?'<img class="member-photo" src="../portraits/'+esc(p.photo)+'" alt="Portrait of '+esc(p.name)+'" width="80" height="80">':'';
  const name=p.url?link(p.url,p.name):esc(p.name);
  const interests=(p.interests??[]).map(([label,url])=>link(url,label)).join(', ');
  return '<tr><td>'+photo+'</td><th scope="row">'+name+'<span class="member-role">'+esc(p.role)+'</span></th><td>'+interests+'</td></tr>';
 });
 return '<table class="member-table" aria-labelledby="'+headingId+'"><colgroup><col class="photo-column"><col class="name-column"><col></colgroup><thead><tr><th scope="col">Photo</th><th scope="col">Member</th><th scope="col">Research interests</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>';
}
function directory(){
 const sections=[
  ['current-members','Current members',members],
  ['affiliated-researchers','Affiliated researchers',affiliatedResearchers],
 ];
 const nav='<nav class="directory-nav" aria-label="Member directory sections">'+
  sections.map(([id,title])=>link('#'+id,title)).join('')+'</nav>';
 return nav+sections.map(([id,title,people])=>'<section aria-labelledby="'+id+'"><h2 class="directory-title" id="'+id+'">'+title+'</h2>'+
  memberTable(people,id)+'</section>').join('');
}
// Publisher author lists may spell out middle names or omit accents.
function authorKey(name){
 const [given,...rest]=name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().split(/\s+/);
 return rest.length?given+' '+rest.at(-1):'';
}
function displayCase(text){
 return /\p{Lu}/u.test(text)&&!/\p{Ll}/u.test(text)
  ? text.toLowerCase().replace(/\p{L}/u,c=>c.toUpperCase()) : text;
}
function publicationList(){
 const lead=authorKey(facultyLead);
 const coauthors=new Set(members.filter(m=>m.name!==facultyLead).map(m=>authorKey(m.name)));
 const groups=new Map();
 for(const w of bibliography.works){
  if(!w.authors||/\(eds?\.\)$/i.test(w.authors))continue;
  const authors=w.authors.split(',').map(authorKey);
  if(!authors.includes(lead)||!authors.some(a=>coauthors.has(a)))continue;
  const doi=w.link.replace(/^https:\/\/doi\.org\//,'').toLowerCase();
  const metadata=publicationMetadata[doi];
  const [year,month,day]=metadata?.firstPublished?.split('-').map(Number)??[w.year,w.month,w.day];
  if(!Number.isInteger(year)||year<founded)continue;
  const venue=metadata?.venue??w.venue.replace(/\s+including subseries\b.*/i,'');
  if(!groups.has(year))groups.set(year,[]);
  groups.get(year).push({...w,month,day,venue});
 }
 if(!groups.size)return '<p>No publications are listed yet.</p>';
 const years=[...groups.keys()].sort((a,b)=>b-a);
 for(const papers of groups.values())papers.sort((a,b)=>(b.month??0)-(a.month??0)||(b.day??0)-(a.day??0));
 const yearLinks='<nav class="publication-years" aria-label="Publication years">'+years.map(y=>link('#year-'+y,y)).join('')+'</nav>';
 function citation(w){
  const title=w.link?link(w.link,displayCase(w.title)):esc(displayCase(w.title));
  return '<li><h3>'+title+'</h3><p>'+esc(w.authors)+'</p>'+
   (w.venue?'<p class="venue">'+esc(displayCase(w.venue))+'</p>':'')+'</li>';
 }
 return yearLinks+years.map(y=>'<section class="publication-year" aria-labelledby="year-'+y+'"><h2 id="year-'+y+'">'+y+'</h2><ul>'+groups.get(y).map(citation).join('')+'</ul></section>').join('');
}
const projects=[
 {id:'suszko-n-sided-sequents',title:'Suszko’s thesis and n-sided sequents',description:'Jitka Kadlečíková’s thesis research examines how Suszko’s distinction between logical and algebraic truth values connects to sequent calculi with more than two sides.'},
 {id:'paraconsistent-description-logics',title:'Paraconsistent description logics',description:'This project studies how to reason with knowledge bases that contain conflicting claims. A CRAFT grant supports related work on a neurosymbolic system for extracting and checking regulatory requirements in finance and insurance.',links:[
  {url:'https://www.stevens.edu/craft/craft-research#:~:text=A%20Neurosymbolic%20Semantic%20Layer%20for%20Compliance%20Checking',label:'CRAFT grant: A Neurosymbolic Semantic Layer for Compliance Checking'},
  {url:'https://journals.sagepub.com/doi/10.1177/29498732261479053',label:'Related research: Sound and Complete Neurosymbolic Reasoning with LLM-Grounded Interpretations'},
 ]},
 {id:'care-theoretic-semantics',title:'Care-theoretic semantics',description:'How do care and harm affect what follows from what we say? This project uses sequent semantics to model how those considerations shape meaning and inference.',links:[
  {url:'https://doi.org/10.1093/logcom/exae070',label:'Care-theoretic semantics'},
 ]},
 {id:'intelligence-project',title:'Limitations of AI intelligence measures',description:'This project studies how measures of intelligence behave when environments are uncomputable, agents have limited resources, or agents operate in continuous time. Contributors include James Oswald, Thomas Macaulay Ferguson, Kyle J. Fuller, Deacon R. Sawyer, and Timofey Tylik.',links:[
  {url:'https://doi.org/10.1007/978-3-032-00800-8_3',label:'On the Arrowian Impossibility of Machine Intelligence Measures'},
  {url:'https://doi.org/10.1007/978-3-031-65572-2_15',label:'Uncomputable environments'},
  {url:'https://doi.org/10.1007/978-3-032-00686-8_15',label:'Resource limits'},
  {url:'https://doi.org/10.1007/978-3-032-33195-3_26',label:'Continuous time'},
 ]},
 {id:'zk-project',title:'A family of epistemic logics of zero knowledge proofs',description:'This project uses epistemic logic to study what a verifier learns from a zero knowledge proof and why the verifier cannot pass that proof on to convince someone else.'},
];

export const routeData = {
 '/members/': {title:'Members',description:'Cats Lab members and affiliated researchers.',body:directory},
 '/publications/': {title:'Publications',description:`Publications by ${facultyLead} and other Cats Lab members since ${founded}.`,body:()=>publicationList()+
  `<p class="sources">This list covers work published since Cats Lab was founded in ${founded}, with ${facultyLead} and at least one other lab member as authors. Works are grouped by the year they first appeared with the publisher. Source: ${link(orcid,'Ferguson’s researcher profile')} and publisher records.</p>`},
 '/projects/': {title:'Projects',description:'Cats Lab research in logic, knowledge representation, and the formal study of intelligence.',body:()=>projectDirectory({projects},{},{esc,link,showMetadata:false})},
 '/prospective-students/': {title:'Prospective students',description:'Contact Thomas Macaulay Ferguson about research at Cats Lab.',body:()=>`<div class="copy">
  <p>If you’re interested in working with Cats Lab, contact ${link(facultyProfile,facultyLead)} at <a href="mailto:fergut5@rpi.edu">fergut5@rpi.edu</a> and be prepared to talk about your research interests.</p>
 </div>`},
};

export function catsContent(route) {
 if (!Object.hasOwn(routeData, route)) throw new Error('Unknown CATS content route: ' + route);
 const {title,body} = routeData[route];
 return `<div class="inside"><div class="crumb"><a href="../">Home</a> / ${title}</div><div class="intro"><h1>${title}</h1></div>${body()}</div>`;
}
