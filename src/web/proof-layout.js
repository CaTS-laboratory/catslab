// Pack sibling deductions along one floor axis, then use the perpendicular
// axis at the next fork. A one-input rule lines up vertically with its input.
// A level's contour [minU, minV, maxU, maxV] only reserves the space it uses.
export function branchLayout(root){
  function pack(step,axis){
    const children=step.kids.map(k=>pack(k,step.kids.length>1?1-axis:axis));
    const layers=[];
    for(const child of children){
      let shift=0;
      for(let d=0;d<Math.min(layers.length,child.layers.length);d++)
        shift=Math.max(shift,layers[d][axis+2]+1-child.layers[d][axis]);
      child.offset=shift;
      for(const [d,box] of child.layers.entries()){
        const bounds=layers[d]??=[Infinity,Infinity,-Infinity,-Infinity];
        for(let j=0;j<2;j++){
          const delta=j===axis?shift:0;
          bounds[j]=Math.min(bounds[j],box[j]+delta);
          bounds[j+2]=Math.max(bounds[j+2],box[j+2]+delta);
        }
      }
    }
    const center=(children.at(-1)?.offset??0)/2;
    for(const child of children)child.offset-=center;
    for(const box of layers){box[axis]-=center;box[axis+2]-=center}
    return {id:step.id,axis,children,layers:[[0,0,0,0],...layers]};
  }
  const tree=pack(root,0),positions=new Map();
  function place(n,u,v,depth){
    // Turn the two fork axes away from the default front and side views.
    positions.set(n.id,{x:.8*u+.6*v,z:.6*u-.8*v,depth});
    for(const child of n.children)
      place(child,u+(n.axis===0?child.offset:0),v+(n.axis===1?child.offset:0),depth+1);
  }
  place(tree,0,0,0);
  let x0=0,x1=0,z0=0,z1=0;
  for(const {x,z} of positions.values()){
    x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);
  }
  const xSpan=x1-x0,zSpan=z1-z0,floor=.7*Math.max(1,xSpan,zSpan);
  for(const p of positions.values()){
    p.x=(p.x-(x0+x1)/2)/Math.max(floor,xSpan);
    p.z=(p.z-(z0+z1)/2)/Math.max(floor,zSpan);
  }
  return {positions,depth:tree.layers.length-1};
}

// For an upright tableau, keep real spacing as it grows. Bounding each
// subtree once avoids copying an entire contour for every line in a chain.
export function uprightTableauLayout(root){
  const order=[],stack=[{slot:root,axis:0,depth:0}];
  while(stack.length){
    const node=stack.pop();order.push(node);
    const {slot,axis,depth}=node;
    node.kids=slot.kids.map(k=>({slot:k,axis:slot.kids.length>1?1-axis:axis,depth:depth+1}));
    for(const child of node.kids)stack.push(child);
  }
  for(let i=order.length-1;i>=0;i--){
    const node=order[i],{axis,kids}=node;
    let right;
    for(const child of kids){
      child.offset=right===undefined?0:right+1-child.bounds[axis];
      right=child.offset+child.bounds[axis+2];
    }
    const center=(kids.at(-1)?.offset??0)/2;
    node.bounds=[0,0,0,0];
    for(const child of kids){
      child.offset-=center;
      for(let d=0;d<2;d++){
        const delta=d===axis?child.offset:0;
        node.bounds[d]=Math.min(node.bounds[d],child.bounds[d]+delta);
        node.bounds[d+2]=Math.max(node.bounds[d+2],child.bounds[d+2]+delta);
      }
    }
  }
  const positions=new Map(),first=order[0];first.u=0;first.v=0;
  let minX=0,maxX=0,minZ=0,maxZ=0,depth=0;
  for(const node of order){
    const {u,v,axis,kids}=node,x=2.05*(.8*u+.6*v),z=2.05*(.6*u-.8*v);
    positions.set(node.slot.id,{x,z,depth:node.depth});
    depth=Math.max(depth,node.depth);
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
    for(const child of kids){child.u=u+(axis===0?child.offset:0);child.v=v+(axis===1?child.offset:0);}
  }
  const height=depth*.62;
  for(const p of positions.values()){
    p.x-=(minX+maxX)/2;p.z-=(minZ+maxZ)/2;
    p.y=p.depth*.62-height/2;
  }
  return {positions,height,width:Math.max(maxX-minX,maxZ-minZ),floor:-height/2-.8};
}

export function proofLayout(proof){
  const {positions,depth}=branchLayout(proof),vertices=new Map(),uses=new Map();
  // One physical vertex per named input, even when the proof cites it in
  // distant branches. Place a shared input between its consumers in 3D.
  function collect(p,parent){
    const at=positions.get(p.id);
    if(p.ref){
      const refs=uses.get(p.ref)??[];
      refs.push({at,consumer:parent?positions.get(parent.id):at});uses.set(p.ref,refs);
    }else vertices.set(p.id,{...at});
    p.kids.forEach(k=>collect(k,p));
  }
  collect(proof,null);
  for(const [name,refs] of uses){
    if(refs.length===1){vertices.set(name,{...refs[0].at});continue}
    const mean=axis=>refs.reduce((sum,r)=>sum+r.consumer[axis],0)/refs.length;
    vertices.set(name,{x:mean('x'),z:mean('z'),depth:Math.max(...refs.map(r=>r.at.depth))});
  }
  // Merging repeated references can put an input on another vertex. Resolve
  // just these local collisions; nodes at different heights may share a spot.
  const layers=new Map();
  for(const p of vertices.values()){
    const layer=layers.get(p.depth)??[];layer.push(p);layers.set(p.depth,layer);
  }
  for(const layer of layers.values()){
    const gap=Math.min(.095,.55/Math.sqrt(layer.length));
    for(let pass=0;pass<8;pass++){
      let moved=false;
      for(let i=0;i<layer.length;i++)for(let j=0;j<i;j++){
        const a=layer[j],b=layer[i],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
        if(d>=gap-.0001)continue;
        const move=(gap-d)/2,ux=d?dx/d:.6,uz=d?dz/d:.8;
        a.x-=move*ux;a.z-=move*uz;b.x+=move*ux;b.z+=move*uz;moved=true;
      }
      if(!moved)break;
    }
  }
  return {positions,vertices,depth};
}

/** A rule label stays on its own projected edge or is omitted for this frame. */
export function edgeLabelBox(p,c,q,w,h,width,height,free){
  if(Math.hypot(q.x-p.x,q.y-p.y)<8)return null;
  for(const t of [.5,.32,.68,.2,.8]){
    const u=1-t,x=u*u*p.x+2*u*t*c.x+t*t*q.x-w/2,y=u*u*p.y+2*u*t*c.y+t*t*q.y-h/2;
    const box={x,y,w,h};
    if(x>=2&&x+w<=width-2&&y>=1&&y+h<=height-1&&free(box))return box;
  }
  return null;
}
