import {mkdir,rm,copyFile,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {catsContent,portraitFiles,routeData} from './cats-content.mjs';
import {challengeGroups,defaultChallenge} from '../src/cats/challenges.js';
import {frames,systems} from '../src/cats/systems.js';

const root=fileURLToPath(new URL('../',import.meta.url)),dist=path.join(root,'cats-dist');
await rm(dist,{recursive:true,force:true});
await mkdir(path.join(dist,'assets'),{recursive:true});
for(const f of ['modal.js','tableau.js','tableau-app.js','challenges.js','systems.js','tour.js'])
 await copyFile(path.join(root,'src/cats',f),path.join(dist,'assets',f));
// Use RAIR’s Three.js scene and branch layout for the Cats tableau.
await mkdir(path.join(dist,'vendor/three'),{recursive:true});
for(const name of ['LICENSE','three.core.min.js','three.module.min.js'])
 await copyFile(path.join(root,'public/vendor/three',name),path.join(dist,'vendor/three',name));
for(const name of ['scene.js','proof-layout.js','rules.js','logic.js','formula.js','equation-search.js','problems.js'])
 await copyFile(path.join(root,'src/web',name),path.join(dist,'assets',name));
await copyFile(path.join(root,'public/site.css'),path.join(dist,'site.css'));
await copyFile(path.join(root,'src/web/theme.js'),path.join(dist,'assets/theme.js'));
await copyFile(path.join(root,'src/cats/cats.css'),path.join(dist,'cats.css'));
// Keep the viewport script and stylesheet paired across rapid Pages releases.
const assetHash=createHash('sha256');
for(const file of ['assets/tableau-app.js','assets/scene.js','cats.css','site.css'])assetHash.update(await readFile(path.join(dist,file)));
const assetVersion=assetHash.digest('hex').slice(0,12);
await mkdir(path.join(dist,'brand'),{recursive:true});
await copyFile(path.join(root,'public/brand/rpi-white.svg'),path.join(dist,'brand/rpi-white.svg'));
await mkdir(path.join(dist,'portraits'),{recursive:true});
for(const name of portraitFiles)
 await copyFile(path.join(root,'public/portraits',name),path.join(dist,'portraits',name));

const routes=[['/','Home'],['/members/','Members'],['/publications/','Publications'],['/projects/','Projects'],['/prospective-students/','Prospective students']];
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const options=challengeGroups('classical','k').map(({label,items})=>'<optgroup label="'+esc(label)+'">'+items.map(c=>'<option value="'+c.id+'"'+(c.id===defaultChallenge.id?' selected':'')+'>'+esc(c.name)+'</option>').join('')+'</optgroup>').join('');
const selectOptions=(choices,selected)=>Object.entries(choices).map(([id,{label}])=>
 '<option value="'+id+'"'+(id===selected?' selected':'')+'>'+esc(label)+'</option>').join('');
const resources=`<aside class="resources" aria-label="Lab links">
<details class="linkset" open><summary>Quick Links</summary>
<div class="resource-list">
<a href="https://faculty.rpi.edu/thomas-ferguson">Thomas Ferguson’s faculty page</a>
<a href="https://rairlab.github.io/logic-group/">Rensselaer Logic Group</a>
<a href="https://github.com/CaTS-laboratory">Cats Lab GitHub</a>
<a href="https://hass.rpi.edu/cognitive-science/cognitive-science-phd">Cognitive Science Ph.D.</a>
</div></details>
</aside>`;
const dialog=(id,title,body)=>`<dialog class="proof-dialog cats-dialog" id="${id}" aria-labelledby="${id}-title">
<div class="dialog-head"><h2 id="${id}-title">${title}</h2><form method="dialog"><button type="submit">Close</button></form></div>
<div class="cats-dialog-body">${body}</div></dialog>`;
const adaptResources=`<script>{
 const mobile=matchMedia('(max-width:740px)'),resources=document.querySelector('.resources'),groups=resources.querySelectorAll('.linkset');
 resources.classList.add('resource-menus');
 const nav=document.querySelector('.landing-nav'),menu=matchMedia('(max-width:740px), (max-width:960px) and (max-height:550px)'),short=matchMedia('(max-height:550px)');
 const adapt=()=>{nav.open=!menu.matches;groups.forEach(group=>{group.open=!mobile.matches&&!short.matches})};
 adapt();for(const query of [mobile,menu,short])query.addEventListener('change',adapt);
 for(const group of groups)group.addEventListener('toggle',()=>{if(mobile.matches&&group.open)for(const other of groups)if(other!==group)other.open=false});
 document.addEventListener('pointerdown',event=>{if(menu.matches&&!nav.contains(event.target))nav.open=false;if(mobile.matches&&!resources.contains(event.target))for(const group of groups)group.open=false});
 nav.addEventListener('keydown',event=>{if(menu.matches&&event.key==='Escape'&&nav.open){nav.open=false;nav.querySelector('summary').focus()}});
 resources.addEventListener('keydown',event=>{if(mobile.matches&&event.key==='Escape'){const group=event.target.closest('details');if(group?.open){group.open=false;group.querySelector('summary').focus()}}});
}</script>`;
const home=`<div class="board">${resources}${adaptResources}<section class="proof-panel tableau-panel" aria-labelledby="exhibit-title">
<div class="proof-head"><h2 id="exhibit-title">Tableau prover</h2><span id="status" role="status">Ready</span></div>
<form id="tableau-form">
 <div class="tableau-choices">
  <label>Logic<select id="logic-system">${selectOptions(systems,'classical')}</select></label>
  <label>Frame<select id="modal-frame">${selectOptions(frames,'k')}</select></label>
  <label>Challenge<select id="challenge"><option value="">Custom formula</option>${options}</select></label>
 </div>
 <div class="tableau-formula-label"><label for="formula">Formula</label></div>
 <div class="tableau-input">
  <input id="formula" class="math" maxlength="300" value="${defaultChallenge.formula}" spellcheck="false" autocapitalize="off" autocomplete="off" required>
  <button type="submit" id="play">Prove</button><button type="button" id="step">Step</button>
 </div>
 <div class="tableau-symbols" aria-label="Insert a symbol">
  ${[['¬','negation'],['∧','conjunction'],['∨','disjunction'],['→','implication'],['□','necessity'],['◇','possibility'],['⊨','entailment']].map(([symbol,label])=>'<button type="button" data-symbol="'+symbol+'" aria-label="Insert '+label+'">'+symbol+'</button>').join('')}
 </div>
 <p id="error" role="alert" hidden></p>
</form>
<div class="tableau-tools">
 <div class="tableau-view-switch" role="group" aria-label="Proof view">
  <button type="button" id="show-tableau" aria-pressed="false">2D</button>
  <button type="button" id="show-3d" aria-pressed="true">3D</button>
 </div>
 <div id="orbit-tools"><button type="button" id="zoom-in" aria-label="Zoom in">+</button><button type="button" id="zoom-out" aria-label="Zoom out">−</button><button type="button" id="pan-view" aria-pressed="false" title="Toggle pan mode; turn off to rotate">Pan</button><button type="button" id="reset-view" title="Fit and restore rotation">Fit</button></div>
 <div class="tableau-help"><button type="button" id="start-tour" aria-controls="tableau-tour" aria-expanded="false">Tour</button><button type="button" data-dialog="hint-dialog" id="open-hint">Hint</button><button type="button" data-dialog="guide-dialog">Help</button></div>
</div>
<div class="tableau-display">
 <section id="tableau-tour" aria-labelledby="tour-title" hidden>
  <div class="tour-info" aria-live="polite"><p id="tour-progress" class="tour-progress"></p><h3 id="tour-title" tabindex="-1"></h3><p id="tour-text"></p></div>
  <div class="tour-controls">
   <div class="tour-actions"><button type="button" id="tour-back">Back</button><button type="button" id="tour-next">Next</button><button type="button" id="tour-auto" aria-pressed="false">Auto</button><button type="button" id="tour-exit">Exit tour</button></div>
   <p id="tour-countdown" class="tour-progress"></p>
  </div>
 </section>
 <div id="tableau-scroll" hidden tabindex="0" role="region" aria-label="Numbered tableau" aria-describedby="tableau-key"><div id="tableau-chart"></div></div>
 <div id="proof-stage" tabindex="0" role="region" aria-label="Interactive 3D tableau" aria-describedby="tableau-key"></div>
</div>
<div class="tableau-footer">
 <p id="tableau-key">× closed, ○ open</p>
 <p id="orbit-hint">Drag to rotate. Scroll to zoom.</p>
 <span id="count">0 steps</span>
 <button type="button" id="model-details" aria-haspopup="dialog" aria-controls="model-dialog" hidden>Countermodel</button>
</div>
${dialog('hint-dialog','Challenge hint','<p id="challenge-prompt"></p><p id="challenge-hint"></p>')}
${dialog('guide-dialog','How to read a tableau',`
<p>The prover assumes every premise and tests whether the conclusion can fail. Each rule adds formulas below the current branch or splits it into alternatives. Click a line in either view to see its rule and source lines.</p>
<p>A branch closes (×) when its signs conflict. If all branches close, the argument is valid. An open branch (○) gives a countermodel. A step or world limit leaves the result inconclusive.</p>
<p>The tour starts on desktop and can be opened elsewhere with <strong>Tour</strong>. Pause the camera to inspect a proof, or move between examples with Back and Next. Drag to rotate; Shift-drag or Pan to move; scroll or use + and − to zoom.</p>
<p><strong>Classical and relevant B:</strong> T means true and F means false. <strong>LP, FDE, and AC:</strong> +t and +f mark truth and falsity support; −t and −f mark their absence. AC also permits an undefined coordinate (?t or ?f).</p>
<p>In modal logic, R(w0, w1) means w1 is accessible from w0. Basic relevance logic B uses ternary links and a Routley star. AC uses analytic containment between two formulas. The prover handles propositional formulas and their supported modal extensions.</p>
<p>Use <code>p, ¬p ⊨ q</code> for an inference. ASCII alternatives include <code>!</code>, <code>&amp;</code>, <code>|</code>, <code>-&gt;</code>, <code>|-</code>, <code>[]</code>, and <code>&lt;&gt;</code>.</p>
<p>Tableau layout inspired by <a href="https://www.umsu.de/trees/">Wolfgang Schwarz’s Tree Proof Generator</a>. The 3D view uses the RAIR proof explorer’s orbit controls and branch layout.</p>`)}
${dialog('line-dialog','Tableau line','<p id="line-text" class="math"></p><p id="line-rule"></p><div id="line-sources"></div>')}
${dialog('model-dialog','Countermodel','<div id="model-result"></div>')}
</section></div><script type="module" src="./assets/tableau-app.js?v=${assetVersion}"></script>`;

for(const [route,label] of routes){
 const landing=route==='/';
 const prefix=landing?'./':'../';
 const titleTag=landing?'h1':'span';
 const {title=label,description='Research in modal logic, automated reasoning, and machine intelligence at Rensselaer Polytechnic Institute.'}=routeData[route]??{};
 const menu=routes.map(([u,n])=>'<a href="'+prefix+u.slice(1)+'"'+(u===route?' aria-current="page"':'')+'>'+n+'</a>').join('');
 const body=landing?home:catsContent(route);
 const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="theme-color" content="#121518">
<meta name="description" content="${esc(description)}">
<title>${esc(title)} | Cats Lab</title><script src="${prefix}assets/theme.js"></script>
<link rel="stylesheet" href="${prefix}site.css?v=${assetVersion}"><link rel="stylesheet" href="${prefix}cats.css?v=${assetVersion}"></head>
<body${landing?' class="landing"':''}><a class="skip" href="#main">Skip to content</a><header>
<div class="wrap bar">
<div class="institutional-marks"><a class="brand cats-logo" href="${prefix}" aria-label="Cats Lab home"><span>CAT<span class="catmark">S</span></span><small>LAB</small></a>
<a class="institute" href="https://www.rpi.edu/" aria-label="RPI homepage"><img src="${prefix}brand/rpi-white.svg" width="500" height="302" alt="RPI"></a></div>
<${titleTag} class="lab-title">Cats Lab</${titleTag}>
${landing?'<details open class="landing-nav"><summary>Menu</summary>':''}<nav class="nav" aria-label="Main">${menu}<button type="button" class="theme-toggle" aria-label="Dark mode" aria-pressed="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></g><path class="moon" d="M20.5 14a9 9 0 0 1-10.6-10.6A9 9 0 1 0 20.5 14Z"/></svg></button></nav>${landing?'</details>':''}</div></header>
<main id="main" class="wrap">${body}</main><footer class="footer"><div class="wrap foot"><span>Cats Lab</span><span>Rensselaer Polytechnic Institute, Troy, New York</span></div></footer></body></html>`;
 const dir=path.join(dist,route);
 await mkdir(dir,{recursive:true}); await writeFile(path.join(dir,'index.html'),html);
}
console.log('Built '+routes.length+' Cats Lab pages to cats-dist/');
