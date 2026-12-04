import {startTableau} from './tableau.js';
import {availableChallenges,challengeGroups,firstChallenge,modalSymbols} from './challenges.js';
import {tourRotation,tourStops} from './tour.js';
import {valueLabel} from './modal.js';
import {systems,frames,frameOf} from './systems.js';

const $=id=>document.getElementById(id);
const make=(name,text,cls)=>{const node=document.createElement(name);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
const svg=name=>document.createElementNS('http://www.w3.org/2000/svg',name);
const entry=$('formula'),logic=$('logic-system'),frameSelect=$('modal-frame'),picker=$('challenge');
const stage=$('proof-stage'),scroll=$('tableau-scroll'),chart=$('tableau-chart');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let engine, timer, scene, rendered3d=0, openView='2d', activeFormula, challenge, building3d=false, webglUnavailable=false;
let savedFrame='k';
let tour=null;
let initializing=true;
const tourDuration=8200;
const formulaVerdicts={
 valid:['✓','Valid: all branches closed'],
 countermodel:['×','Invalid: countermodel found'],
 inconclusive:['?','Inconclusive: search limit reached'],
};

function describe(row){return row.rule+(row.refs.length?' · '+row.refs.join(', '):'');}
function inspect(id){
 const row=engine?.state.nodes[id-1];if(!row)return;
 pauseForInspection();
 $('line-text').textContent=row.id+'. '+row.text;
 $('line-rule').textContent=row.rule;
 const out=$('line-sources');out.replaceChildren();
 if(row.refs.length){
  out.append(make('p',row.refs.length===1?'Source line':'Source lines'));
  const refs=make('ul');
  for(const ref of row.refs){
   const source=engine.state.nodes[ref-1];
   const item=make('li'),link=make('button',ref+'. '+source.text);
   link.type='button';link.onclick=()=>inspect(ref);item.append(link);refs.append(item);
  }
  out.append(refs);
 }
 if(!$('line-dialog').open)$('line-dialog').showModal();
}
function paint2d(){
 const lines=engine?.state.nodes??[];
 chart.replaceChildren();
 if(!lines.length)return;
 const nodes=lines.map(row=>({...row,kids:[],x:0,y:0}));
 nodes.forEach(n=>{if(n.parent)nodes[n.parent-1].kids.push(n)});
 const longest=Math.max(...lines.map(n=>n.text.length+describe(n).length*.68));
 const unit=Math.min(620,Math.max(206,Math.ceil(longest*7)+54)),step=46;
 let leaf=0,depthMax=0;
 function place(n,depth){
  n.y=depth*step+18;depthMax=Math.max(depthMax,depth);
  for(const child of n.kids)place(child,depth+1);
  n.x=n.kids.length?(n.kids[0].x+n.kids.at(-1).x)/2:(leaf+++.5)*unit;
 }
 place(nodes[0],0);
 chart.style.width=leaf*unit+'px';chart.style.height=(depthMax+1)*step+30+'px';
 const connectors=svg('svg');connectors.setAttribute('aria-hidden','true');
 const links=svg('path');
 links.setAttribute('d',nodes.flatMap(n=>n.kids.map(k=>{
  const y=n.y+27,mid=(y+k.y)/2;
  return 'M'+n.x+' '+y+'V'+mid+'H'+k.x+'V'+k.y;
 })).join(' '));
 connectors.append(links);chart.append(connectors);
 const frag=document.createDocumentFragment();
 for(const row of nodes){
  const node=make('button',null,'tableau-line');node.type='button';node.dataset.kind=row.type;
  node.style.left=row.x+'px';node.style.top=row.y+'px';node.style.maxWidth=unit-14+'px';
  node.id='tableau-line-'+row.id;node.title=row.text+' · '+describe(row);
  node.append(make('span',String(row.id),'tableau-number'),make('span',row.text,'math'),make('span',describe(row),'tableau-rule'));
  node.onclick=()=>inspect(row.id);frag.append(node);
 }
 chart.append(frag);
}

function paint3d(){
 if(!scene||openView!=='3d'||!engine)return;
 const rows=engine.state.nodes.slice(rendered3d);
 if(rows.length){scene.appendTableau(rows);rendered3d+=rows.length;}
}
async function switchView(view){
 if(view==='3d'&&webglUnavailable)view='2d';
 openView=view;
 $('show-tableau').setAttribute('aria-pressed',String(view==='2d'));
 $('show-3d').setAttribute('aria-pressed',String(view==='3d'));
 scroll.hidden=view!=='2d';stage.hidden=view!=='3d';
 $('orbit-tools').hidden=view!=='3d';$('orbit-hint').hidden=view!=='3d';
 if(view==='2d'){paint2d();return;}
 if(!scene&&!building3d){
  building3d=true;
  try{
   const {makeScene}=await import('./scene.js');
   if(openView!=='3d')return;
   scene=makeScene(stage,inspect,holdTourCamera,{tableau:true});rendered3d=0;
  }catch{
   webglUnavailable=true;
   $('error').hidden=false;$('error').textContent='The 3D view needs WebGL. The numbered tableau is still available.';
   void switchView('2d');
  }finally{building3d=false;}
 }
 scene?.resize();paint3d();queueTourAdvance();
}

function renderModel(data){
 const {n,atoms,model}=data,out=$('model-result');out.replaceChildren();
 out.append(make('p','Every premise holds at the starting world, and the conclusion fails. For LP, FDE, and AC, “holds” means it has truth support.'));
 if(model.edges||model.relation){
  const edges=model.edges?.flatMap((row,u)=>row.flatMap((v,w)=>v?['R(w'+u+', w'+w+')']:[]))??
   model.relation.flatMap((row,w)=>row.map(([u,v])=>'R(w'+w+', w'+u+', w'+v+')'));
  out.append(make('p','Accessibility: '+(edges.join(', ')||'no links')+'.'));
 }
 if(model.star)out.append(make('p','Routley star: '+model.star.map((v,w)=>'w'+w+'* = w'+v).join(', ')+'.'));
 const table=make('table',null,'countermodel-table'),header=table.createTHead().insertRow();
 for(const name of ['World',...atoms]){const cell=make('th',name);cell.scope='col';header.append(cell);}
 const body=table.createTBody();
 for(let w=0;w<n;w++){
  const row=body.insertRow(),cell=make('th','w'+w);cell.scope='row';row.append(cell);
  for(const a of atoms)row.insertCell().textContent=valueLabel(model.values[a][w],logic.value);
 }
 const grid=make('div',null,'countermodel-scroll');grid.append(table);out.append(grid);
}
function currentResult(){
 return modalSymbols(entry.value.trim())===activeFormula?engine?.state:undefined;
}
function verifiedCountermodel(result){
 return result?.status==='countermodel'?result.model:undefined;
}
function updateResult(){
 const s=currentResult(),status=s?.status??'ready';
 const text={ready:'Ready',running:timer?'Building tableau':'Tableau paused',countermodel:'Countermodel found',valid:'Valid · all branches closed',inconclusive:'Inconclusive · limit reached'};
 $('status').textContent=engine&&!s?'Formula edited · run to check':text[status];
 $('status').dataset.verdict=status;
 $('model-details').hidden=!verifiedCountermodel(s);
 const badge=$('formula-verdict'),result=formulaVerdicts[status];
 badge.hidden=!result;
 badge.textContent=result?.[0]??'';
 badge.title=result?.[1]??'';
 if(result){badge.dataset.verdict=status;badge.setAttribute('aria-label',result[1]);}
 else{delete badge.dataset.verdict;badge.removeAttribute('aria-label');}
}
function update(){
 const s=engine?.state;
 updateResult();
 $('count').textContent=(s?.steps??0)+' '+(s?.steps===1?'rule step':'rule steps');
 $('play').textContent=timer?'Pause':s&&['valid','countermodel','inconclusive'].includes(s.status)?'Replay':s?.steps?'Resume':'Prove';
 $('step').disabled=!s||!['ready','running'].includes(s.status);
 if(openView==='2d')paint2d();else paint3d();
 queueTourAdvance();
}
function pause(){if(timer){clearInterval(timer);timer=null;$('play').textContent='Resume';$('status').textContent='Tableau paused';}}
function advance(batch=1){
 try{for(let i=0;i<batch&&['ready','running'].includes(engine.state.status);i++)engine.advance();}
 catch(e){pauseForInspection();$('error').hidden=false;$('error').textContent=e.message;return;}
 if(!['ready','running'].includes(engine.state.status))pause();
 update();
}
function play(){
 if(reduce.matches){
  try{while(['ready','running'].includes(engine.state.status))engine.advance();}
  catch(e){$('error').hidden=false;$('error').textContent=e.message;return;}
  update();return;
 }
 timer=setInterval(()=>advance(engine.state.steps<12?1:engine.state.steps<64?4:12),145);advance();
}
function share(){
 if(tour||initializing)return;
 const url=new URL(location.href);
 for(const [key,value] of [['logic',logic.value==='classical'?'':logic.value],['frame',savedFrame==='k'?'':savedFrame],
  ['challenge',challenge?.id??''],['formula',challenge?'':activeFormula],['worlds','']]){
  if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
 }
 history.replaceState(null,'',url);
}
function begin(run=false){
 pause();engine=null;activeFormula=modalSymbols(entry.value.trim());entry.value=activeFormula;
 $('error').hidden=true;
 if(scene){scene.begin([]);rendered3d=0;}
 scroll.scrollTo(0,0);
 try{engine=startTableau(activeFormula,{system:logic.value,frame:frameSelect.value});}
 catch(e){$('error').hidden=false;$('error').textContent=e.message;}
 update();
 if(!engine)return;
 if(!scroll.hidden&&scroll.scrollWidth>scroll.clientWidth)scroll.scrollLeft=(scroll.scrollWidth-scroll.clientWidth)/2;
 share();if(run)play();
}
function updateHint(next){
 $('challenge-prompt').textContent=next?.prompt??'Can all the premises hold while the conclusion fails?';
 $('challenge-hint').textContent=next?.hint??'Check the rule sources on a closed branch, or inspect the values in an open branch’s countermodel.';
}
function selectChallenge(next,run){
 challenge=next;
 if(next)entry.value=next.formula;
 picker.value=next?.id??'';
 updateHint(next);
 begin(run);
}
function populateChoices(){
 const system=logic.value,frame=frameOf(system,savedFrame);
 entry.disabled=picker.disabled=logic.disabled=Boolean(tour);
 frameSelect.value=frame;frameSelect.disabled=Boolean(tour)||!systems[system].modal;
 for(const b of document.querySelectorAll('[data-symbol]'))b.disabled=Boolean(tour)||(frame==='none'&&['□','◇'].includes(b.dataset.symbol));
 const groups=challengeGroups(system,frame).map(({label,items})=>{
  const group=make('optgroup');group.label=label;
  group.append(...items.map(c=>new Option(c.name,c.id)));return group;
 });
 picker.replaceChildren(new Option('Custom formula',''),...groups);
 return {system,frame};
}
function updateChoices(id,custom,run=!reduce.matches){
 const {system,frame}=populateChoices();
 const list=availableChallenges(system,frame);
 if(custom){entry.value=custom;selectChallenge(null,false);}
 else selectChallenge(list.find(c=>c.id===id)??firstChallenge(system,frame),run);
}

function updateTourButton(){
 $('tour-auto').textContent=tour?.auto?'Pause tour':'Resume tour';
 $('tour-auto').setAttribute('aria-pressed',String(Boolean(tour?.auto)));
}
function tourNote(text){
 const note=$('tour-countdown');
 if(note.textContent!==text)note.textContent=text;
}
function suspendTourClock(){
 if(!tour)return;
 cancelAnimationFrame(tour.clock);
 tour.clock=null;tour.lastTime=null;
}
function pauseTour(){if(tour?.auto){tour.auto=false;suspendTourClock();updateTourButton();tourNote('Tour paused');}}
function pauseForInspection(){pause();pauseTour();}
function holdTourCamera(){
 pauseForInspection();
 if(tour)tour.elapsed=0;
}
function queueTourAdvance(){
 if(!tour?.auto||tour.clock!==null||!engine||document.hidden||building3d)return;
 if(['ready','running'].includes(engine.state.status)){tourNote('Building tableau');return;}
 tour.clock=requestAnimationFrame(tickTour);
}
function tickTour(now){
 if(!tour?.auto)return;
 tour.clock=null;
 if(document.hidden){tour.lastTime=null;return;}
 if(tour.lastTime!==null)tour.elapsed+=Math.min(now-tour.lastTime,120);
 tour.lastTime=now;
 const phase=Math.min(tour.elapsed/tourDuration,1);
 if(scene&&openView==='3d'&&!reduce.matches&&engine.state.status!=='inconclusive')scene.orbit(phase);
 if(phase===1){moveTour(1);return;}
 tourNote('Next challenge in '+Math.ceil((tourDuration-tour.elapsed)/1000)+' s');
 tour.clock=requestAnimationFrame(tickTour);
}
function moveTour(direction){
 if(!tour||tour.cursor+direction<0)return;
 if(tour.cursor+direction===tour.history.length)tour.history.push(tour.draw());
 tour.cursor+=direction;
 if(tour.history.length>2*tourStops.length){tour.history.shift();tour.cursor--;}
 showTourStop(tour.history[tour.cursor]);
}
function showTourStop({stop,number}){
 suspendTourClock();
 tour.elapsed=0;
 $('tour-progress').textContent=[
  'Stop '+number+' of '+tourStops.length,systems[stop.system].label.split(' · ')[0],
  stop.frame==='none'?null:frames[stop.frame].label.split(' · ')[0],
 ].filter(Boolean).join(' · ');
 logic.value=stop.system;savedFrame=stop.frame;
 const {system,frame}=populateChoices();
 const next=availableChallenges(system,frame).find(c=>c.id===stop.id);
 $('tour-title').textContent=stop.title??next.name;
 $('tour-text').textContent=next.prompt;
 $('tour-back').disabled=tour.cursor===0;
 selectChallenge(next,false);
 tourNote(tour.auto?'Building tableau':'Tour paused');
 if(engine)play();
}
function startTour({focus=true}={}){
 const error=$('error');
 const before={engine,challenge,activeFormula,savedFrame,logic:logic.value,input:entry.value,view:openView,
  scrollLeft:scroll.scrollLeft,scrollTop:scroll.scrollTop,error:error.hidden?'':error.textContent,playing:Boolean(timer)};
 tour={cursor:-1,history:[],draw:tourRotation(),auto:true,before,clock:null,elapsed:0,lastTime:null};
 $('tableau-tour').hidden=false;$('start-tour').setAttribute('aria-expanded','true');
 $('start-tour').textContent='End tour';updateTourButton();
 moveTour(1);
 if(openView!=='3d')void switchView('3d');
 if(focus)$('tour-title').focus();
}
function stopTour(){
 if(!tour)return;
 suspendTourClock();pause();
 const before=tour.before;
 tour=null;engine=before.engine;challenge=before.challenge;activeFormula=before.activeFormula;
 savedFrame=before.savedFrame;logic.value=before.logic;entry.value=before.input;
 $('tableau-tour').hidden=true;$('start-tour').setAttribute('aria-expanded','false');$('start-tour').textContent='Take a tour';
 populateChoices();picker.value=challenge?.id??'';updateHint(challenge);
 $('error').textContent=before.error;$('error').hidden=!before.error;
 if(scene){scene.begin([]);rendered3d=0;}
 void switchView(before.view);update();scroll.scrollTo(before.scrollLeft,before.scrollTop);
 if(modalSymbols(entry.value.trim())!==activeFormula){$('step').disabled=false;$('play').textContent='Prove';}
 if(before.playing)play();
 $('start-tour').focus();
}

$('start-tour').onclick=()=>tour?stopTour():startTour();
$('tour-exit').onclick=stopTour;
$('tour-back').onclick=()=>moveTour(-1);
$('tour-next').onclick=()=>moveTour(1);
$('tour-auto').onclick=()=>{
 if(tour.auto){pauseForInspection();return;}
 tour.auto=true;updateTourButton();
 void switchView('3d');
 if(!timer&&engine&&['ready','running'].includes(engine.state.status))play();
 else queueTourAdvance();
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendTourClock();else queueTourAdvance();});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&tour&&!document.querySelector('dialog[open]'))stopTour();});
$('tableau-form').addEventListener('submit',event=>{
 event.preventDefault();
 if(timer){pauseForInspection();return;}
 pauseTour();
 if(!engine||activeFormula!==modalSymbols(entry.value.trim())||!['ready','running'].includes(engine.state.status)){
  if(challenge?.formula!==modalSymbols(entry.value.trim()))challenge=null;
  begin(true);
 }else play();
});
entry.addEventListener('input',()=>{pause();picker.value='';challenge=null;updateResult();$('play').textContent='Prove';$('step').disabled=false;});
$('step').onclick=()=>{pauseForInspection();if(!engine||activeFormula!==modalSymbols(entry.value.trim()))begin();if(engine)advance();};
logic.onchange=()=>updateChoices(challenge?.id,challenge?null:entry.value);
frameSelect.onchange=()=>{savedFrame=frameSelect.value;updateChoices(challenge?.id,challenge?null:entry.value);};
picker.onchange=()=>{const next=availableChallenges(logic.value,frameSelect.value).find(c=>c.id===picker.value);if(next)selectChallenge(next,!reduce.matches);else entry.focus();};
for(const b of document.querySelectorAll('[data-symbol]'))b.onclick=()=>{
 entry.setRangeText(b.dataset.symbol,entry.selectionStart,entry.selectionEnd,'end');
 entry.dispatchEvent(new Event('input'));entry.focus();
};
for(const b of document.querySelectorAll('[data-dialog]'))b.onclick=()=>{pauseForInspection();$(b.dataset.dialog).showModal();};
$('model-details').onclick=()=>{
 const result=verifiedCountermodel(currentResult());if(!result)return;
 pauseForInspection();renderModel(result);$('model-dialog').showModal();
};
$('show-tableau').onclick=()=>{pauseTour();switchView('2d');};$('show-3d').onclick=()=>{pauseTour();switchView('3d');};
$('pan-view').onclick=()=>{
 holdTourCamera();
 const on=$('pan-view').getAttribute('aria-pressed')!=='true';
 $('pan-view').setAttribute('aria-pressed',String(on));scene?.setPanMode(on);
};
$('reset-view').onclick=()=>{holdTourCamera();scene?.resetView();};$('zoom-in').onclick=()=>scene?.zoomBy(1.25);$('zoom-out').onclick=()=>scene?.zoomBy(.8);
const params=new URL(location.href).searchParams;
const desktop=matchMedia('(min-width: 741px) and (hover: hover) and (pointer: fine)').matches;
const tourOnLoad=desktop&&!reduce.matches&&!['challenge','formula','logic','frame'].some(key=>params.has(key));
if(Object.hasOwn(systems,params.get('logic')))logic.value=params.get('logic');
if(Object.hasOwn(frames,params.get('frame')))savedFrame=params.get('frame');
updateChoices(params.get('challenge'),params.get('formula'),!tourOnLoad&&!reduce.matches);
initializing=false;
void switchView('3d');
if(tourOnLoad)startTour({focus:false});
