import {parseQuery,candidates,traceCandidate} from './modal.js';
import {limits} from './systems.js';

let queue, checked, last;
function publish(type){
 self.postMessage({type,checked,...last,...(last?{trace:traceCandidate(last)}:{})});
}
self.onmessage = ({data}) => {
 try {
  if(data.type==='start'){
   const system=data.system??'classical',frame=data.frame??'k';
   queue=candidates(parseQuery(data.formula,system),data.maxWorlds??limits.maxWorlds,{system,frame});
   checked=0;last=null;
   return;
  }
  if(data.type!=='advance'||!queue)return;
  const limit=Math.min(4096,Math.max(1,data.limit|0));
  for(let i=0;i<limit;i++){
   const next=queue.next();
   if(next.done||checked===limits.maxCandidates){
    queue=null;
    publish(next.done?'exhausted':'budget');
    return;
   }
   const candidate=next.value;
   checked++;last=candidate;
   if(candidate.counterexample){
    queue=null;
    publish('found');
    return;
   }
  }
  publish('progress');
 } catch(error){
  queue=null;
  self.postMessage({type:'error',message:error.message});
 }
};
