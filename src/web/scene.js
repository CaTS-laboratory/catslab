import {ruleInfo,ruleColor,ruleName} from './rules.js';
import {contextBrackets} from './logic.js';
import {branchLayout,uprightTableauLayout,proofLayout,edgeLabelBox} from './proof-layout.js';
import * as THREE from '../vendor/three/three.module.min.js';

// Each assumption owns one vertex. A use is an edge from that vertex to
// the inference; occurrence slots only reserve space during tree layout.
export function makeScene(host,inspect,holdCamera,{tableau=false}={}) {
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0x000000,0);
  const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');host.prepend(canvas);
  const scene=new THREE.Scene(), world=new THREE.Group();scene.add(world);
  const camera=new THREE.OrthographicCamera(-8,8,5,-5,.1,100);
  const gridLength=tableau?34:70;
  let grid,floor=-.8,gridScale=tableau?.65:1,fogDensity=0;
  scene.fog=new THREE.FogExp2();
  const nodes=new Map(), sphere=new THREE.SphereGeometry(.105,14,10), outer=new THREE.RingGeometry(.16,.185,36);
  const diamond=new THREE.CircleGeometry(.145,4),diamondRing=new THREE.RingGeometry(.17,.19,4);
  const dotMat=new Map(['premise','hypothesis','discharged','open','close','fail','selected']
    .map(state=>[state,new THREE.MeshBasicMaterial({side:THREE.DoubleSide})]));
  function applyPalette(){
    const style=getComputedStyle(host),get=name=>style.getPropertyValue('--proof-'+name).trim();
    for(const [state,material] of dotMat)material.color.set(get(state));
    scene.fog.color.set(get('fog'));
    fogDensity=Number(get('fog-density'));scene.fog.density=fogDensity;
    if(grid){scene.remove(grid);grid.dispose()}
    grid=new THREE.GridHelper(gridLength,gridLength,get('grid-axis'),get('grid'));
    grid.position.y=tableau?floor:-2.75;grid.scale.setScalar(gridScale);
    grid.material.transparent=true;grid.material.opacity=Number(get('grid-opacity'));
    grid.material.depthWrite=false;scene.add(grid);schedule();
  }
  // Projection and camera are Three.js; SVG gives each directed edge a
  // persistent arrowhead and an independently positioned, accessible label.
  const svg=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);
  const overlay=svg('svg'),defs=svg('defs');overlay.classList.add('proof-arrows');overlay.setAttribute('aria-label','Inference arrows');overlay.append(defs);host.append(overlay);
  for(const rule of Object.keys(ruleInfo)){
    const marker=svg('marker');marker.id='arrow-'+rule.codePointAt(0)+'-'+rule.at(-1);
    for(const [k,v] of Object.entries({viewBox:'0 0 8 8',refX:7,refY:4,markerWidth:7,markerHeight:7,orient:'auto'}))marker.setAttribute(k,v);
    const tip=svg('path');tip.setAttribute('d','M0 0 L8 4 L0 8 L2 4 Z');tip.setAttribute('fill',ruleColor(rule));marker.append(tip);defs.append(marker);
  }
  const tableauEdges=svg('path'),tableauLimits=svg('path');
  if(tableau){
    tableauEdges.classList.add('tableau-orbit-edge');tableauLimits.classList.add('tableau-orbit-edge');
    tableauLimits.setAttribute('stroke-dasharray','4 3');overlay.append(tableauEdges,tableauLimits);
  }
  const labelLayer=document.createElement('div');labelLayer.className='labels';host.append(labelLayer);
  const slots=new Map(),edges=new Map(),localOwners=new Map();
  let tableauRoot=null,zoom=1,panX=0,panY=0;
  let dots,rings,capacity=0,panMode=false,fitHeight=7,tableauExtent=0;
  const tableauMaterial=tableau?new THREE.MeshBasicMaterial({side:THREE.DoubleSide}):null;
  const startingTilt=tableau?.43:.27,minTilt=tableau?.06:-.15,maxTilt=tableau?1.25:1.15;
  let yaw=-.14, tilt=startingTilt, focus=null, finalLayout=null, fold=null, dragging=null, wasDragged=false, raf=0, last=0;
  let width=0,height=0,span=8,active=true,flight=null,manyPremises=false;
  function orbit(fraction){
    if(!flight)flight={yaw,tilt};
    const t=Math.min(1,Math.max(0,fraction)),s=t*t*(3-2*t);
    yaw=flight.yaw+2*Math.PI*s;tilt=flight.tilt+(tableau?.17:.24)*Math.sin(Math.PI*s)**2;
    if(tableau)tilt=Math.min(maxTilt,tilt);
    view();schedule();
  }
  const temp=new THREE.Vector3(), look=new THREE.Vector3(0,0,0);
  function view(){
    if(!width||!height)return;
    const cy=Math.cos(yaw),sy=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
    const radius=Math.max(18,1.5*span,1.5*tableauExtent);camera.far=radius*3;
    if(tableau)scene.fog.density=fogDensity*18/radius;
    camera.position.set(radius*sy*ct,radius*st,radius*cy*ct);
    camera.lookAt(look);camera.updateMatrixWorld();
    // Keep ample room at the usual angle. At steeper angles or on a narrow
    // screen, expand only as far as the projected vertex bounds require.
    const ratio=width/height,roomX=Math.max(.6,1-32/width),roomY=Math.max(.6,1-40/height);
    let h=Math.max(6.9,span/ratio);
    for(const {target:{x,y,z}} of nodes.values()){
      h=Math.max(h,2*Math.abs(x*cy-z*sy)/(ratio*roomX),2*Math.abs(y*ct-(x*sy+z*cy)*st)/roomY);
    }
    if(fold)h=THREE.MathUtils.lerp(fold.oldHeight,h,fold.mix);
    fitHeight=h;h/=zoom;
    camera.left=(-.5+panX)*h*ratio;camera.right=(.5+panX)*h*ratio;camera.top=(.5+panY)*h;camera.bottom=(-.5+panY)*h;camera.updateProjectionMatrix();
  }
  function schedule(){if(!raf && active)raf=requestAnimationFrame(draw)}
  function resize(){
    const nextWidth=host.clientWidth,nextHeight=host.clientHeight;
    if(tableau&&width!==nextWidth)for(const n of nodes.values())n.labelBox=null;
    width=nextWidth;height=nextHeight;if(!width||!height)return;
    renderer.setSize(width,height,false);if(nodes.size)layout();else {view();schedule()}
  }
  function resetView(){flight=null;yaw=-.14;tilt=startingTilt;zoom=1;panX=0;panY=0;view();schedule()}
  function layout(){
    if(!nodes.size)return;
    if(tableau){
      const tree=uprightTableauLayout(tableauRoot);
      span=Math.max(4,tree.width+1);tableauExtent=tree.height;floor=tree.floor;
      gridScale=Math.max(.65,(tree.width+8)/gridLength);
      grid.position.y=floor;grid.scale.setScalar(gridScale);
      for(const n of nodes.values()){
        const {x,y,z}=tree.positions.get(n.id);n.target.set(x,y,z);
      }
      view();schedule();return;
    }
    const root=slots.get(0),tree=finalLayout??(root?branchLayout(root):null);
    const maxDepth=tree?.depth??0,w=Math.max(3.8,6.7*width/Math.max(height,1)*.74);span=w+2;
    if(finalLayout){
      for(const n of nodes.values()){
        const {x,z,depth}=finalLayout.vertices.get(n.id),level=maxDepth?depth/maxDepth:.5;
        n.target.set(x*w,-2.25+4.7*level,z*w);
      }
      view();schedule();return;
    }
    const premises=[...nodes.values()].filter(n=>n.premise);
    // A high shelf of givens. Multiple rows recede into the scene. Skew
    // the shelf slightly so givens in one row still separate from the side.
    const cols=Math.max(1,Math.min(premises.length,Math.ceil(Math.sqrt(premises.length*1.7)),
      Math.max(2,Math.floor(width/(manyPremises?60:125)))));
    const rows=Math.ceil(premises.length/cols);
    premises.forEach((n,i)=>{
      const row=Math.floor(i/cols),count=Math.min(cols,premises.length-row*cols);
      const across=(i%cols+.5)/count-.5,back=rows>1?row/(rows-1)-.5:0;
      n.target.set((across+back*.14)*w,2.8+back*.28,(across*.38-back*.65)*w);
      n.mesh.position.copy(n.target);
    });
    const uses=new Map();
    for(const slot of slots.values()){
      if(!slot.ref?.startsWith('H'))continue;
      const points=uses.get(slot.ref)??[];points.push(tree.positions.get(slot.id));uses.set(slot.ref,points);
    }
    for(const n of nodes.values()){
      if(n.premise)continue;
      let {x,z,depth}=tree.positions.get(n.assumption?n.parent.id:n.id);
      if(n.assumption){
        const points=uses.get(n.id);
        if(points){
          x=points.reduce((s,p)=>s+p.x,0)/points.length;z=points.reduce((s,p)=>s+p.z,0)/points.length;
          depth=Math.max(...points.map(p=>p.depth));
        }else{x+=n.side*.085;z-=n.side*.075;depth++}
      }
      const level=maxDepth?Math.min(1,depth/maxDepth):.35;
      n.target.set(x*w,-2.1+(premises.length?3.35:4.1)*level,z*w);
    }
    view();schedule();
  }
  function removeNode(n){world.remove(n.mesh,n.ring);n.label.remove()}
  function removeEdge(e){e.group?.remove();e.label?.remove()}
  function clear(){
    for(const n of [...nodes.values(),...(fold?.ghosts??[])])removeNode(n);
    for(const e of edges.values())removeEdge(e);
    edges.clear();slots.clear();nodes.clear();localOwners.clear();focus=null;finalLayout=null;fold=null;tableauRoot=null;resetView();
    if(tableau){
      span=4;tableauExtent=0;floor=-.8;gridScale=.65;grid.position.y=floor;grid.scale.setScalar(gridScale);
      if(dots)dots.count=rings.count=0;
      tableauEdges.setAttribute('d','');tableauLimits.setAttribute('d','');
    }
  }
  function addNode(id,formula,assumption,title,parent=null){
    const premise=assumption&&id.startsWith('A'),local=assumption&&!premise;
    const state=premise?'premise':local?'hypothesis':'open';
    const mesh=tableau?new THREE.Object3D():new THREE.Mesh(local?diamond:sphere,dotMat.get(state));
    const ring=tableau?new THREE.Object3D():new THREE.Mesh(local?diamondRing:outer,dotMat.get(state));
    if(!tableau)world.add(mesh,ring);
    mesh.position.copy(parent?.mesh.position??new THREE.Vector3(0,-1.5,0));
    const label=document.createElement('button'),expr=document.createElement('span'),deps=document.createElement('small');
    label.type='button';label.className='node-label';expr.textContent=formula;label.append(expr,deps);label.title=title;
    label.setAttribute('aria-label','Inspect '+(assumption?title:'branch '+(id+1)+': '+title));
    if(assumption){label.dataset.assumption=id;if(premise)label.dataset.premise=id;else label.dataset.hypothesis=id}
    label.onclick=e=>{if(!e.detail||(!tableau&&!wasDragged))inspect(id)};labelLayer.append(label);
    const n={id,formula,assumption,premise,mesh,ring,label,deps,target:new THREE.Vector3(),parent,state};
    nodes.set(id,n);return n;
  }
  function addAssumption(h){
    if(nodes.has(h.name))return nodes.get(h.name);
    const owner=localOwners.get(h.name),suffix=' '+contextBrackets([h.name]);
    const n=addNode(h.name,h.formula,true,h.formula+suffix+(owner?' · Temporary hypothesis':' · Given premise'),owner?.node);
    n.deps.textContent=suffix;
    n.side=owner?.side??1;return n;
  }
  function addEdge(id,source,target,rule){
    const color=ruleColor(rule),group=svg('g'),path=svg('path'),title=svg('title');
    title.textContent=ruleName(rule)+': '+source.formula+' to '+target.formula;
    path.setAttribute('stroke',color);path.setAttribute('marker-end','url(#arrow-'+rule.codePointAt(0)+'-'+rule.at(-1)+')');
    group.append(title,path);overlay.append(group);
    const label=document.createElement('span');label.className='edge-label';label.style.visibility='hidden';label.textContent=rule;label.title=title.textContent;label.style.color=color;labelLayer.append(label);
    group.dataset.rule=rule;group.dataset.source=source.id;group.dataset.target=target.id;
    const similar=[...edges.values()].filter(e=>e.source===source&&e.target===target);
    const e={id,source,target,rule,group,path,label,lane:similar.length};edges.set(id,e);
  }
  function begin(premises){clear();manyPremises=premises.length>6;host.classList.toggle('many-premises',manyPremises);premises.forEach(addAssumption);layout()}
  function appendTableau(lines){
    for(const row of lines){
      const parent=nodes.get(row.parent),slot={id:row.id,kids:[]};
      slots.set(row.id,slot);
      if(parent)slots.get(row.parent).kids.push(slot);else tableauRoot=slot;
      const n=addNode(row.id,row.id+'. '+row.text,false,row.text+'; '+row.rule,parent);
      n.label.setAttribute('aria-label','Inspect tableau line '+row.id+': '+row.text);
      n.state=row.type==='closed'?'close':row.type==='limit'?'fail':row.type==='open'?'hypothesis':'open';
      if(parent)edges.set(row.id,{source:parent,target:n});
      focus=row.id;
    }
    if(lines.length)layout();
  }
  function finish(proof){
    finalLayout=proofLayout(proof);focus=null;
    const keep=finalLayout.positions,refs=new Set([...keep.keys()].map(id=>slots.get(id).ref).filter(Boolean));
    const root=nodes.get(proof.ref??proof.id);
    fold={start:performance.now(),mix:0,oldHeight:camera.top*2,from:new Map(),ghosts:[]};
    for(const e of edges.values())e.retiring=!keep.has(e.id);
    for(const [id,n] of nodes){
      fold.from.set(id,n.mesh.position.clone());
      if(n.assumption?refs.has(id):keep.has(id)){if(!n.assumption)n.state='selected';continue}
      let anchor=n.parent;while(anchor&&!keep.has(anchor.id))anchor=anchor.parent;
      n.anchor=anchor??root;n.label.remove();nodes.delete(id);fold.ghosts.push(n);
    }
    layout();
  }
  function event(e){
    if(e.type==='open'||e.type==='use'){
      const parent=nodes.get(e.parent),slot={id:e.id,ref:e.ref,kids:[]};
      slots.set(e.id,slot);slots.get(e.parent)?.kids.push(slot);
      e.scope.filter(h=>h.name.startsWith('H')).forEach(addAssumption);
      let n;
      if(e.ref)n=nodes.get(e.ref);
      else{
        const names=e.scope.map(h=>h.name),title=e.formula+' '+contextBrackets(e.scope.map(h=>h.name+': '+h.formula));
        n=addNode(e.id,e.formula,false,title,parent);
        const locals=names.filter(n=>n.startsWith('H'));
        if(!parent)n.deps.textContent=' '+contextBrackets(names);
        else if(locals.length)n.deps.textContent=' · under '+locals.join(', ');
      }
      if(parent)addEdge(e.id,n,parent,parent.attempt);
      focus=n.id;layout();
    }else if(e.type==='done'){finish(e.proof)}
    else{
      const n=nodes.get(e.id);if(!n)return;focus=e.id;
      if(e.type==='try'){n.attempt=e.rule;e.introduced.forEach((h,i)=>localOwners.set(h.name,{node:n,side:i%2?1:-1}))}
      if(e.type==='close'){
        n.state='close';n.deps.textContent=' '+contextBrackets(e.required);n.label.title+=' · '+ruleName(e.rule);
        for(const name of e.discharged){
          const h=nodes.get(name);if(!h)continue;
          h.state='discharged';h.deps.textContent=' '+contextBrackets([name])+' · discharged';h.label.title+=' · Discharged by '+e.rule;
          h.label.setAttribute('aria-label','Inspect '+h.label.title);
        }
      }
      if(e.type==='fail')n.state='fail';
    }
    schedule();
  }
  const project=n=>{temp.copy(n.mesh.position).project(camera);return {x:(temp.x+1)*width/2,y:(1-temp.y)*height/2}};
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const visible=(p,margin=0)=>p.x>=-margin&&p.x<=width+margin&&p.y>=-margin&&p.y<=height+margin;
  function makeInstances(geometry){
    const batch=new THREE.InstancedMesh(geometry,tableauMaterial,capacity);
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);batch.frustumCulled=false;world.add(batch);
    return batch;
  }
  const transform=new THREE.Matrix4(),rotation=new THREE.Quaternion(),size=new THREE.Vector3();
  function drawTableauGeometry(){
    if(nodes.size>capacity){
      for(const batch of [dots,rings])if(batch){world.remove(batch);batch.dispose();}
      capacity=2**Math.ceil(Math.log2(nodes.size));
      dots=makeInstances(sphere);rings=makeInstances(outer);
    }
    if(dots){
      let dotCount=0,ringCount=0;
      for(const n of nodes.values()){
        if(!visible(n.screen,22))continue;
        const hot=n.id===focus,color=dotMat.get(n.state).color;
        dots.setMatrixAt(dotCount,transform.compose(n.mesh.position,rotation,size.setScalar(hot?1.35:1)));
        dots.setColorAt(dotCount++,color);
        if(n.state!=='fail'){
          rings.setMatrixAt(ringCount,transform.compose(n.mesh.position,camera.quaternion,size.setScalar(hot?1.2:.8)));
          rings.setColorAt(ringCount++,color);
        }
      }
      for(const [batch,count] of [[dots,dotCount],[rings,ringCount]]){
        batch.count=count;batch.instanceMatrix.needsUpdate=true;
        if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
      }
    }
    const ordinary=[],limited=[];
    for(const {source,target} of edges.values()){
      const a=source.screen,b=target.screen;
      if((a.x<0&&b.x<0)||(a.x>width&&b.x>width)||(a.y<0&&b.y<0)||(a.y>height&&b.y>height))continue;
      const path=target.state==='fail'?limited:ordinary;
      const r=x=>Math.round(x*10)/10;
      path.push('M'+r(a.x)+' '+r(a.y)+'L'+r(b.x)+' '+r(b.y));
    }
    tableauEdges.setAttribute('d',ordinary.join(''));tableauLimits.setAttribute('d',limited.join(''));
  }
  function draw(time){
    raf=0;if(!width||!height||!active)return;
    const delta=Math.min(.06,Math.max(.008,(time-last)/1000));last=time;let moving=false;
    if(fold){
      const t=clamp((time-fold.start)/700,0,1);fold.mix=t*t*(3-2*t);
      for(const n of nodes.values())n.mesh.position.lerpVectors(fold.from.get(n.id),n.target,fold.mix);
      for(const n of fold.ghosts)n.mesh.position.lerpVectors(fold.from.get(n.id),n.anchor.mesh.position,fold.mix);
      if(t===1){fold.ghosts.forEach(removeNode);for(const [id,e] of edges)if(e.retiring){removeEdge(e);edges.delete(id)}fold=null}else moving=true;
      view();
    }else{
      for(const n of nodes.values()){n.mesh.position.lerp(n.target,1-Math.exp(-delta*12));if(n.mesh.position.distanceToSquared(n.target)>.0003)moving=true}
    }
    camera.updateMatrixWorld();
    for(const n of [...nodes.values(),...(fold?.ghosts??[])]){
      if(tableau){n.screen=project(n);continue;}
      n.mesh.material=dotMat.get(n.state);n.ring.material=n.mesh.material;n.ring.position.copy(n.mesh.position);n.ring.quaternion.copy(camera.quaternion);
      if(n.assumption&&!n.premise)n.mesh.quaternion.copy(camera.quaternion);
      const hot=n.id===focus||n.id===0,scale=n.anchor?1-fold.mix:1;
      n.mesh.scale.setScalar(scale*(hot?1.5:1));n.ring.scale.setScalar(scale*(hot?1.3:.8));n.ring.visible=n.state!=='fail';n.screen=project(n);
    }
    const taken=[];
    const rect=(x,y,w,h)=>({x:clamp(x-w/2,2,width-w-2),y:clamp(y,1,height-h-1),w,h});
    const free=b=>!taken.some(a=>a.x<b.x+b.w+2&&a.x+a.w+2>b.x&&a.y<b.y+b.h+1&&a.y+a.h+1>b.y);
    const labelAt=(el,b)=>{el.style.transform='translate('+b.x+'px,'+b.y+'px)';taken.push(b)};
    if(tableau)for(const n of nodes.values())if(!n.labelBox&&visible(n.screen))n.labelBox=[n.label.offsetWidth,n.label.offsetHeight];
    for(const n of [...nodes.values()].sort((a,b)=>Number(b.assumption)-Number(a.assumption)||Number(b.id===focus)-Number(a.id===focus))){
      const el=n.label,p=n.screen;
      if(tableau&&!visible(p)){el.style.visibility='hidden';continue;}
      const [w,h]=n.labelBox??[el.offsetWidth,el.offsetHeight];
      let b=rect(p.x,p.y+9,w,h);
      if(n.assumption)while(!free(b)&&b.y+2*h+2<height)b.y+=h+2;
      const show=free(b);el.style.visibility=show?'visible':'hidden';el.dataset.state=n.state;if(show)labelAt(el,b);
    }
    if(tableau)drawTableauGeometry();else for(const e of edges.values()){
      const a=e.source.screen,b=e.target.screen,dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
      const ux=dx/len,uy=dy/len,bend=e.lane?(e.lane%2?1:-1)*Math.ceil(e.lane/2)*25:0;
      const trim=Math.min(10,len*.2),start=e.retiring?fold.mix:0;
      const p={x:a.x+dx*start+ux*trim*(1-start),y:a.y+dy*start+uy*trim*(1-start)};
      const q={x:b.x-ux*trim*(1-start),y:b.y-uy*trim*(1-start)};
      const c={x:(p.x+q.x)/2-uy*bend*(1-start),y:(p.y+q.y)/2+ux*bend*(1-start)};
      e.path.setAttribute('d','M'+p.x+' '+p.y+' Q'+c.x+' '+c.y+' '+q.x+' '+q.y);
      if(e.source.state==='fail'||e.retiring)e.path.setAttribute('stroke-dasharray','4 3');
      const box=edgeLabelBox(p,c,q,e.label.offsetWidth,e.label.offsetHeight,width,height,free);
      e.label.style.visibility=box?'visible':'hidden';
      if(box)labelAt(e.label,box);
    }
    renderer.render(scene,camera);if(moving)schedule();
  }
  function grab(){flight=null;holdCamera()}
  host.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||dragging)return;
    const label=e.target.closest('.node-label');
    grab();wasDragged=false;dragging={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,label};
    // Tableau labels are projected, and may move or disappear during a drag.
    // Keep capture on the stationary viewport instead of the animated label.
    const capture=tableau?host:label??host;
    try{capture.setPointerCapture(e.pointerId)}catch{/* A window listener still handles the tableau gesture. */}
  });
  const pointerTarget=tableau?window:host,gestures=new AbortController();
  pointerTarget.addEventListener('pointermove',e=>{
    if(!dragging||dragging.id!==e.pointerId)return;
    if(!wasDragged&&Math.hypot(e.clientX-dragging.startX,e.clientY-dragging.startY)<3)return;
    wasDragged=true;
    if(tableau&&e.cancelable)e.preventDefault();
    if(tableau&&(e.shiftKey||panMode)){panX+=(dragging.x-e.clientX)/width;panY+=(e.clientY-dragging.y)/height;}
    else{yaw+=(dragging.x-e.clientX)*.008;tilt=clamp(tilt+(e.clientY-dragging.y)*.006,minTilt,maxTilt);}
    dragging.x=e.clientX;dragging.y=e.clientY;view();schedule();
  },{passive:false,signal:gestures.signal});
  pointerTarget.addEventListener('pointerup',e=>{
    if(dragging?.id!==e.pointerId)return;
    const {label,startX,startY}=dragging;dragging=null;
    if(Math.hypot(e.clientX-startX,e.clientY-startY)>=3)wasDragged=true;
    // A tap still inspects the line, even though the viewport owns capture.
    if(tableau&&!wasDragged&&label){
      const node=[...nodes.values()].find(n=>n.label===label);
      if(node)inspect(node.id);
    }
  },{signal:gestures.signal});
  for(const type of ['pointercancel','lostpointercapture'])
    pointerTarget.addEventListener(type,e=>{if(dragging?.id===e.pointerId)dragging=null},{signal:gestures.signal});
  if(tableau)window.addEventListener('blur',()=>{dragging=null},{signal:gestures.signal});
  host.addEventListener('dblclick',()=>{grab();resetView()});
  function zoomBy(factor,x=0,y=0){
    grab();const before=zoom;zoom=clamp(zoom*factor,1,Math.max(10,fitHeight/3));
    panX=(panX+x)*zoom/before-x;panY=(panY+y)*zoom/before-y;
    view();schedule();
  }
  if(tableau)host.addEventListener('wheel',e=>{
    e.preventDefault();const rect=host.getBoundingClientRect();
    zoomBy(Math.exp(-e.deltaY*.003),(e.clientX-rect.left)/width-.5,.5-(e.clientY-rect.top)/height);
  },{passive:false});
  host.addEventListener('keydown',e=>{
    if(tableau&&['+','=','-'].includes(e.key)){e.preventDefault();zoomBy(e.key==='-'?.8:1.25);return;}
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;
    e.preventDefault();grab();if(e.key==='Home')return resetView();
    if(tableau&&(e.shiftKey||panMode)){panX+=e.key==='ArrowLeft'?-.12:e.key==='ArrowRight'?.12:0;panY+=e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0;view();schedule();return;}
    yaw+=e.key==='ArrowLeft'?-.14:e.key==='ArrowRight'?.14:0;
    tilt=clamp(tilt+(e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0),minTilt,maxTilt);view();schedule();
  });
  const themeWatch=new MutationObserver(applyPalette);
  themeWatch.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  const sizeWatch=new ResizeObserver(resize);sizeWatch.observe(host);
  applyPalette();resize();
  return {event,begin,appendTableau,zoomBy,resize,orbit,setPanMode(value){panMode=value;},get arranging(){return !!fold},stop(){active=false;gestures.abort();themeWatch.disconnect();sizeWatch.disconnect();cancelAnimationFrame(raf);grid.dispose();dots?.dispose();rings?.dispose();tableauMaterial?.dispose();for(const mat of dotMat.values())mat.dispose();renderer.dispose()},resetView}
}
