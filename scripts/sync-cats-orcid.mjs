import {readFile,writeFile} from 'node:fs/promises';
import {catsCitations} from './cats-citations.mjs';
const orcid = '0000-0002-6494-1833';
const url = 'https://pub.orcid.org/v3.0/' + orcid + '/works';
const kinds = {'journal-article':'Journal article','conference-paper':'Conference paper','book-chapter':'Book chapter',book:'Book'};
const payload = process.argv[2]
 ? JSON.parse(await readFile(process.argv[2],'utf8'))
 : await (async()=>{const r=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('ORCID returned '+r.status);return r.json()})();
const reports = [];
const seen = new Set();
const val = node => String(node?.value ?? '').trim();
for (const group of payload.group) {
 // Grouped copies of one work can carry different metadata; prefer a
 // publication summary to a repository/preprint marked "other".
 const w = group['work-summary'].find(s=>s.visibility==='public' && kinds[s.type] && val(s.title?.title));
 if (!w) continue;
 const ids=w['external-ids']?.['external-id']??[];
 const id=ids.find(x=>x['external-id-type']==='doi' && x['external-id-relationship']==='self');
 const doi=String(id?.['external-id-normalized']?.value ?? id?.['external-id-value'] ?? '').trim();
 let link='';
 if(/^10\.\d{4,9}\/\S+$/u.test(doi)) link='https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/');
 else {
  try {const u=new URL(val(w.url));if(u.protocol==='https:'&&!u.username&&!u.password)link=u.href} catch {}
 }
 const title=val(w.title.title), subtitle=val(w.title.subtitle);
 const year=Number(val(w['publication-date']?.year))||null;
 const month=Number(val(w['publication-date']?.month))||null;
 const day=Number(val(w['publication-date']?.day))||null;
 const venue=val(w['journal-title']);
 const key=doi?doi.toLowerCase():[title.toLowerCase(),year].join('|');
 if(seen.has(key))continue; seen.add(key);
 reports.push({title:subtitle&&!title.includes(subtitle)?title+': '+subtitle:title,year,month,day,venue,type:kinds[w.type],link});
}
reports.sort((a,b)=>(b.year??0)-(a.year??0)||(b.month??0)-(a.month??0)||(b.day??0)-(a.day??0)||a.title.localeCompare(b.title,'en'));
if (!reports.length) throw Error('No public published works were found. Existing snapshot was left alone.');
const refresh = new Date().toISOString().slice(0,10);
const snapshot=new URL('../content/cats-ferguson-works.json',import.meta.url);
const previous=await readFile(snapshot,'utf8').then(JSON.parse,error=>{
 if(error.code!=='ENOENT')throw error;
 return {works:[]};
});
const works=await catsCitations(reports,previous.works);
if(!works.length) throw Error('No works left after attribution review. Existing snapshot was left alone.');
await writeFile(snapshot,JSON.stringify({orcid,refresh,works},null,2)+'\n');
console.log('Recorded '+works.length+' published works from ORCID.');
