import {setTimeout as delay} from 'node:timers/promises';

// ORCID groups can include imported records for other people with the same
// name. Keep these namesake records out of the local bibliography on refresh.
const namesakeTitles = new Set([
 'physical education in the elementary schools',
 'a new perspective on emulation hardware modularity',
 'fractal transform techniques for very low bit rate video coding',
 'rate constrained hvt partitioning for colour fractal video',
 'the "rule of truth" and irenaean rhetoric in book-1 of \'against heresies\'',
 "the past is prologue: origenism in book-x of the 'ecclesiastical history'",
]);

export async function catsCitations(works, previous = []) {
 const cached = new Map(previous.filter(w=>w.link&&w.authors).map(w=>[w.link,w.authors]));
 const kept = works.filter(w=>!namesakeTitles.has(w.title.toLowerCase()));
 for(const work of kept) {
  if(work.authors) continue;
  if(cached.has(work.link)){work.authors=cached.get(work.link);continue}
  if(!work.link.startsWith('https://doi.org/')) continue;
  // ORCID work summaries usually lack author names. The registered DOI
  // provides the names in publication order, including editors for books.
  await delay(160);
  try {
   const response=await fetch('https://api.crossref.org/works/'+work.link.slice('https://doi.org/'.length),
    {signal:AbortSignal.timeout(5000)});
   if(!response.ok) continue;
   const {message}=await response.json();
   const authors=message.author??[];
   const people=authors.length?authors:message.editor??[];
   const names=people.map(p=>p.name||[p.given,p.family].filter(Boolean).join(' ')).filter(Boolean);
   if(names.length) work.authors=names.join(', ')+(authors.length?'':names.length===1?' (ed.)':' (eds.)');
  } catch {
   // A work can keep its ORCID citation when registry metadata is unavailable.
  }
 }
 return kept;
}
